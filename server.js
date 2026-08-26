require('dotenv').config()
const express = require('express')
const path = require('path')
const { Pool } = require('pg')
const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const { buildSqliteBuffer, readSqliteBackup, isSqliteBuffer } = require('./src/sqliteExport')

// Reuse the pool and initialization in `src/db` so schema gets created
const pool = require('./src/db')

function hashPin(pin) {
  return crypto.scryptSync(String(pin), process.env.PIN_SALT || 'pos-default-salt', 64).toString('hex')
}

async function getCurrentStock(productId) {
  const res = await pool.query(
    `SELECT COALESCE(SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END), 0) AS qty
     FROM stock_entries
     WHERE product_id = $1`,
    [productId]
  )
  return Number(res.rows[0]?.qty || 0)
}

const app = express()
const port = process.env.BACKEND_PORT || 5174

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Lightweight CORS for dev: allow requests from the Vite dev server
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', process.env.VITE_ALLOWED_ORIGIN || '*')
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

app.get('/api/products', asyncHandler(async (req, res) => {
  const result = await pool.query(`
    SELECT p.*, COALESCE(s.qty, 0) AS stock_quantity
    FROM products p
    LEFT JOIN (
      SELECT product_id, SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END) AS qty
      FROM stock_entries
      GROUP BY product_id
    ) s ON p.id = s.product_id
    ORDER BY p.name
  `)
  res.json(result.rows.map(row => ({
    ...row,
    stock_quantity: Number(row.stock_quantity),
    cost_price: Number(row.cost_price),
    selling_price: Number(row.selling_price),
  })))
}))

app.post('/api/products', asyncHandler(async (req, res) => {
  const {
    name,
    category_id,
    sku,
    barcode,
    size,
    color,
    cost_price,
    selling_price,
    min_price,
    reorder_level,
  } = req.body

  const normalizedBarcode = barcode?.trim() || null
  const result = await pool.query(
    `INSERT INTO products
      (name, category_id, sku, barcode, size, color, cost_price, selling_price, min_price, reorder_level, created_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
    RETURNING id`,
    [
      name,
      category_id || null,
      sku,
      normalizedBarcode,
      size,
      color,
      Number(cost_price) || 0,
      Number(selling_price) || 0,
      Number(min_price) || 0,
      Number(reorder_level) || 0,
    ]
  )
  res.json({ id: result.rows[0].id })
}))

app.put('/api/products/:id', asyncHandler(async (req, res) => {
  const {
    name,
    category_id,
    sku,
    barcode,
    size,
    color,
    cost_price,
    selling_price,
    min_price,
    reorder_level,
  } = req.body
  const id = Number(req.params.id)

  const oldRow = await pool.query('SELECT selling_price FROM products WHERE id = $1', [id])
  const oldPrice = oldRow.rows.length > 0 ? Number(oldRow.rows[0].selling_price) : null

  await pool.query(`
    UPDATE products SET
      name = $1,
      category_id = $2,
      sku = $3,
      barcode = $4,
      size = $5,
      color = $6,
      cost_price = $7,
      selling_price = $8,
      min_price = $9,
      reorder_level = $10,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = $11
  `, [
    name,
    category_id || null,
    sku,
    barcode?.trim() || null,
    size,
    color,
    Number(cost_price) || 0,
    Number(selling_price) || 0,
    Number(min_price) || 0,
    Number(reorder_level) || 0,
    id,
  ])

  if (oldPrice !== null && oldPrice !== Number(selling_price)) {
    await pool.query(`
      INSERT INTO price_history (product_id, old_price, new_price, changed_by, changed_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
    `, [id, oldPrice, Number(selling_price) || 0, null])
  }

  res.json({ success: true })
}))

app.delete('/api/products/:id', asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM products WHERE id = $1', [Number(req.params.id)])
  res.json({ success: true })
}))

app.get('/api/products/barcode/:barcode', asyncHandler(async (req, res) => {
  const result = await pool.query(`
    SELECT p.*, COALESCE(s.qty, 0) AS stock_quantity
    FROM products p
    LEFT JOIN (
      SELECT product_id, SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END) AS qty
      FROM stock_entries
      GROUP BY product_id
    ) s ON p.id = s.product_id
    WHERE p.barcode = $1
  `, [req.params.barcode])

  if (result.rows.length === 0) {
    return res.status(404).json(null)
  }
  const row = result.rows[0]
  res.json({
    ...row,
    stock_quantity: Number(row.stock_quantity),
    cost_price: Number(row.cost_price),
    selling_price: Number(row.selling_price),
  })
}))

app.get('/api/categories', asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT * FROM categories ORDER BY name')
  res.json(result.rows)
}))

app.post('/api/categories', asyncHandler(async (req, res) => {
  const result = await pool.query('INSERT INTO categories (name) VALUES ($1) RETURNING id', [req.body.name])
  res.json({ id: result.rows[0].id })
}))

app.put('/api/categories/:id', asyncHandler(async (req, res) => {
  await pool.query('UPDATE categories SET name = $1 WHERE id = $2', [req.body.name, Number(req.params.id)])
  res.json({ success: true })
}))

app.delete('/api/categories/:id', asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM categories WHERE id = $1', [Number(req.params.id)])
  res.json({ success: true })
}))

app.post('/api/stock-movement', asyncHandler(async (req, res) => {
  const { productId, type, quantity, reason } = req.body
  const normalizedQty = Number(quantity) || 0
  if (!productId || normalizedQty <= 0) {
    return res.status(400).json({ error: 'A positive quantity is required for stock movement.' })
  }

  if (type === 'OUT') {
    const currentStock = await getCurrentStock(productId)
    if (currentStock < normalizedQty) {
      return res.status(400).json({ error: 'Insufficient stock for this movement.' })
    }
  }

  await pool.query(`
    INSERT INTO stock_entries (product_id, type, quantity, reason, created_at)
    VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
  `, [productId, type, normalizedQty, reason || null])
  res.json({ success: true })
}))

app.post('/api/create-invoice', asyncHandler(async (req, res) => {
  const { payment_mode, items, subtotal = 0, discount = 0, total = 0, customerName = '', customerPhone = '', created_by = '' } = req.body

  for (const line of items || []) {
    const available = await getCurrentStock(line.product.id)
    if (available < line.quantity) {
      return res.status(400).json({ error: 'One or more items are out of stock.' })
    }
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const invoiceResult = await client.query(`
      INSERT INTO invoices (customer_name, customer_phone, payment_mode, subtotal, discount, total, created_by, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'COMPLETED', CURRENT_TIMESTAMP)
      RETURNING id
    `, [customerName, customerPhone, payment_mode, Number(subtotal), Number(discount), Number(total), created_by])

    const invoiceId = invoiceResult.rows[0].id

    for (const line of items || []) {
      const lineTotal = Number(line.product.selling_price) * Number(line.quantity)
      await client.query(`
        INSERT INTO invoice_items (invoice_id, product_id, quantity, unit_price, discount, line_total, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      `, [invoiceId, line.product.id, line.quantity, Number(line.product.selling_price) || 0, 0, lineTotal])

      await client.query(`
        INSERT INTO stock_entries (product_id, type, quantity, reason, created_at)
        VALUES ($1, 'OUT', $2, $3, CURRENT_TIMESTAMP)
      `, [line.product.id, line.quantity, `Invoice #${invoiceId}`])
    }

    await client.query('COMMIT')
    res.json({ id: invoiceId })
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}))

app.get('/api/users', asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT id, name, role, created_at FROM users ORDER BY name')
  res.json(result.rows)
}))

app.post('/api/users', asyncHandler(async (req, res) => {
  const { name, role, password } = req.body
  if (!name || !role || !password) {
    return res.status(400).json({ error: 'Name, role, and password are required' })
  }

  const exists = await pool.query('SELECT 1 FROM users WHERE name = $1', [name])
  if (exists.rows.length > 0) {
    return res.status(400).json({ error: 'A user with that name already exists' })
  }

  const passwordHash = hashPin(password)
  const result = await pool.query(
    'INSERT INTO users (name, role, pin_hash, created_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP) RETURNING id, name, role, created_at',
    [name, role, passwordHash]
  )
  res.json(result.rows[0])
}))

app.post('/api/verify-password', asyncHandler(async (req, res) => {
  const { username, password } = req.body
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' })
  }

  const hashedPassword = hashPin(password)
  const result = await pool.query('SELECT id, name, role FROM users WHERE name = $1 AND pin_hash = $2', [username, hashedPassword])
  const user = result.rows[0]
  if (!user) {
    return res.status(401).json({ error: 'Invalid username or password' })
  }
  res.json(user)
}))

app.post('/api/verify-pin', asyncHandler(async (req, res) => {
  const { username, password } = req.body
  const hashedPassword = hashPin(password)
  const result = await pool.query('SELECT id, name, role FROM users WHERE name = $1 AND pin_hash = $2', [username, hashedPassword])
  const user = result.rows[0]
  if (!user) {
    return res.status(401).json({ error: 'Invalid username or password' })
  }
  res.json(user)
}))

app.post('/api/log-activity', asyncHandler(async (req, res) => {
  const { userId, userName, action, details } = req.body
  await pool.query(`
    INSERT INTO activity_log (user_id, user_name, action, details, timestamp)
    VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
  `, [userId || null, userName || 'System', action, details || null])
  res.json({ success: true })
}))

app.get('/api/activity-log', asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT * FROM activity_log ORDER BY timestamp DESC LIMIT 100')
  res.json(result.rows)
}))

app.get('/api/settings', asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT * FROM settings')
  const settings = {}
  result.rows.forEach((row) => { settings[row.key] = row.value })
  res.json(settings)
}))

app.post('/api/settings', asyncHandler(async (req, res) => {
  const settings = req.body
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    for (const [key, value] of Object.entries(settings)) {
      await client.query(`
        INSERT INTO settings (key, value) VALUES ($1, $2)
        ON CONFLICT (key) DO UPDATE SET value = $2
      `, [key, String(value)])
    }
    await client.query('COMMIT')
    res.json({ success: true })
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}))

app.get('/api/discounts', asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT * FROM discounts ORDER BY name')
  res.json(result.rows.map((row) => ({
    ...row,
    amount: Number(row.amount),
    min_subtotal: Number(row.min_subtotal),
  })))
}))

app.post('/api/discounts', asyncHandler(async (req, res) => {
  const discount = req.body
  const result = await pool.query(`
    INSERT INTO discounts (name, type, amount, min_subtotal, active, created_at)
    VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
    RETURNING id
  `, [discount.name, discount.type, Number(discount.amount), Number(discount.min_subtotal) || 0, discount.active])
  res.json({ id: result.rows[0].id })
}))

app.post('/api/discounts/:id/toggle', asyncHandler(async (req, res) => {
  const id = Number(req.params.id)
  const { active } = req.body
  await pool.query('UPDATE discounts SET active = $1 WHERE id = $2', [active, id])
  res.json({ success: true })
}))

app.delete('/api/discounts/:id', asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM discounts WHERE id = $1', [Number(req.params.id)])
  res.json({ success: true })
}))

app.get('/api/price-history', asyncHandler(async (req, res) => {
  const result = await pool.query(`
    SELECT ph.*, p.name as product_name
    FROM price_history ph
    JOIN products p ON ph.product_id = p.id
    ORDER BY ph.changed_at DESC
  `)
  res.json(result.rows.map((row) => ({
    ...row,
    old_price: Number(row.old_price),
    new_price: Number(row.new_price),
  })))
}))

app.get('/api/sales-report', asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query
  const result = await pool.query(`
    SELECT DATE(i.created_at) as date,
      SUM(i.total) as revenue,
      SUM(i.discount) as total_discount,
      COUNT(*) as invoices_count,
      COALESCE(SUM(ii.quantity * p.cost_price), 0) as total_cost,
      SUM(i.total) - COALESCE(SUM(ii.quantity * p.cost_price), 0) as profit
    FROM invoices i
    LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
    LEFT JOIN products p ON ii.product_id = p.id
    WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED'
    GROUP BY DATE(i.created_at)
    ORDER BY DATE(i.created_at) ASC
  `, [startDate, `${endDate} 23:59:59`])
  res.json(result.rows.map((row) => ({
    date: row.date,
    revenue: Number(row.revenue),
    total_cost: Number(row.total_cost),
    profit: Number(row.profit),
    total_discount: Number(row.total_discount),
    invoices_count: Number(row.invoices_count),
  })))
}))

app.get('/api/top-products', asyncHandler(async (req, res) => {
  const result = await pool.query(`
    SELECT p.name, SUM(ii.quantity) as sold_qty, SUM(ii.line_total) as revenue
    FROM invoice_items ii
    JOIN products p ON ii.product_id = p.id
    JOIN invoices i ON ii.invoice_id = i.id
    WHERE i.status = 'COMPLETED'
    GROUP BY p.id
    ORDER BY sold_qty DESC
    LIMIT 10
  `)
  res.json(result.rows.map((row) => ({
    ...row,
    sold_qty: Number(row.sold_qty),
    revenue: Number(row.revenue),
})))
}))

app.get('/api/report-data', asyncHandler(async (req, res) => {
  const { reportType, startDate, endDate } = req.query
  if (!['sales', 'products', 'categories', 'stock', 'billing', 'payments'].includes(reportType)) {
    return res.status(400).json({ error: 'Unsupported report type' })
  }
  if (!startDate || !endDate) {
    return res.status(400).json({ error: 'A start date and end date are required' })
  }
  const dates = [startDate, `${endDate} 23:59:59`]

  if (reportType === 'stock') {
    const result = await pool.query(`
      SELECT p.name AS product_name, COALESCE(c.name, 'Uncategorized') AS category,
        COALESCE(SUM(CASE WHEN s.type = 'IN' THEN s.quantity ELSE -s.quantity END), 0) AS stock_qty,
        p.cost_price, p.selling_price,
        COALESCE(SUM(CASE WHEN s.type = 'IN' THEN s.quantity ELSE -s.quantity END), 0) * p.cost_price AS stock_value
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN stock_entries s ON s.product_id = p.id
      GROUP BY p.id, p.name, c.name, p.cost_price, p.selling_price
      ORDER BY p.name
    `)
    return res.json(result.rows.map(row => ({ ...row, stock_qty: Number(row.stock_qty), cost_price: Number(row.cost_price), selling_price: Number(row.selling_price), stock_value: Number(row.stock_value) })))
  }

  if (reportType === 'billing') {
    const result = await pool.query(`
      SELECT i.id, i.created_at, i.customer_name, i.customer_phone, i.payment_mode, i.subtotal, i.discount, i.total, i.created_by,
        COUNT(ii.id) AS line_items, COALESCE(SUM(ii.quantity), 0) AS items_count
      FROM invoices i LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
      WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED'
      GROUP BY i.id ORDER BY i.created_at DESC
    `, dates)
    return res.json(result.rows.map(row => ({ ...row, subtotal: Number(row.subtotal), discount: Number(row.discount), total: Number(row.total), line_items: Number(row.line_items), items_count: Number(row.items_count) })))
  }

  if (reportType === 'payments') {
    const result = await pool.query(`
      SELECT COALESCE(NULLIF(payment_mode, ''), 'Unspecified') AS payment_mode, COUNT(*) AS bills,
        COALESCE(SUM(total), 0) AS revenue, COALESCE(SUM(discount), 0) AS discount
      FROM invoices WHERE created_at >= $1 AND created_at <= $2 AND status = 'COMPLETED'
      GROUP BY COALESCE(NULLIF(payment_mode, ''), 'Unspecified') ORDER BY revenue DESC
    `, dates)
    return res.json(result.rows.map(row => ({ payment_mode: row.payment_mode, bills: Number(row.bills), revenue: Number(row.revenue), discount: Number(row.discount) })))
  }

  const queries = {
    sales: `SELECT DATE(i.created_at) AS date, COALESCE(SUM(i.total), 0) AS revenue, COALESCE(SUM(i.discount), 0) AS total_discount,
      COUNT(*) AS invoices_count, COALESCE(SUM(cost.total_cost), 0) AS total_cost, COALESCE(SUM(i.total), 0) - COALESCE(SUM(cost.total_cost), 0) AS profit
      FROM invoices i LEFT JOIN (SELECT ii.invoice_id, SUM(ii.quantity * p.cost_price) AS total_cost FROM invoice_items ii JOIN products p ON p.id = ii.product_id GROUP BY ii.invoice_id) cost ON cost.invoice_id = i.id
      WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED' GROUP BY DATE(i.created_at) ORDER BY date`,
    products: `SELECT p.name AS product_name, COALESCE(c.name, 'Uncategorized') AS category, SUM(ii.quantity) AS qty_sold, COALESCE(SUM(ii.line_total), 0) AS revenue,
      COALESCE(SUM(ii.quantity * p.cost_price), 0) AS total_cost, COALESCE(SUM(ii.line_total), 0) - COALESCE(SUM(ii.quantity * p.cost_price), 0) AS profit
      FROM invoice_items ii JOIN products p ON p.id = ii.product_id LEFT JOIN categories c ON c.id = p.category_id JOIN invoices i ON i.id = ii.invoice_id
      WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED' GROUP BY p.id, p.name, c.name ORDER BY qty_sold DESC`,
    categories: `SELECT COALESCE(c.name, 'Uncategorized') AS category, SUM(ii.quantity) AS qty_sold, COALESCE(SUM(ii.line_total), 0) AS revenue,
      COALESCE(SUM(ii.quantity * p.cost_price), 0) AS total_cost, COALESCE(SUM(ii.line_total), 0) - COALESCE(SUM(ii.quantity * p.cost_price), 0) AS profit, COUNT(DISTINCT i.id) AS bills
      FROM invoice_items ii JOIN products p ON p.id = ii.product_id LEFT JOIN categories c ON c.id = p.category_id JOIN invoices i ON i.id = ii.invoice_id
      WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED' GROUP BY COALESCE(c.name, 'Uncategorized') ORDER BY revenue DESC`,
  }
  const result = await pool.query(queries[reportType], dates)
  res.json(result.rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => ['revenue', 'total_cost', 'profit', 'total_discount'].includes(key) ? [key, Number(value)] : ['qty_sold', 'invoices_count', 'bills'].includes(key) ? [key, Number(value)] : [key, value]))))
}))

app.get('/api/kpis', asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  let dateFilterInvoice = "";
  let dateFilterInvoiceItems = "";
  let params = [];
  if (startDate && endDate) {
    dateFilterInvoice = " AND created_at >= $1 AND created_at <= $2";
    dateFilterInvoiceItems = " AND i.created_at >= $1 AND i.created_at <= $2";
    params = [startDate, `${endDate} 23:59:59`];
  }
  const revenueRes = await pool.query(`SELECT COALESCE(SUM(total), 0) as total_revenue, COUNT(*) as total_invoices FROM invoices WHERE status = 'COMPLETED'${dateFilterInvoice}`, params)
  const revenue = revenueRes.rows[0]
  const costRes = await pool.query(`
    SELECT COALESCE(SUM(ii.quantity * p.cost_price), 0) as total_cost
    FROM invoice_items ii
    JOIN invoices i ON ii.invoice_id = i.id
    JOIN products p ON ii.product_id = p.id
    WHERE i.status = 'COMPLETED'${dateFilterInvoiceItems}
  `, params)
  const totalCost = Number(costRes.rows[0].total_cost)
  const profit = Number(revenue.total_revenue) - totalCost
  const profitMargin = Number(revenue.total_revenue) ? (profit / Number(revenue.total_revenue)) * 100 : 0
  const stockRes = await pool.query(`
    SELECT COALESCE(SUM(p.cost_price * s.qty), 0) as stock_value
    FROM products p
    LEFT JOIN (
      SELECT product_id, SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END) AS qty
      FROM stock_entries
      GROUP BY product_id
    ) s ON p.id = s.product_id
    WHERE s.qty > 0
  `)
  res.json({
    revenue: Number(revenue.total_revenue),
    invoices: Number(revenue.total_invoices),
    stockValue: Number(stockRes.rows[0].stock_value),
    profit,
    profitMargin,
  })
}))

app.get('/api/export-database', asyncHandler(async (req, res) => {
  const tables = [
    'products',
    'categories',
    'discounts',
    'users',
    'invoices',
    'invoice_items',
    'price_history',
    'stock_entries',
    'activity_log',
    'settings',
  ]

  const data = {}
  for (const table of tables) {
    const result = await pool.query(`SELECT * FROM ${table}`)
    data[table] = result.rows
  }
  // If the caller explicitly asks for JSON (dev-mode browser), send JSON
  if (req.query.format === 'json') {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Content-Disposition', `attachment; filename="pos-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json"`)
    return res.send(JSON.stringify(data, null, 2))
  }

  // Otherwise produce a SQLite file and send it as a download
  const filename = `pos-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`
  const tmpPath = path.join(os.tmpdir(), filename)
  const sqliteBuffer = await buildSqliteBuffer(data)
  fs.writeFileSync(tmpPath, sqliteBuffer)

  res.download(tmpPath, filename, (err) => {
    try { fs.unlinkSync(tmpPath) } catch (e) {}
    if (err) throw err
  })
}))

// Shared restore logic used by both HTTP endpoint and Electron IPC
async function restoreDatabaseFromBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    throw new Error('Invalid backup payload')
  }
  // Insert order respects foreign keys.
  const insertOrder = [
    'categories',
    'products',
    'stock_entries',
    'price_history',
    'invoices',
    'invoice_items',
    'users',
    'activity_log',
    'discounts',
    'settings',
  ]
  const identRe = /^[a-zA-Z_][a-zA-Z0-9_]*$/

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`TRUNCATE ${insertOrder.join(', ')} RESTART IDENTITY CASCADE`)
    for (const table of insertOrder) {
      const rows = Array.isArray(backup[table]) ? backup[table] : []
      for (const row of rows) {
        const keys = Object.keys(row).filter((k) => identRe.test(k))
        if (!keys.length) continue
        const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ')
        const values = keys.map((k) => row[k])
        await client.query(
          `INSERT INTO ${table} (${keys.map((k) => `"${k}"`).join(', ')}) VALUES (${placeholders})`,
          values
        )
      }
      // Keep SERIAL sequences in sync with restored ids (settings PK is "key")
      if (table !== 'settings') {
        try {
          await client.query(
            `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 0) + 1, false)`
          )
        } catch (e) { /* table without serial id — ignore */ }
      }
    }
    await client.query('COMMIT')
    return { success: true }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

// Accepts either a .sqlite backup (binary upload) or a legacy .json backup.
// express.raw handles the binary case; the global JSON parser handles JSON uploads.
app.post('/api/import-database', express.raw({ type: () => true, limit: '100mb' }), asyncHandler(async (req, res) => {
  let backup = req.body
  if (Buffer.isBuffer(req.body)) {
    if (isSqliteBuffer(req.body)) {
      backup = await readSqliteBackup(req.body)
    } else {
      try {
        backup = JSON.parse(req.body.toString('utf8'))
      } catch (e) {
        return res.status(400).json({ error: 'Unrecognized backup file — expected .sqlite or .json' })
      }
    }
  }
  const result = await restoreDatabaseFromBackup(backup)
  res.json(result)
}))

// ── Admin-only PIN reset ───────────────────────────────────────────────
app.post('/api/users/:id/reset-pin', asyncHandler(async (req, res) => {
  const { adminUsername, adminPassword, newPin } = req.body || {}
  if (!adminUsername || !adminPassword || !newPin) {
    return res.status(400).json({ error: 'Admin username, admin password, and new PIN are required' })
  }
  if (!/^\d{4,8}$/.test(String(newPin))) {
    return res.status(400).json({ error: 'New PIN must be 4 to 8 digits' })
  }
  const adminRes = await pool.query(
    "SELECT id FROM users WHERE name = $1 AND pin_hash = $2 AND role = 'Admin'",
    [adminUsername, hashPin(adminPassword)]
  )
  if (adminRes.rows.length === 0) {
    return res.status(403).json({ error: 'Admin authentication failed' })
  }
  const updated = await pool.query(
    'UPDATE users SET pin_hash = $1 WHERE id = $2 RETURNING id, name, role, created_at',
    [hashPin(newPin), Number(req.params.id)]
  )
  if (updated.rows.length === 0) {
    return res.status(404).json({ error: 'User not found' })
  }
  res.json(updated.rows[0])
}))

app.get('/api/export-sales-report', asyncHandler(async (req, res) => {
  const { startDate, endDate, dateRange } = req.query
  const result = await pool.query(`
    SELECT DATE(i.created_at) as date,
      SUM(i.total) as revenue,
      SUM(i.discount) as total_discount,
      COUNT(*) as invoices_count,
      COALESCE(SUM(ii.quantity * p.cost_price), 0) as total_cost,
      SUM(i.total) - COALESCE(SUM(ii.quantity * p.cost_price), 0) as profit
    FROM invoices i
    LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
    LEFT JOIN products p ON ii.product_id = p.id
    WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED'
    GROUP BY DATE(i.created_at)
    ORDER BY DATE(i.created_at) ASC
  `, [startDate, `${endDate} 23:59:59`])

  const rows = result.rows.map((row) => ({
    date: row.date,
    revenue: Number(row.revenue),
    total_cost: Number(row.total_cost),
    profit: Number(row.profit),
    total_discount: Number(row.total_discount),
    invoices_count: Number(row.invoices_count),
  }))

  const headers = ['Date', 'Revenue', 'Cost', 'Profit', 'Discount', 'Invoices Count']
  const csv = [headers.join(',')].concat(rows.map((r) => [r.date, r.revenue, r.total_cost, r.profit, r.total_discount, r.invoices_count].join(',')).join('\n'))

  res.setHeader('Content-Type', 'text/csv')
  res.setHeader('Content-Disposition', `attachment; filename="sales-report-${dateRange || 'custom'}-${new Date().toISOString().replace(/[:.]/g, '-')}.csv"`)
  res.send(csv.join('\n'))
}))

app.get('/api/system-printers', asyncHandler(async (req, res) => {
  res.json([
    { name: 'Mock Printer 1', displayName: 'Mock Printer 1', isDefault: true },
    { name: 'Mock Thermal', displayName: 'Mock Thermal', isDefault: false },
  ])
}))

app.post('/api/print-document', asyncHandler(async (req, res) => {
  res.json({ success: true })
}))

app.get('/api/server-info', (req, res) => {
  const nets = os.networkInterfaces()
  let localIp = 'localhost'
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      // Skip internal and non-IPv4 addresses
      if (net.family === 'IPv4' && !net.internal) {
        localIp = net.address
        break
      }
    }
    if (localIp !== 'localhost') break
  }
  res.json({
    localIp,
    port,
    wheelUrl: `http://${localIp}:${port}/wheel`
  })
})

app.get('/wheel', (req, res) => {
  res.sendFile(path.join(__dirname, 'wheel.html'))
})

// Serve the raw wheel HTML source so the frontend can create a self-contained blob URL
// with settings embedded — works regardless of network connectivity.
app.get('/wheel-source', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.sendFile(path.join(__dirname, 'wheel.html'))
})

// ── Wheel HTML hosting via catbox.moe ─────────────────────────────────
// Uploads configured wheel HTML to catbox.moe (public, serves text/html)
// so any phone on any network can open it via the QR URL.
const httpModule = { 'https:': require('https'), 'http:': require('http') }

app.post('/api/wheel-host', express.text({ type: 'text/html', limit: '1mb' }), (req, res) => {
  const html = req.body
  const boundary = '----WheelBoundary' + crypto.randomBytes(8).toString('hex')
  const bodyParts = [
    `--${boundary}\r\nContent-Disposition: form-data; name="reqtype"\r\n\r\nfileupload`,
    `--${boundary}\r\nContent-Disposition: form-data; name="fileToUpload"; filename="wheel.html"\r\nContent-Type: text/html\r\n\r\n${html}`,
    `--${boundary}--`
  ]
  const body = bodyParts.join('\r\n')

  const proto = httpModule['https:']
  const uploadReq = proto.request('https://catbox.moe/user/api.php', {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': Buffer.byteLength(body)
    },
    timeout: 15000
  }, (uploadRes) => {
    let data = ''
    uploadRes.on('data', chunk => data += chunk)
    uploadRes.on('end', () => {
      const url = data.trim()
      if (url && url.startsWith('http')) {
        res.json({ url })
      } else {
        console.error('Catbox upload failed:', url, data)
        res.status(500).json({ error: 'Upload failed' })
      }
    })
  })
  uploadReq.on('error', (err) => {
    console.error('Catbox upload error:', err.message)
    res.status(500).json({ error: 'Upload failed' })
  })
  uploadReq.on('timeout', () => { uploadReq.destroy(); res.status(504).json({ error: 'Upload timeout' }) })
  uploadReq.write(body)
  uploadReq.end()
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: err.message || 'Server error' })
})

app.listen(port, () => {
  console.log(`Backend API server started on http://localhost:${port}`)
})
