const path = require('path')
const initSqlJs = require('sql.js')

// Tables included in a backup, in foreign-key-safe restore order
const BACKUP_TABLES = [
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

function isSqliteBuffer(buf) {
  return Buffer.isBuffer(buf) && buf.length > 16 && buf.subarray(0, 16).toString('utf8') === 'SQLite format 3\x00'
}

async function readSqliteBackup(buffer) {
  const SQL = await initSqlJs({
    locateFile: (file) => path.join(__dirname, '../node_modules/sql.js/dist', file),
  })

  const db = new SQL.Database(buffer)
  const data = {}

  for (const table of BACKUP_TABLES) {
    data[table] = []
    let stmt
    try {
      stmt = db.prepare(`SELECT * FROM "${table}"`)
      while (stmt.step()) {
        data[table].push(stmt.getAsObject())
      }
    } catch (e) {
      // Table missing from an older/partial backup → keep empty array
    } finally {
      if (stmt) stmt.free()
    }
  }

  db.close()
  return data
}

async function buildSqliteBuffer(data) {
  const SQL = await initSqlJs({
    locateFile: (file) => path.join(__dirname, '../node_modules/sql.js/dist', file),
  })

  const db = new SQL.Database()

  for (const [table, rows] of Object.entries(data)) {
    const columns = Array.from(new Set(rows.flatMap((r) => Object.keys(r))))

    if (columns.length === 0) {
      db.run(`CREATE TABLE "${table}" (id INTEGER)`)
      continue
    }

    const columnsSql = columns.map((col) => `"${col}" TEXT`).join(', ')
    db.run(`CREATE TABLE "${table}" (${columnsSql})`)

    const placeholders = columns.map(() => '?').join(', ')
    const insertSql = `INSERT INTO "${table}" (${columns.map((col) => `"${col}"`).join(', ')}) VALUES (${placeholders})`
    const stmt = db.prepare(insertSql)
    try {
      for (const row of rows) {
        stmt.run(columns.map((col) => {
          const value = row[col]
          if (value === null || value === undefined) return null
          if (typeof value === 'object') return JSON.stringify(value)
          return value
        }))
      }
    } finally {
      stmt.free()
    }
  }

  const buffer = Buffer.from(db.export())
  db.close()
  return buffer
}

module.exports = {
  BACKUP_TABLES,
  buildSqliteBuffer,
  isSqliteBuffer,
  readSqliteBackup,
}
