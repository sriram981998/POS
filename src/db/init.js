const crypto = require('crypto');
const PIN_SALT = process.env.PIN_SALT || 'pos-default-salt';

function hashPin(pin) {
  return crypto.scryptSync(String(pin), PIN_SALT, 64).toString('hex');
}

/**
 * Database schema initialization for PostgreSQL.
 * Runs on app start to ensure all required tables exist.
 * Uses `pg` which executes asynchronously.
 */
module.exports = async function initDb(pool) {
  // Products table – core inventory items
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      category_id INTEGER,
      sku VARCHAR(100),
      barcode VARCHAR(100),
      size VARCHAR(50),
      color VARCHAR(50),
      cost_price DECIMAL NOT NULL DEFAULT 0,
      selling_price DECIMAL NOT NULL DEFAULT 0,
      min_price DECIMAL NOT NULL DEFAULT 0,
      reorder_level INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP
    );
  `);

  // Create a partial unique index on barcode that allows multiple NULLs
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS products_barcode_unique_idx
    ON products (barcode) WHERE barcode IS NOT NULL;
  `);

  // Stock entries – records IN/OUT movements
  await pool.query(`
    CREATE TABLE IF NOT EXISTS stock_entries (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      type VARCHAR(10) NOT NULL CHECK (type IN ('IN', 'OUT')),
      quantity INTEGER NOT NULL,
      reason TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Invoices – header information
  await pool.query(`
    CREATE TABLE IF NOT EXISTS invoices (
      id SERIAL PRIMARY KEY,
      customer_name VARCHAR(255),
      customer_phone VARCHAR(50),
      payment_mode VARCHAR(50) NOT NULL,
      subtotal DECIMAL DEFAULT 0,
      discount DECIMAL DEFAULT 0,
      total DECIMAL DEFAULT 0,
      status VARCHAR(50) DEFAULT 'COMPLETED',
      created_by VARCHAR(255),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP
    );
  `);

  // Invoice items – line items linked to an invoice
  await pool.query(`
    CREATE TABLE IF NOT EXISTS invoice_items (
      id SERIAL PRIMARY KEY,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL,
      unit_price DECIMAL NOT NULL,
      discount DECIMAL NOT NULL DEFAULT 0,
      line_total DECIMAL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Optional – categories table (simple hierarchy)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE
    );
  `);

  // Price history – tracks changes to selling_price over time
  await pool.query(`
    CREATE TABLE IF NOT EXISTS price_history (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      old_price DECIMAL NOT NULL,
      new_price DECIMAL NOT NULL,
      changed_by VARCHAR(255),
      changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Users – Admin/Cashier accounts
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      role VARCHAR(50) NOT NULL CHECK (role IN ('Admin', 'Cashier')),
      pin_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Ensure default admin and cashier users exist
  const requiredUsers = [
    { name: 'Admin', role: 'Admin', pin: '1234' },
    { name: 'Cashier', role: 'Cashier', pin: '5678' },
  ];

  for (const user of requiredUsers) {
    const existing = await pool.query('SELECT id, pin_hash FROM users WHERE name = $1', [user.name]);
    if (existing.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (name, role, pin_hash, created_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)`,
        [user.name, user.role, hashPin(user.pin)]
      );
    } else {
      const storedHash = existing.rows[0].pin_hash || '';
      if (storedHash.length < 60 || !/^[0-9a-f]{128}$/.test(storedHash)) {
        await pool.query(
          'UPDATE users SET pin_hash = $1 WHERE name = $2',
          [hashPin(user.pin), user.name]
        );
      }
    }
  }

  // Activity log – audit trail
  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_log (
      id SERIAL PRIMARY KEY,
      user_id INTEGER,
      user_name VARCHAR(255),
      action VARCHAR(255) NOT NULL,
      details TEXT,
      timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Settings – key/value config
  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      key VARCHAR(255) PRIMARY KEY,
      value TEXT
    );
  `);

  // Discounts – rules
  await pool.query(`
    CREATE TABLE IF NOT EXISTS discounts (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      type VARCHAR(50) NOT NULL CHECK (type IN ('PERCENT', 'FLAT')),
      amount DECIMAL NOT NULL,
      min_subtotal DECIMAL DEFAULT 0,
      active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  // ---- Live migrations (safe to run on existing DBs) ----
  // Add min_price column if it doesn't exist (for existing installations)
  await pool.query(`
    ALTER TABLE products ADD COLUMN IF NOT EXISTS min_price DECIMAL NOT NULL DEFAULT 0;
  `);
};
