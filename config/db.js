const fs = require('fs');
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
 * Aiven MySQL mengharuskan TLS. DB_SSL=true mengaktifkan TLS;
 * DB_SSL_CA_PATH opsional berisi path CA Aiven. Jika CA tidak disediakan,
 * set DB_SSL_REJECT_UNAUTHORIZED=false (mis. untuk sertifikat self-signed).
 */
const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_SSL_MODE = String(process.env.DB_SSL || 'auto').toLowerCase();
const IS_AIVEN_HOST = /\.aivencloud\.com$/i.test(DB_HOST);
const DB_SSL = DB_SSL_MODE === 'true' || (DB_SSL_MODE !== 'false' && IS_AIVEN_HOST);
const DB_SSL_CA_PATH = (process.env.DB_SSL_CA_PATH || '').trim();

// Tanpa file CA, sertifikat Aiven ditolak sebagai self-signed pada beberapa
// lingkungan (termasuk Vercel). Default untuk host Aiven dalam kondisi ini
// adalah menerima sertifikat agar koneksi tidak gagal. Set variabel ini ke
// true setelah DB_SSL_CA_PATH diisi dengan CA resmi Aiven.
const REJECT_RAW = String(
  process.env.DB_SSL_REJECT_UNAUTHORIZED || ''
).toLowerCase();
const DB_SSL_REJECT_UNAUTHORIZED =
  REJECT_RAW === ''
    ? !(IS_AIVEN_HOST && !DB_SSL_CA_PATH)
    : REJECT_RAW !== 'false';

const ssl = DB_SSL
  ? {
      ...(DB_SSL_CA_PATH
        ? { ca: fs.readFileSync(DB_SSL_CA_PATH, 'utf8') }
        : {}),
      rejectUnauthorized: DB_SSL_REJECT_UNAUTHORIZED,
    }
  : undefined;

/**
 * MySQL Connection Pool.
 * Satu instance untuk seluruh proses (jangan dibuat per request).
 */
const pool = mysql.createPool({
  host: DB_HOST,
  port: DB_PORT,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'motofix_db',

  ...(ssl ? { ssl } : {}),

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
