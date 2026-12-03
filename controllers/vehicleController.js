const { pool } = require('../config/db');
const { createError } = require('../middlewares/errorMiddleware');
const {
  getUploadedPhotoPath,
  deleteUploadedPhoto,
} = require('../middlewares/uploadMiddleware');
const { requireOwnCustomerId } = require('../utils/customerScope');

const VEHICLE_SELECT = `
  SELECT
    v.id,
    v.customer_id,
    c.name AS customer_name,
    c.phone AS customer_phone,
    v.plate_number,
    v.brand,
    v.model,
    v.year,
    v.photo,
    v.created_at
  FROM vehicles v
  JOIN customers c ON c.id = v.customer_id
`;

function parseOptionalId(value, label) {
  if (value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw createError(400, `${label} tidak valid`);
  }
  return parsed;
}

async function ensureCustomerExists(customerId) {
  const [rows] = await pool.execute('SELECT id FROM customers WHERE id = ? LIMIT 1', [
    customerId,
  ]);
  if (rows.length === 0) {
    throw createError(404, 'Pelanggan tidak ditemukan');
  }
}

/**
 * GET /api/vehicles?customer_id=1&q=beat
 *
 * Admin & mekanik melihat seluruh kendaraan. Role `user` selalu dibatasi ke
 * kendaraan milik pelanggannya sendiri, apa pun `customer_id` yang dikirim.
 */
async function getVehicles(req, res) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  let customerId = parseOptionalId(req.query.customer_id, 'customer_id');

  if (req.user.role === 'user') {
    customerId = await requireOwnCustomerId(req.user.id);
  }

  let sql = `${VEHICLE_SELECT} WHERE 1 = 1`;
  const params = [];

  if (customerId) {
    sql += ' AND v.customer_id = ?';
    params.push(customerId);
  }

  if (q) {
    sql += ' AND (v.plate_number LIKE ? OR v.brand LIKE ? OR v.model LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY v.created_at DESC, v.id DESC';

  const [rows] = await pool.execute(sql, params);

  res.status(200).json({
    success: true,
    message: 'Daftar kendaraan berhasil diambil',
    data: rows,
  });
}

/**
 * GET /api/vehicles/:id
 */
async function getVehicleById(req, res) {
  const { id } = req.params;

  const [rows] = await pool.execute(`${VEHICLE_SELECT} WHERE v.id = ? LIMIT 1`, [id]);
  if (rows.length === 0) {
    throw createError(404, 'Kendaraan tidak ditemukan');
  }

  if (req.user.role === 'user') {
    const ownCustomerId = await requireOwnCustomerId(req.user.id);
    if (rows[0].customer_id !== ownCustomerId) {
      throw createError(403, 'Anda tidak memiliki akses ke kendaraan ini');
    }
  }

  const [orders] = await pool.execute(
    `SELECT so.id, so.complaint, so.service_date, so.status, so.cost, so.photo,
            so.mechanic_id, u.name AS mechanic_name, so.created_at
     FROM service_orders so
     LEFT JOIN users u ON u.id = so.mechanic_id
     WHERE so.vehicle_id = ?
     ORDER BY so.service_date DESC, so.id DESC`,
    [id]
  );

  res.status(200).json({
    success: true,
    message: 'Detail kendaraan berhasil diambil',
    data: { ...rows[0], service_orders: orders },
  });
}

/**
 * POST /api/vehicles (admin, atau role user untuk kendaraan sendiri)
 * Mendukung JSON maupun multipart/form-data dengan field file "photo".
 *
 * Untuk role user, kepemilikan kendaraan ditentukan server — bukan dari
 * `customer_id` yang dikirim klien.
 */
async function createVehicle(req, res) {
  const { plate_number, brand, model, year } = req.body;

  let customerId = req.body.customer_id;

  if (req.user.role === 'user') {
    customerId = await requireOwnCustomerId(req.user.id);
  }

  await ensureCustomerExists(customerId);

  const photo = getUploadedPhotoPath(req.file);

  const [result] = await pool.execute(
    `INSERT INTO vehicles (customer_id, plate_number, brand, model, year, photo)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [customerId, plate_number, brand, model, year, photo]
  );

  const [rows] = await pool.execute(`${VEHICLE_SELECT} WHERE v.id = ?`, [result.insertId]);

  res.status(201).json({
    success: true,
    message: 'Kendaraan berhasil ditambahkan',
    data: rows[0],
  });
}

/**
 * PUT /api/vehicles/:id (admin, atau role user untuk kendaraan sendiri)
 */
async function updateVehicle(req, res) {
  const { id } = req.params;

  const [existingRows] = await pool.execute(
    'SELECT id, customer_id, plate_number, brand, model, year, photo FROM vehicles WHERE id = ? LIMIT 1',
    [id]
  );
  if (existingRows.length === 0) {
    throw createError(404, 'Kendaraan tidak ditemukan');
  }

  const existing = existingRows[0];

  let customerId = req.body.customer_id ?? existing.customer_id;

  if (req.user.role === 'user') {
    const ownCustomerId = await requireOwnCustomerId(req.user.id);
    if (existing.customer_id !== ownCustomerId) {
      throw createError(403, 'Anda tidak memiliki akses ke kendaraan ini');
    }
    customerId = ownCustomerId;
  } else if (req.body.customer_id !== undefined) {
    await ensureCustomerExists(customerId);
  }

  const plateNumber = req.body.plate_number ?? existing.plate_number;
  const brand = req.body.brand ?? existing.brand;
  const model = req.body.model ?? existing.model;
  const year = req.body.year ?? existing.year;

  let photo = existing.photo;
  if (req.file) {
    photo = getUploadedPhotoPath(req.file);
  }

  await pool.execute(
    `UPDATE vehicles
     SET customer_id = ?, plate_number = ?, brand = ?, model = ?, year = ?, photo = ?
     WHERE id = ?`,
    [customerId, plateNumber, brand, model, year, photo, id]
  );

  if (req.file && existing.photo) {
    deleteUploadedPhoto(existing.photo);
  }

  const [rows] = await pool.execute(`${VEHICLE_SELECT} WHERE v.id = ?`, [id]);

  res.status(200).json({
    success: true,
    message: 'Kendaraan berhasil diperbarui',
    data: rows[0],
  });
}

/**
 * DELETE /api/vehicles/:id (admin)
 * Menghapus kendaraan beserta pesanan servisnya (transaksi).
 */
async function deleteVehicle(req, res) {
  const { id } = req.params;

  const [existingRows] = await pool.execute(
    'SELECT id, photo FROM vehicles WHERE id = ? LIMIT 1',
    [id]
  );
  if (existingRows.length === 0) {
    throw createError(404, 'Kendaraan tidak ditemukan');
  }

  const connection = await pool.getConnection();
  let orderPhotos = [];

  try {
    await connection.beginTransaction();

    const [orders] = await connection.execute(
      'SELECT photo FROM service_orders WHERE vehicle_id = ?',
      [id]
    );
    orderPhotos = orders.map((order) => order.photo).filter(Boolean);

    await connection.execute('DELETE FROM service_orders WHERE vehicle_id = ?', [id]);
    await connection.execute('DELETE FROM vehicles WHERE id = ?', [id]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  deleteUploadedPhoto(existingRows[0].photo);
  orderPhotos.forEach(deleteUploadedPhoto);

  res.status(200).json({
    success: true,
    message: 'Kendaraan berhasil dihapus',
    data: { id },
  });
}

module.exports = {
  getVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
};
