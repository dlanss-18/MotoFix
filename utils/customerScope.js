const { pool } = require('../config/db');
const { createError } = require('../middlewares/errorMiddleware');

/**
 * Relasi akun login (role `user`) dengan data pelanggan.
 *
 * Satu akun pelanggan memiliki tepat satu baris `customers` yang ditautkan
 * melalui `customers.user_id`. Pelanggan lama yang didaftarkan admin tetap
 * memiliki `user_id` NULL dan tidak terpengaruh.
 */

async function findOwnCustomer(userId, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT id, user_id, name, phone, address, created_at
     FROM customers
     WHERE user_id = ?
     LIMIT 1`,
    [Number(userId)]
  );

  return rows[0] || null;
}

/**
 * Mengambil id pelanggan milik akun role `user`.
 * Dilempar 404 jika akun belum memiliki profil pelanggan.
 */
async function requireOwnCustomerId(userId, connection = pool) {
  const customer = await findOwnCustomer(userId, connection);

  if (!customer) {
    throw createError(
      404,
      'Profil pelanggan untuk akun ini tidak ditemukan'
    );
  }

  return customer.id;
}

module.exports = {
  findOwnCustomer,
  requireOwnCustomerId,
};
