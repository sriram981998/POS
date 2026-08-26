require('dotenv').config()
const crypto = require('crypto')
const fs = require('fs')
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const os = require('os')

// Load the shared pg pool instance
const pool = require('../src/db') // resolves to src/db/index.js
const { readSqliteBackup, isSqliteBuffer } = require('../src/sqliteExport')

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'
  const isDev = (
    process.env.NODE_ENV === 'development' ||
    process.defaultApp ||
    /[\\/]electron-prebuilt[\\/]/.test(process.execPath) ||
    /[\\/]electron[\\/]/.test(process.execPath) ||
    !app.isPackaged
  )

  if (isDev) {
    win.loadURL(devUrl)
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

function hashPin(pin) {
  return crypto.scryptSync(String(pin), process.env.PIN_SALT || 'pos-default-salt', 64).toString('hex')
}

// ---------------------------------------------------------------------
// IPC handlers – these run in the main process and have direct DB access.
// ---------------------------------------------------------------------

async function getCurrentStock(productId) {
  const res = await pool.query(`
    SELECT COALESCE(SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END), 0) AS qty
    FROM stock_entries
    WHERE product_id = $1
  `, [productId])
  return Number(res.rows[0]?.qty || 0)
}

// ---- Product CRUD ---------------------------------------------------
ipcMain.handle('db-get-products', async () => {
  const res = await pool.query(`
    SELECT p.*, COALESCE(s.qty, 0) AS stock_quantity
    FROM products p
    LEFT JOIN (
      SELECT product_id, SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END) AS qty
      FROM stock_entries
      GROUP BY product_id
    ) s ON p.id = s.product_id
    ORDER BY p.name
  `)
  // Cast string numerics to numbers for the frontend
  return res.rows.map(row => ({
    ...row,
    stock_quantity: Number(row.stock_quantity),
    cost_price: Number(row.cost_price),
    selling_price: Number(row.selling_price),
    min_price: Number(row.min_price || 0)
  }))
})

ipcMain.handle('db-add-product', async (event, product) => {
  const {
    name, category_id, sku, barcode, size, color,
    cost_price, selling_price, min_price, reorder_level,
  } = product

  const normalizedBarcode = barcode?.trim() || null
  const res = await pool.query(`
    INSERT INTO products
      (name, category_id, sku, barcode, size, color, cost_price, selling_price, min_price, reorder_level, created_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
    RETURNING id
  `, [
    name, category_id || null, sku, normalizedBarcode, size, color,
    Number(cost_price) || 0, Number(selling_price) || 0, Number(min_price) || 0, Number(reorder_level) || 0
  ])
  return { id: res.rows[0].id }
})

ipcMain.handle('db-update-product', async (event, product) => {
  const {
    id, name, category_id, sku, barcode, size, color,
    cost_price, selling_price, min_price, reorder_level,
  } = product

  // Get the previous selling price for price-history logging
  const oldRow = await pool.query('SELECT selling_price FROM products WHERE id = $1', [id])
  const oldPrice = oldRow.rows.length > 0 ? Number(oldRow.rows[0].selling_price) : null

  await pool.query(`
    UPDATE products SET
      name = $1, category_id = $2, sku = $3, barcode = $4, size = $5, color = $6,
      cost_price = $7, selling_price = $8, min_price = $9, reorder_level = $10,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = $11
  `, [
    name, category_id || null, sku, barcode?.trim() || null, size, color,
    Number(cost_price) || 0, Number(selling_price) || 0, Number(min_price) || 0, Number(reorder_level) || 0, id
  ])

  // If the selling price changed, record it in price_history
  if (oldPrice !== null && oldPrice !== Number(selling_price)) {
    await pool.query(`
      INSERT INTO price_history (product_id, old_price, new_price, changed_by, changed_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
    `, [id, oldPrice, Number(selling_price) || 0, null])
  }

  return { success: true }
})

ipcMain.handle('db-delete-product', async (event, id) => {
  await pool.query('DELETE FROM products WHERE id = $1', [id])
  return { success: true }
})

// ---- Category CRUD -------------------------------------------------
ipcMain.handle('db-get-categories', async () => {
  const res = await pool.query('SELECT * FROM categories ORDER BY name')
  return res.rows
})

ipcMain.handle('db-add-category', async (event, category) => {
  const res = await pool.query('INSERT INTO categories (name) VALUES ($1) RETURNING id', [category.name])
  return { id: res.rows[0].id }
})

ipcMain.handle('db-update-category', async (event, category) => {
  await pool.query('UPDATE categories SET name = $1 WHERE id = $2', [category.name, category.id])
  return { success: true }
})

ipcMain.handle('db-delete-category', async (event, id) => {
  await pool.query('DELETE FROM categories WHERE id = $1', [id])
  return { success: true }
})

// ---- Stock handling ------------------------------------------------
ipcMain.handle('db-stock-movement', async (event, movement) => {
  const { productId, type, quantity, reason } = movement
  const normalizedQty = Number(quantity) || 0

  if (!productId || normalizedQty <= 0) {
    throw new Error('A positive quantity is required for stock movement.')
  }

  if (type === 'OUT') {
    const currentStock = await getCurrentStock(productId);
    if (currentStock < normalizedQty) {
      throw new Error('Insufficient stock for this movement.')
    }
  }

  await pool.query(`
    INSERT INTO stock_entries (product_id, type, quantity, reason, created_at)
    VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
  `, [productId, type, normalizedQty, reason || null])
  return { success: true }
})

// ---- Invoicing -----------------------------------------------------
ipcMain.handle('db-create-invoice', async (event, invoice) => {
  const { payment_mode, items, subtotal = 0, discount = 0, total = 0, customerName = '', customerPhone = '', created_by = '' } = invoice

  for (const line of items || []) {
    const available = await getCurrentStock(line.product.id)
    if (available < line.quantity) {
      throw new Error('One or more items are out of stock.')
    }
  }

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const invRes = await client.query(`
      INSERT INTO invoices (customer_name, customer_phone, payment_mode, subtotal, discount, total, created_by, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'COMPLETED', CURRENT_TIMESTAMP)
      RETURNING id
    `, [customerName, customerPhone, payment_mode, Number(subtotal), Number(discount), Number(total), created_by]);
    
    const invoiceId = invRes.rows[0].id;

    for (const line of items || []) {
      const lineTotal = Number(line.product.selling_price) * Number(line.quantity);
      await client.query(`
        INSERT INTO invoice_items (invoice_id, product_id, quantity, unit_price, discount, line_total, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      `, [
        invoiceId,
        line.product.id,
        line.quantity,
        Number(line.product.selling_price) || 0,
        0, // discount per item not supported yet
        lineTotal
      ]);

      await client.query(`
        INSERT INTO stock_entries (product_id, type, quantity, reason, created_at)
        VALUES ($1, 'OUT', $2, $3, CURRENT_TIMESTAMP)
      `, [line.product.id, line.quantity, `Invoice #${invoiceId}`]);
    }
    
    await client.query('COMMIT');
    return invoiceId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
})

ipcMain.handle('db-get-product-by-barcode', async (event, barcode) => {
  const res = await pool.query(`
    SELECT p.*, COALESCE(s.qty, 0) AS stock_quantity
    FROM products p
    LEFT JOIN (
      SELECT product_id, SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END) AS qty
      FROM stock_entries
      GROUP BY product_id
    ) s ON p.id = s.product_id
    WHERE p.barcode = $1
  `, [barcode])
  
  if (res.rows.length > 0) {
    const row = res.rows[0];
    return {
      ...row,
      stock_quantity: Number(row.stock_quantity),
      cost_price: Number(row.cost_price),
      selling_price: Number(row.selling_price)
    };
  }
  return null;
})

// ---- Users & Security ----------------------------------------------
ipcMain.handle('db-get-users', async () => {
  const res = await pool.query('SELECT id, name, role, created_at FROM users ORDER BY name')
  return res.rows
})

ipcMain.handle('db-add-user', async (event, { name, role, password }) => {
  if (!name || !role || !password) throw new Error('Name, role, and password are required')
  const existing = await pool.query('SELECT 1 FROM users WHERE name = $1', [name])
  if (existing.rows.length > 0) throw new Error('A user with that name already exists')
  const passwordHash = hashPin(password)
  const res = await pool.query(
    'INSERT INTO users (name, role, pin_hash, created_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP) RETURNING id, name, role, created_at',
    [name, role, passwordHash]
  )
  return res.rows[0]
})

ipcMain.handle('db-verify-password', async (event, { username, password }) => {
  if (!username || !password) throw new Error('Username and password are required')
  const hashedPassword = hashPin(password)
  const res = await pool.query(
    'SELECT id, name, role FROM users WHERE name = $1 AND pin_hash = $2',
    [username, hashedPassword]
  )
  const user = res.rows[0]
  if (!user) throw new Error('Invalid username or password')
  return user
})

ipcMain.handle('db-reset-user-pin', async (event, { userId, adminUsername, adminPassword, newPin }) => {
  if (!userId || !adminUsername || !adminPassword || !newPin) {
    throw new Error('Admin username, admin password, and new PIN are required')
  }
  if (!/^\d{4,8}$/.test(String(newPin))) throw new Error('New PIN must be 4 to 8 digits')
  const adminRes = await pool.query(
    "SELECT id FROM users WHERE name = $1 AND pin_hash = $2 AND role = 'Admin'",
    [adminUsername, hashPin(adminPassword)]
  )
  if (adminRes.rows.length === 0) throw new Error('Admin authentication failed')
  const updated = await pool.query(
    'UPDATE users SET pin_hash = $1 WHERE id = $2 RETURNING id, name, role, created_at',
    [hashPin(newPin), Number(userId)]
  )
  if (updated.rows.length === 0) throw new Error('User not found')
  return updated.rows[0]
})

ipcMain.handle('db-import-database', async (event, payload) => {
  let backup
  try {
    const buf = typeof payload === 'string' ? Buffer.from(payload, 'utf8') : Buffer.from(payload)
    if (isSqliteBuffer(buf)) {
      backup = await readSqliteBackup(buf)
    } else {
      backup = JSON.parse(buf.toString('utf8'))
    }
  } catch (e) {
    throw new Error(e.message?.includes('Unrecognized') || e.message?.includes('SQLITE')
      ? e.message
      : 'Backup file is not a valid .sqlite or .json backup')
  }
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
      if (table !== 'settings') {
        try {
          await client.query(
            `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 0) + 1, false)`
          )
        } catch (e) { /* ignore non-serial tables */ }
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
})

ipcMain.handle('db-log-activity', async (event, { userId, userName, action, details }) => {
  await pool.query(`
    INSERT INTO activity_log (user_id, user_name, action, details, timestamp)
    VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
  `, [userId || null, userName || 'System', action, details || null])
  return { success: true }
})

ipcMain.handle('db-get-activity-log', async () => {
  const res = await pool.query('SELECT * FROM activity_log ORDER BY timestamp DESC LIMIT 100')
  return res.rows
})

// ---- Settings ------------------------------------------------------
ipcMain.handle('db-get-settings', async () => {
  const res = await pool.query('SELECT * FROM settings')
  const settings = {}
  res.rows.forEach(r => { settings[r.key] = r.value })
  return settings
})

ipcMain.handle('db-save-settings', async (event, settings) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [key, value] of Object.entries(settings)) {
      await client.query(`
        INSERT INTO settings (key, value) VALUES ($1, $2)
        ON CONFLICT (key) DO UPDATE SET value = $2
      `, [key, String(value)]);
    }
    await client.query('COMMIT');
    return { success: true };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
})

ipcMain.handle('db-export-database', async () => {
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
    'settings'
  ];
  // Collect rows from each table
  const data = {};
  for (const table of tables) {
    const res = await pool.query(`SELECT * FROM ${table}`);
    data[table] = res.rows;
  }

  // Ask user where to save the SQLite backup
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Export POS Backup (SQLite)',
    defaultPath: `pos-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`,
    filters: [{ name: 'SQLite', extensions: ['sqlite', 'db'] }],
  });

  if (canceled || !filePath) {
    throw new Error('Export canceled')
  }

  const sqliteBuffer = await buildSqliteBuffer(data)
  fs.writeFileSync(filePath, sqliteBuffer)
  return { success: true, filePath };
})

ipcMain.handle('db-export-sales-report', async (event, { startDate, endDate, dateRange }) => {
  const res = await pool.query(`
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
  `, [startDate, endDate + ' 23:59:59']);

  const rows = res.rows.map(row => ({
    date: row.date,
    revenue: Number(row.revenue),
    total_cost: Number(row.total_cost),
    profit: Number(row.profit),
    total_discount: Number(row.total_discount),
    invoices_count: Number(row.invoices_count),
  }));

  const headers = ['Date', 'Revenue', 'Cost', 'Profit', 'Discount', 'Invoices Count'];
  const csv = [headers.join(',')].concat(rows.map(r => [
    r.date,
    r.revenue,
    r.total_cost,
    r.profit,
    r.total_discount,
    r.invoices_count
  ].join(',')).join('\n'));

  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Export Sales Report',
    defaultPath: `sales-report-${dateRange}-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`,
    filters: [{ name: 'CSV', extensions: ['csv'] }],
  });

  if (canceled || !filePath) {
    throw new Error('Export canceled')
  }

  fs.writeFileSync(filePath, csv.join('\n'), 'utf-8');
  return { success: true, filePath };
})

// ---- Pricing & Discounts -------------------------------------------
ipcMain.handle('db-get-discounts', async () => {
  const res = await pool.query('SELECT * FROM discounts ORDER BY name')
  return res.rows.map(row => ({
    ...row,
    amount: Number(row.amount),
    min_subtotal: Number(row.min_subtotal)
  }))
})

ipcMain.handle('db-add-discount', async (event, discount) => {
  const res = await pool.query(`
    INSERT INTO discounts (name, type, amount, min_subtotal, active, created_at)
    VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
    RETURNING id
  `, [discount.name, discount.type, Number(discount.amount), Number(discount.min_subtotal) || 0, discount.active])
  return { id: res.rows[0].id }
})

ipcMain.handle('db-toggle-discount', async (event, { id, active }) => {
  await pool.query('UPDATE discounts SET active = $1 WHERE id = $2', [active, id])
  return { success: true }
})

ipcMain.handle('db-delete-discount', async (event, id) => {
  await pool.query('DELETE FROM discounts WHERE id = $1', [id])
  return { success: true }
})

ipcMain.handle('db-get-price-history', async () => {
  const res = await pool.query(`
    SELECT ph.*, p.name as product_name
    FROM price_history ph
    JOIN products p ON ph.product_id = p.id
    ORDER BY ph.changed_at DESC
  `)
  return res.rows.map(row => ({
    ...row,
    old_price: Number(row.old_price),
    new_price: Number(row.new_price)
  }))
})

// ---- Reports & Analytics -------------------------------------------
ipcMain.handle('db-get-sales-report', async (event, { startDate, endDate }) => {
  const res = await pool.query(`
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
  `, [startDate, endDate + ' 23:59:59'])
  return res.rows.map(row => ({
    ...row,
    revenue: Number(row.revenue),
    total_discount: Number(row.total_discount),
    invoices_count: Number(row.invoices_count),
    total_cost: Number(row.total_cost),
    profit: Number(row.profit),
  }))
})

ipcMain.handle('db-get-top-products', async () => {
  const res = await pool.query(`
    SELECT p.name, SUM(ii.quantity) as sold_qty, SUM(ii.line_total) as revenue
    FROM invoice_items ii
    JOIN products p ON ii.product_id = p.id
    JOIN invoices i ON ii.invoice_id = i.id
    WHERE i.status = 'COMPLETED'
    GROUP BY p.id
    ORDER BY sold_qty DESC
    LIMIT 10
  `)
  return res.rows.map(row => ({
    ...row,
    sold_qty: Number(row.sold_qty),
    revenue: Number(row.revenue)
  }))
})

ipcMain.handle('db-get-report-data', async (event, { reportType, startDate, endDate }) => {
  if (!['sales', 'products', 'categories', 'stock', 'billing', 'payments'].includes(reportType)) {
    throw new Error('Unsupported report type')
  }

  if (reportType === 'stock') {
    const res = await pool.query(`
      SELECT p.id,
        p.name AS product_name,
        COALESCE(c.name, 'Uncategorized') AS category,
        COALESCE(SUM(CASE WHEN s.type = 'IN' THEN s.quantity ELSE -s.quantity END), 0) AS stock_qty,
        p.cost_price,
        p.selling_price,
        COALESCE(SUM(CASE WHEN s.type = 'IN' THEN s.quantity ELSE -s.quantity END), 0) * p.cost_price AS stock_value
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN stock_entries s ON p.id = s.product_id
      GROUP BY p.id, p.name, c.name, p.cost_price, p.selling_price
      ORDER BY p.name ASC
    `)
    return res.rows.map(row => ({
      ...row,
      stock_qty: Number(row.stock_qty),
      cost_price: Number(row.cost_price),
      selling_price: Number(row.selling_price),
      stock_value: Number(row.stock_value),
    }))
  }

  if (reportType === 'billing') {
    const res = await pool.query(`
      SELECT i.id, i.created_at, i.customer_name, i.customer_phone, i.payment_mode,
        i.subtotal, i.discount, i.total, i.created_by, COUNT(ii.id) AS line_items,
        COALESCE(SUM(ii.quantity), 0) AS items_count
      FROM invoices i
      LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
      WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED'
      GROUP BY i.id
      ORDER BY i.created_at DESC
    `, [startDate, endDate + ' 23:59:59'])
    return res.rows.map(row => ({
      ...row,
      subtotal: Number(row.subtotal), discount: Number(row.discount), total: Number(row.total),
      line_items: Number(row.line_items), items_count: Number(row.items_count),
    }))
  }

  if (reportType === 'payments') {
    const res = await pool.query(`
      SELECT COALESCE(NULLIF(i.payment_mode, ''), 'Unspecified') AS payment_mode,
        COUNT(*) AS bills, COALESCE(SUM(i.total), 0) AS revenue,
        COALESCE(SUM(i.discount), 0) AS discount
      FROM invoices i
      WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED'
      GROUP BY COALESCE(NULLIF(i.payment_mode, ''), 'Unspecified')
      ORDER BY revenue DESC
    `, [startDate, endDate + ' 23:59:59'])
    return res.rows.map(row => ({
      payment_mode: row.payment_mode, bills: Number(row.bills), revenue: Number(row.revenue), discount: Number(row.discount),
    }))
  }

  const salesQuery = `
    SELECT DATE(i.created_at) as date,
      COALESCE(SUM(i.total), 0) as revenue,
      COALESCE(SUM(i.discount), 0) as total_discount,
      COUNT(DISTINCT i.id) as invoices_count,
      COALESCE(SUM(item_cost.total_cost), 0) as total_cost,
      COALESCE(SUM(i.total), 0) - COALESCE(SUM(item_cost.total_cost), 0) as profit
    FROM invoices i
    LEFT JOIN (
      SELECT ii.invoice_id, SUM(ii.quantity * p.cost_price) AS total_cost
      FROM invoice_items ii
      JOIN products p ON ii.product_id = p.id
      GROUP BY ii.invoice_id
    ) item_cost ON item_cost.invoice_id = i.id
    WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED'
    GROUP BY DATE(i.created_at)
    ORDER BY DATE(i.created_at) ASC
  `

  const productsQuery = `
    SELECT p.id,
      p.name as product_name,
      COALESCE(c.name, 'Uncategorized') as category,
      SUM(ii.quantity) as qty_sold,
      SUM(ii.line_total) as revenue,
      COALESCE(SUM(ii.quantity * p.cost_price), 0) as total_cost,
      SUM(ii.line_total) - COALESCE(SUM(ii.quantity * p.cost_price), 0) as profit
    FROM invoice_items ii
    JOIN products p ON ii.product_id = p.id
    LEFT JOIN categories c ON p.category_id = c.id
    JOIN invoices i ON ii.invoice_id = i.id
    WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED'
    GROUP BY p.id, p.name, c.name
    ORDER BY qty_sold DESC
  `

  const categoriesQuery = `
    SELECT COALESCE(c.name, 'Uncategorized') as category,
      SUM(ii.quantity) as qty_sold,
      SUM(ii.line_total) as revenue,
      COALESCE(SUM(ii.quantity * p.cost_price), 0) as total_cost,
      SUM(ii.line_total) - COALESCE(SUM(ii.quantity * p.cost_price), 0) as profit,
      COUNT(DISTINCT i.id) as bills
    FROM invoice_items ii
    JOIN products p ON ii.product_id = p.id
    LEFT JOIN categories c ON p.category_id = c.id
    JOIN invoices i ON ii.invoice_id = i.id
    WHERE i.created_at >= $1 AND i.created_at <= $2 AND i.status = 'COMPLETED'
    GROUP BY COALESCE(c.name, 'Uncategorized')
    ORDER BY revenue DESC
  `

  if (reportType === 'sales') {
    const res = await pool.query(salesQuery, [startDate, endDate + ' 23:59:59'])
    return res.rows.map(row => ({
      date: row.date,
      revenue: Number(row.revenue),
      total_discount: Number(row.total_discount),
      invoices_count: Number(row.invoices_count),
      total_cost: Number(row.total_cost),
      profit: Number(row.profit),
    }))
  }

  if (reportType === 'products') {
    const res = await pool.query(productsQuery, [startDate, endDate + ' 23:59:59'])
    return res.rows.map(row => ({
      product_name: row.product_name,
      category: row.category,
      qty_sold: Number(row.qty_sold),
      revenue: Number(row.revenue),
      total_cost: Number(row.total_cost),
      profit: Number(row.profit),
    }))
  }

  if (reportType === 'categories') {
    const res = await pool.query(categoriesQuery, [startDate, endDate + ' 23:59:59'])
    return res.rows.map(row => ({
      category: row.category,
      qty_sold: Number(row.qty_sold),
      revenue: Number(row.revenue),
      total_cost: Number(row.total_cost),
      profit: Number(row.profit),
      bills: Number(row.bills),
    }))
  }

  return []
})

ipcMain.handle('open-external', async (event, url) => {
  if (!url || typeof url !== 'string') {
    console.error('[openExternal] Invalid URL:', url)
    throw new Error('Invalid URL for external opening')
  }
  console.log('[openExternal] Opening URL:', url)
  try {
    await shell.openExternal(url)
    console.log('[openExternal] Successfully opened URL')
    return { success: true }
  } catch (err) {
    console.error('[openExternal] Error:', err)
    throw err
  }
})

ipcMain.handle('paste-html', async (event, html) => {
  const https = require('https')
  const crypto = require('crypto')
  const boundary = '----WheelBoundary' + crypto.randomBytes(8).toString('hex')
  const bodyParts = [
    `--${boundary}\r\nContent-Disposition: form-data; name="reqtype"\r\n\r\nfileupload`,
    `--${boundary}\r\nContent-Disposition: form-data; name="fileToUpload"; filename="wheel.html"\r\nContent-Type: text/html\r\n\r\n${html}`,
    `--${boundary}--`
  ]
  const body = bodyParts.join('\r\n')
  return new Promise((resolve, reject) => {
    const req = https.request('https://catbox.moe/user/api.php', {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': Buffer.byteLength(body)
      },
      timeout: 30000
    }, (resp) => {
      let data = ''
      resp.on('data', chunk => data += chunk)
      resp.on('end', () => resolve(data.trim()))
    })
    req.on('error', reject)
    req.on('timeout', () => { req.destroy(); reject(new Error('Upload timeout')) })
    req.write(body)
    req.end()
  })
})

ipcMain.handle('db-get-kpis', async () => {
  const revenueRes = await pool.query("SELECT COALESCE(SUM(total), 0) as total_revenue, COUNT(*) as total_invoices FROM invoices WHERE status = 'COMPLETED'")
  const revenue = revenueRes.rows[0]

  const costRes = await pool.query(`
    SELECT COALESCE(SUM(ii.quantity * p.cost_price), 0) as total_cost
    FROM invoice_items ii
    JOIN invoices i ON ii.invoice_id = i.id
    JOIN products p ON ii.product_id = p.id
    WHERE i.status = 'COMPLETED'
  `)
  const totalCost = Number(costRes.rows[0].total_cost)
  const profit = Number(revenue.total_revenue) - totalCost
  const profitMargin = Number(revenue.total_revenue) ? (profit / Number(revenue.total_revenue)) * 100 : 0

  // Calculate approximate stock value (Cost price * Qty)
  const stockRes = await pool.query(`
    SELECT COALESCE(SUM(p.cost_price * s.qty), 0) as stock_value
    FROM products p
    JOIN (
      SELECT product_id, SUM(CASE WHEN type = 'IN' THEN quantity ELSE -quantity END) AS qty
      FROM stock_entries
      GROUP BY product_id
    ) s ON p.id = s.product_id
    WHERE s.qty > 0
  `)
  const stockValue = stockRes.rows[0].stock_value

  return {
    revenue: Number(revenue.total_revenue),
    invoices: Number(revenue.total_invoices),
    stockValue: Number(stockValue),
    profit: Number(profit),
    profitMargin: Number(profitMargin),
  }
})

// ---- Printers (Placeholder for Phase 4) -----------------------------
ipcMain.handle('get-system-printers', async () => {
  const windows = BrowserWindow.getAllWindows()
  if (windows.length > 0) {
    return await windows[0].webContents.getPrintersAsync()
  }
  return []
})

ipcMain.handle('print-document', async (event, { html, printerName, silent, options }) => {
  console.log('[print-document] Starting print - silent:', silent, 'printerName:', printerName)

  const isSilent = silent === true || silent === 'true'
  const windows = BrowserWindow.getAllWindows()
  const parentWindow = windows.length > 0 ? windows[0] : null

  // Create a window for printing - SHOW it when not silent so print dialog can appear
  const printWindow = new BrowserWindow({
    show: !isSilent, // Show window if not silent print
    parent: parentWindow,
    width: 800,
    height: 600,
    center: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  try {
    // Load HTML content
    const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
    await printWindow.loadURL(dataUrl)

    console.log('[print-document] Content loading...')

    // Wait for content to fully load and render
    await new Promise((resolve) => {
      let loadFinished = false
      
      const onDidFinishLoad = () => {
        console.log('[print-document] Page loaded')
        loadFinished = true
        clearTimeout(fallbackTimer)
        setTimeout(resolve, 1000)
      }

      const fallbackTimer = setTimeout(() => {
        console.log('[print-document] Load timeout - proceeding')
        if (!loadFinished) resolve()
      }, 3000)

      printWindow.webContents.once('did-finish-load', onDidFinishLoad)
    })

    console.log('[print-document] Content ready, attempting print...')

    // Attempt print
    return new Promise((resolve, reject) => {
      let printCompleted = false
      
      const printOptions = {
        silent: isSilent,
        printBackground: true,
        margins: { marginType: 'printableArea' },
        ...options,
      }

      if (printerName) {
        printOptions.deviceName = printerName
      }

      console.log('[print-document] Print options:', JSON.stringify(printOptions))

      try {
        printWindow.webContents.print(printOptions, (success) => {
          console.log('[print-document] Print callback fired - success:', success)
          printCompleted = true
          
          // Keep window open a moment to allow print to queue
          setTimeout(() => {
            try {
              if (!printWindow.isDestroyed()) {
                printWindow.close()
              }
            } catch (e) {
              console.log('[print-document] Window close error:', e.message)
            }
          }, 1500)

          resolve({ success: true })
        })

        // Timeout for print dialog/completion
        const timeoutMs = isSilent ? 5000 : 30000 // 30s for user to interact with dialog
        setTimeout(() => {
          if (!printCompleted) {
            console.log('[print-document] Print timeout after', timeoutMs, 'ms')
            printCompleted = true
            
            try {
              if (!printWindow.isDestroyed()) {
                printWindow.close()
              }
            } catch (e) {
              // Ignore
            }
            
            resolve({ success: true })
          }
        }, timeoutMs)
      } catch (err) {
        console.error('[print-document] Print error:', err.message)
        printCompleted = true
        reject(err)
      }
    })
  } catch (err) {
    console.error('[print-document] Fatal error:', err.message)
    try {
      if (!printWindow.isDestroyed()) {
        printWindow.close()
      }
    } catch (e) {
      // Ignore
    }
    throw err
  }
})
