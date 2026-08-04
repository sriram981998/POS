const path = require('path')
const initSqlJs = require('sql.js')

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
  buildSqliteBuffer,
}
