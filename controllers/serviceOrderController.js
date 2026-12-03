const { pool } = require('../config/db');
const { createError } = require('../middlewares/errorMiddleware');
const {
  getUploadedPhotoPath,
  deleteUploadedPhoto,
} = require('../middlewares/uploadMiddleware');
const { SERVICE_STATUSES } = require('../validators/serviceOrderValidator');
const { requireOwnCustomerId } = require('../utils/customerScope');

const ORDER_SELECT = `
  SELECT
    so.id,
    so.vehicle_id,
    v.plate_number,
    v.brand,
    v.model,
    v.year,
    v.photo AS vehicle_photo,
    c.id AS customer_id,
    c.name AS customer_name,
    c.phone AS customer_phone,
    so.mechanic_id,
    u.name AS mechanic_name,
    so.complaint,
    so.service_date,
    so.status,
    so.cost,
    so.photo,
    so.created_at
  FROM service_orders so
  JOIN vehicles v ON v.id = so.vehicle_id
  JOIN customers c ON c.id = v.customer_id
  LEFT JOIN users u ON u.id = so.mechanic_id
`;

function parseOptionalId(value, label) {
  if (value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw createError(400, `${label} tidak valid`);
  }
  return parsed;
}

async function ensureVehicleExists(vehicleId) {
  const [rows] = await pool.execute('SELECT id FROM vehicles WHERE id = ? LIMIT 1', [
    vehicleId,
  ]);
  if (rows.length === 0) {
    throw createError(404, 'Kendaraan tidak ditemukan');
  }
}

async function ensureMechanicExists(mechanicId) {
  const [rows] = await pool.execute(
    "SELECT id FROM users WHERE id = ? AND role = 'mekanik' LIMIT 1",
    [mechanicId]
  );
  if (rows.length === 0) {
    throw createError(404, 'Mekanik tidak ditemukan');
  }
}

async function findOrderById(id) {
  const [rows] = await pool.execute(`${ORDER_SELECT} WHERE so.id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

/**
 * GET /api/service-orders?status=menunggu&mechanic_id=2&vehicle_id=1
 * Admin melihat semua; mekanik hanya pesanan yang ditugaskan kepadanya.
 */
async function getServiceOrders(req, res) {
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const mechanicFilter = parseOptionalId(req.query.mechanic_id, 'mechanic_id');
  const vehicleFilter = parseOptionalId(req.query.vehicle_id, 'vehicle_id');

  if (status && !SERVICE_STATUSES.includes(status)) {
    throw createError(
      400,
      `Status harus salah satu dari: ${SERVICE_STATUSES.join(', ')}`
    );
  }

  let sql = `${ORDER_SELECT} WHERE 1 = 1`;
  const params = [];

  if (req.user.role === 'user') {
    // Pelanggan hanya melihat pesanan dari kendaraannya sendiri.
    const ownCustomerId = await requireOwnCustomerId(req.user.id);
    sql += ' AND c.id = ?';
    params.push(ownCustomerId);
  } else if (req.user.role === 'mekanik') {
    sql += ' AND so.mechanic_id = ?';
    params.push(req.user.id);
  } else if (mechanicFilter) {
    sql += ' AND so.mechanic_id = ?';
    params.push(mechanicFilter);
  }

  if (status) {
    sql += ' AND so.status = ?';
    params.push(status);
  }

  if (vehicleFilter) {
    sql += ' AND so.vehicle_id = ?';
    params.push(vehicleFilter);
  }

  sql += ' ORDER BY so.created_at DESC, so.id DESC';

  const [rows] = await pool.execute(sql, params);

  res.status(200).json({
    success: true,
    message: 'Daftar pesanan servis berhasil diambil',
    data: rows,
  });
}

/**
 * GET /api/service-orders/:id
 * Mekanik hanya boleh melihat pesanan miliknya.
 */
async function getServiceOrderById(req, res) {
  const order = await findOrderById(req.params.id);

  if (!order) {
    throw createError(404, 'Pesanan servis tidak ditemukan');
  }

  if (req.user.role === 'mekanik' && order.mechanic_id !== req.user.id) {
    throw createError(403, 'Anda tidak memiliki akses ke pesanan servis ini');
  }

  if (req.user.role === 'user') {
    const ownCustomerId = await requireOwnCustomerId(req.user.id);
    if (order.customer_id !== ownCustomerId) {
      throw createError(403, 'Anda tidak memiliki akses ke pesanan servis ini');
    }
  }

  res.status(200).json({
    success: true,
    message: 'Detail pesanan servis berhasil diambil',
    data: order,
  });
}

/**
 * POST /api/service-orders (admin)
 */
async function createServiceOrder(req, res) {
  const { vehicle_id: vehicleId, mechanic_id: mechanicId, complaint, service_date } =
    req.body;

  await ensureVehicleExists(vehicleId);
  await ensureMechanicExists(mechanicId);

  const status = req.body.status ?? 'menunggu';
  const cost = req.body.cost ?? 0;
  const photo = getUploadedPhotoPath(req.file);

  const [result] = await pool.execute(
    `INSERT INTO service_orders
       (vehicle_id, mechanic_id, complaint, service_date, status, cost, photo)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [vehicleId, mechanicId, complaint, service_date, status, cost, photo]
  );

  const order = await findOrderById(result.insertId);

  res.status(201).json({
    success: true,
    message: 'Pesanan servis berhasil dibuat',
    data: order,
  });
}

/**
 * POST /api/service-orders/bookings (role user)
 * Pelanggan mengajukan servis untuk kendaraannya sendiri. Mekanik boleh
 * dipilih dari akun terdaftar; jika kosong, mekanik ditentukan admin saat
 * penjadwalan (NULL).
 */
async function createBooking(req, res) {
  const {
    vehicle_id: vehicleId,
    mechanic_id: mechanicId,
    complaint,
    service_date: serviceDate,
  } = req.body;

  const ownCustomerId = await requireOwnCustomerId(req.user.id);

  const [vehicleRows] = await pool.execute(
    'SELECT id, customer_id FROM vehicles WHERE id = ? LIMIT 1',
    [vehicleId]
  );

  if (vehicleRows.length === 0) {
    throw createError(404, 'Kendaraan tidak ditemukan');
  }

  if (vehicleRows[0].customer_id !== ownCustomerId) {
    throw createError(403, 'Kendaraan bukan milik akun Anda');
  }

  if (mechanicId !== undefined) {
    await ensureMechanicExists(mechanicId);
  }

  const photo = getUploadedPhotoPath(req.file);

  const [result] = await pool.execute(
    `INSERT INTO service_orders
       (vehicle_id, mechanic_id, complaint, service_date, status, cost, photo)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [vehicleId, mechanicId ?? null, complaint, serviceDate, 'menunggu', 0, photo]
  );

  const order = await findOrderById(result.insertId);

  res.status(201).json({
    success: true,
    message: 'Booking servis berhasil dikirim',
    data: order,
  });
}

/**
 * PUT /api/service-orders/:id (admin)
 */
async function updateServiceOrder(req, res) {
  const { id } = req.params;

  const existing = await findOrderById(id);
  if (!existing) {
    throw createError(404, 'Pesanan servis tidak ditemukan');
  }

  if (req.body.vehicle_id !== undefined) {
    await ensureVehicleExists(req.body.vehicle_id);
  }
  if (req.body.mechanic_id !== undefined) {
    await ensureMechanicExists(req.body.mechanic_id);
  }

  const vehicleId = req.body.vehicle_id ?? existing.vehicle_id;
  const mechanicId = req.body.mechanic_id ?? existing.mechanic_id;
  const complaint = req.body.complaint ?? existing.complaint;
  const serviceDate = req.body.service_date ?? existing.service_date;
  const status = req.body.status ?? existing.status;
  const cost = req.body.cost ?? existing.cost;

  let photo = existing.photo;
  if (req.file) {
    photo = getUploadedPhotoPath(req.file);
  }

  await pool.execute(
    `UPDATE service_orders
     SET vehicle_id = ?, mechanic_id = ?, complaint = ?, service_date = ?,
         status = ?, cost = ?, photo = ?
     WHERE id = ?`,
    [vehicleId, mechanicId, complaint, serviceDate, status, cost, photo, id]
  );

  if (req.file && existing.photo) {
    deleteUploadedPhoto(existing.photo);
  }

  const order = await findOrderById(id);

  res.status(200).json({
    success: true,
    message: 'Pesanan servis berhasil diperbarui',
    data: order,
  });
}

/**
 * PATCH /api/service-orders/:id/status
 * Admin dapat mengubah status & biaya.
 * Mekanik dapat mengubah status, mengisi biaya servis (mis. saat menandai
 * selesai), dan mengunggah foto pekerjaan untuk pesanan miliknya.
 */
async function updateServiceOrderStatus(req, res) {
  const { id } = req.params;

  const existing = await findOrderById(id);
  if (!existing) {
    throw createError(404, 'Pesanan servis tidak ditemukan');
  }

  if (req.user.role === 'mekanik' && existing.mechanic_id !== req.user.id) {
    throw createError(403, 'Anda tidak memiliki akses ke pesanan servis ini');
  }

  const cost = req.body.cost ?? existing.cost;

  let photo = existing.photo;
  if (req.file) {
    photo = getUploadedPhotoPath(req.file);
  }

  await pool.execute(
    'UPDATE service_orders SET status = ?, cost = ?, photo = ? WHERE id = ?',
    [req.body.status, cost, photo, id]
  );

  if (req.file && existing.photo) {
    deleteUploadedPhoto(existing.photo);
  }

  const order = await findOrderById(id);

  res.status(200).json({
    success: true,
    message: 'Status pesanan servis berhasil diperbarui',
    data: order,
  });
}

/**
 * DELETE /api/service-orders/:id (admin)
 */
async function deleteServiceOrder(req, res) {
  const { id } = req.params;

  const [rows] = await pool.execute(
    'SELECT id, photo FROM service_orders WHERE id = ? LIMIT 1',
    [id]
  );
  if (rows.length === 0) {
    throw createError(404, 'Pesanan servis tidak ditemukan');
  }

  await pool.execute('DELETE FROM service_orders WHERE id = ?', [id]);
  deleteUploadedPhoto(rows[0].photo);

  res.status(200).json({
    success: true,
    message: 'Pesanan servis berhasil dihapus',
    data: { id },
  });
}

module.exports = {
  getServiceOrders,
  getServiceOrderById,
  createBooking,
  createServiceOrder,
  updateServiceOrder,
  updateServiceOrderStatus,
  deleteServiceOrder,
};
