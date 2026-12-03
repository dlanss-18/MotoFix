
const mysql = require('mysql2/promise');
require('dotenv').config();

/**
 * Validasi konfigurasi database.
 */
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_CONNECTION_LIMIT = Number(
  process.env.DB_CONNECTION_LIMIT || 10
);

if (!Number.isInteger(DB_PORT) || DB_PORT < 1 || DB_PORT > 65535) {
  throw new Error('DB_PORT tidak valid');
}

if (
  !Number.isInteger(DB_CONNECTION_LIMIT) ||
  DB_CONNECTION_LIMIT < 1
) {
  throw new Error('DB_CONNECTION_LIMIT tidak valid');
}

/**
 * MySQL Connection Pool.
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: DB_PORT,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'motofix_db',

  waitForConnections: true,
  connectionLimit: DB_CONNECTION_LIMIT,
  queueLimit: 0,

  dateStrings: true,
  decimalNumbers: true,
  charset: 'utf8mb4',
});

/**
 * Menguji koneksi database.
 */
async function testConnection() {
  let connection;

  try {
    connection = await pool.getConnection();

    const [rows] = await connection.query(
      'SELECT 1 AS ok'
    );

    if (rows[0].ok !== 1) {
      throw new Error('Database connection test gagal');
    }

    return true;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

/**
 * Menutup connection pool.
 */
async function closePool() {
  await pool.end();
}

module.exports = {
  pool,
  testConnection,
  closePool,
};
 