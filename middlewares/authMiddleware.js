
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { createError } = require('./errorMiddleware');

/**
 * Middleware autentikasi JWT.
 * Header: Authorization: Bearer <token>
 */
async function authMiddleware(req, res, next) {
  try {
    const authorization = req.headers.authorization;

    // 1. Periksa token
    if (!authorization || !authorization.startsWith('Bearer ')) {
      throw createError(401, 'Akses ditolak, token tidak ditemukan');
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      throw createError(401, 'Token tidak boleh kosong');
    }

    // 2. Periksa konfigurasi JWT
    if (!process.env.JWT_SECRET) {
      throw createError(500, 'Konfigurasi JWT_SECRET belum tersedia');
    }

    // 3. Verifikasi JWT
    let payload;

    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw createError(401, 'Token sudah kedaluwarsa');
      }

      if (
        error.name === 'JsonWebTokenError' ||
        error.name === 'NotBeforeError'
      ) {
        throw createError(401, 'Token tidak valid');
      }

      throw error;
    }

    // 4. Validasi payload
    if (
      !payload ||
      typeof payload !== 'object' ||
      !Number.isInteger(Number(payload.id)) ||
      Number(payload.id) <= 0
    ) {
      throw createError(401, 'Payload token tidak valid');
    }

    // 5. Ambil data user dari database
    const [rows] = await pool.execute(
      `SELECT id, name, email, role, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [Number(payload.id)]
    );

    if (rows.length === 0) {
      throw createError(401, 'User tidak ditemukan');
    }

    // 6. Simpan user ke request
    req.user = rows[0];

    // 7. Lanjutkan request
    return next();

  } catch (error) {
    return next(error);
  }
}

module.exports = authMiddleware;
