require('dotenv').config()
const { Pool } = require('pg');


const pool = new Pool({
  user: process.env.POSTGRES_USER || 'pos_user',
  host: process.env.POSTGRES_HOST || 'localhost',
  database: process.env.POSTGRES_DB || 'pos_db',
  password: process.env.POSTGRES_PASSWORD || 'pos_password',
  port: process.env.POSTGRES_PORT || 5432,
});

async function init() {
  const initDb = require('./init');
  await initDb(pool);
}

// Call init to ensure DB is initialized
init().catch(console.error);

module.exports = pool;
