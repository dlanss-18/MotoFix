const { pool } = require('../config/db');
const { createError } = require('../middlewares/errorMiddleware');

const SERVICE_SELECT = `
  SELECT id, name, description, price, icon, is_active, created_at, updated_at
  FROM services
`;

function normalize(service) {
  return {
    ...service,
    is_active: Boolean(service.is_active),
  };
}

/**
 * GET /api/services?q=servis
 * Customer & mekanik hanya melihat layanan aktif. Admin melihat semua.
 */
async function getServices(req, res) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  let sql = `${SERVICE_SELECT} WHERE 1 = 1`;
  const params = [];

  if (req.user.role !== 'admin') {
    sql += ' AND is_active = 1';
  }

  if (q) {
    sql += ' AND (name LIKE ? OR description LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY id ASC';

  const [rows] = await pool.execute(sql, params);

  res.status(200).json({
    success: true,
    message: 'Daftar harga servis berhasil diambil',
    data: rows.map(normalize),
  });
}

/**
 * GET /api/services/:id
 */
async function getServiceById(req, res) {
  const [rows] = await pool.execute(
    `${SERVICE_SELECT} WHERE id = ? LIMIT 1`,
    [req.params.id]
  );

  if (rows.length === 0) {
    throw createError(404, 'Layanan servis tidak ditemukan');
  }

  if (req.user.role !== 'admin' && !rows[0].is_active) {
    throw createError(404, 'Layanan servis tidak ditemukan');
  }

  res.status(200).json({
    success: true,
    message: 'Detail layanan servis berhasil diambil',
    data: normalize(rows[0]),
  });
}

/**
 * PUT /api/services/:id (admin)
 * Admin dapat mengubah harga, nama, deskripsi, ikon, dan status aktif.
 */
async function updateService(req, res) {
  const { id } = req.params;

  const [existingRows] = await pool.execute(
    `${SERVICE_SELECT} WHERE id = ? LIMIT 1`,
    [id]
  );

  if (existingRows.length === 0) {
    throw createError(404, 'Layanan servis tidak ditemukan');
  }

  const existing = existingRows[0];

  const name = req.body.name ?? existing.name;
  const description = req.body.description ?? existing.description;
  const price = req.body.price ?? existing.price;
  const icon = req.body.icon ?? existing.icon;
  const isActive = req.body.is_active ?? existing.is_active;

  await pool.execute(
    `UPDATE services
     SET name = ?, description = ?, price = ?, icon = ?, is_active = ?
     WHERE id = ?`,
    [name, description, price, icon, isActive, id]
  );

  const [rows] = await pool.execute(
    `${SERVICE_SELECT} WHERE id = ? LIMIT 1`,
    [id]
  );

  res.status(200).json({
    success: true,
    message: 'Harga layanan servis berhasil diperbarui',
    data: normalize(rows[0]),
  });
}

module.exports = {
  getServices,
  getServiceById,
  updateService,
};
