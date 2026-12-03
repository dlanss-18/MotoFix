
const { pool } = require('../config/db');
const { createError } = require('../middlewares/errorMiddleware');
const { deleteUploadedPhoto } = require('../middlewares/uploadMiddleware');
const { findOwnCustomer } = require('../utils/customerScope');
const { deletePhotoByUrl } = require('../config/cloudinary');

const CUSTOMER_COLUMNS = `
  c.id,
  c.user_id,
  c.name,
  c.phone,
  c.address,
  c.created_at,
  u.email AS email,
  (
    SELECT COUNT(*)
    FROM vehicles v
    WHERE v.customer_id = c.id
  ) AS vehicle_count
`;

// Pelanggan yang mendaftar sendiri memiliki akun di tabel users.
const CUSTOMER_FROM = `
  FROM customers c
  LEFT JOIN users u ON u.id = c.user_id
`;

async function findCustomerWithVehicles(customerId) {
  const [rows] = await pool.execute(
    `SELECT ${CUSTOMER_COLUMNS}
     ${CUSTOMER_FROM}
     WHERE c.id = ?
     LIMIT 1`,
    [customerId]
  );

  if (rows.length === 0) return null;

  const [vehicles] = await pool.execute(
    `SELECT
       id,
       customer_id,
       plate_number,
       brand,
       model,
       year,
       photo,
       created_at
     FROM vehicles
     WHERE customer_id = ?
     ORDER BY created_at DESC, id DESC`,
    [customerId]
  );

  return { ...rows[0], vehicles };
}

/**
 * GET /api/customers?q=andi
 */
async function getCustomers(req, res) {
  const q = typeof req.query.q === 'string'
    ? req.query.q.trim()
    : '';

  let sql = `SELECT ${CUSTOMER_COLUMNS} ${CUSTOMER_FROM}`;
  const params = [];

  if (q) {
    sql += ' WHERE c.name LIKE ? OR c.phone LIKE ?';
    params.push(`%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY c.created_at DESC, c.id DESC';

  const [rows] = await pool.execute(sql, params);

  return res.status(200).json({
    success: true,
    message: 'Daftar pelanggan berhasil diambil',
    data: rows,
  });
}

/**
 * GET /api/customers/:id
 */
async function getCustomerById(req, res) {
  const { id } = req.params;

  const customer = await findCustomerWithVehicles(id);

  if (!customer) {
    throw createError(404, 'Pelanggan tidak ditemukan');
  }

  return res.status(200).json({
    success: true,
    message: 'Detail pelanggan berhasil diambil',
    data: customer,
  });
}

/**
 * GET /api/customers/me (role user)
 * Profil pelanggan milik akun yang sedang login, beserta kendaraannya.
 */
async function getMyProfile(req, res) {
  const customer = await findOwnCustomer(req.user.id);

  if (!customer) {
    throw createError(404, 'Profil pelanggan untuk akun ini tidak ditemukan');
  }

  const detail = await findCustomerWithVehicles(customer.id);

  return res.status(200).json({
    success: true,
    message: 'Profil pelanggan berhasil diambil',
    data: detail,
  });
}

/**
 * PUT /api/customers/me (role user)
 * Pelanggan hanya dapat mengubah profilnya sendiri. Role, email, dan
 * tautan akun tidak dapat diubah dari endpoint ini.
 */
async function updateMyProfile(req, res) {
  if (Object.keys(req.body || {}).length === 0) {
    throw createError(400, 'Tidak ada data yang diperbarui');
  }

  const existing = await findOwnCustomer(req.user.id);

  if (!existing) {
    throw createError(404, 'Profil pelanggan untuk akun ini tidak ditemukan');
  }

  const name = req.body.name ?? existing.name;
  const phone = req.body.phone === undefined
    ? existing.phone
    : req.body.phone;
  const address = req.body.address === undefined
    ? existing.address
    : req.body.address;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    await connection.execute(
      `UPDATE customers
       SET name = ?, phone = ?, address = ?
       WHERE id = ?`,
      [name, phone, address, existing.id]
    );

    // Nama akun mengikuti nama profil agar konsisten di seluruh aplikasi.
    if (req.body.name !== undefined) {
      await connection.execute(
        'UPDATE users SET name = ? WHERE id = ?',
        [name, req.user.id]
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  const detail = await findCustomerWithVehicles(existing.id);

  return res.status(200).json({
    success: true,
    message: 'Profil pelanggan berhasil diperbarui',
    data: detail,
  });
}

/**
 * POST /api/customers
 * Hanya admin.
 */
async function createCustomer(req, res) {
  const { name, phone } = req.body;
  const address = req.body.address ?? null;

  const [result] = await pool.execute(
    `INSERT INTO customers (name, phone, address)
     VALUES (?, ?, ?)`,
    [name, phone, address]
  );

  const [rows] = await pool.execute(
    `SELECT ${CUSTOMER_COLUMNS}
     ${CUSTOMER_FROM}
     WHERE c.id = ?`,
    [result.insertId]
  );

  return res.status(201).json({
    success: true,
    message: 'Pelanggan berhasil ditambahkan',
    data: rows[0],
  });
}

/**
 * PUT /api/customers/:id
 * Hanya admin.
 */
async function updateCustomer(req, res) {
  const { id } = req.params;

  // Pastikan ada data yang ingin diperbarui.
  if (Object.keys(req.body || {}).length === 0) {
    throw createError(400, 'Tidak ada data yang diperbarui');
  }

  const [existingRows] = await pool.execute(
    `SELECT id, name, phone, address
     FROM customers
     WHERE id = ?
     LIMIT 1`,
    [id]
  );

  if (existingRows.length === 0) {
    throw createError(404, 'Pelanggan tidak ditemukan');
  }

  const existing = existingRows[0];

  const name = req.body.name ?? existing.name;
  const phone = req.body.phone ?? existing.phone;

  const address = req.body.address === undefined
    ? existing.address
    : req.body.address;

  await pool.execute(
    `UPDATE customers
     SET name = ?, phone = ?, address = ?
     WHERE id = ?`,
    [name, phone, address, id]
  );

  const [rows] = await pool.execute(
    `SELECT ${CUSTOMER_COLUMNS}
     ${CUSTOMER_FROM}
     WHERE c.id = ?`,
    [id]
  );

  return res.status(200).json({
    success: true,
    message: 'Pelanggan berhasil diperbarui',
    data: rows[0],
  });
}

/**
 * DELETE /api/customers/:id
 * Hanya admin.
 *
 * Menghapus pelanggan, kendaraan, dan pesanan servis
 * menggunakan transaksi database.
 *
 * File foto dihapus setelah transaksi berhasil.
 */
async function deleteCustomer(req, res) {
  const { id } = req.params;

  const connection = await pool.getConnection();

  let vehiclePhotos = [];
  let orderPhotos = [];

  try {
    await connection.beginTransaction();

    // Kunci data pelanggan selama proses penghapusan.
    const [customerRows] = await connection.execute(
      `SELECT id, user_id
       FROM customers
       WHERE id = ?
       FOR UPDATE`,
      [id]
    );

    if (customerRows.length === 0) {
      throw createError(404, 'Pelanggan tidak ditemukan');
    }

    const linkedUserId = customerRows[0].user_id;

    // Ambil dan kunci kendaraan pelanggan.
    const [vehicles] = await connection.execute(
      `SELECT id, photo
       FROM vehicles
       WHERE customer_id = ?
       FOR UPDATE`,
      [id]
    );

    const vehicleIds = vehicles.map((vehicle) => vehicle.id);

    vehiclePhotos = vehicles
      .map((vehicle) => vehicle.photo)
      .filter(Boolean);

    // Hapus pesanan servis terlebih dahulu.
    if (vehicleIds.length > 0) {
      const placeholders = vehicleIds.map(() => '?').join(', ');

      const [orders] = await connection.execute(
        `SELECT photo
         FROM service_orders
         WHERE vehicle_id IN (${placeholders})
         FOR UPDATE`,
        vehicleIds
      );

      orderPhotos = orders
        .map((order) => order.photo)
        .filter(Boolean);

      await connection.execute(
        `DELETE FROM service_orders
         WHERE vehicle_id IN (${placeholders})`,
        vehicleIds
      );

      // Hapus kendaraan.
      await connection.execute(
        `DELETE FROM vehicles
         WHERE customer_id = ?`,
        [id]
      );
    }

    // Hapus pelanggan.
    await connection.execute(
      'DELETE FROM customers WHERE id = ?',
      [id]
    );

    // Akun login pelanggan (role user) ikut dihapus agar tidak ada akun tanpa
    // profil. Role admin/mekanik tidak pernah tersentuh oleh operasi ini.
    if (linkedUserId) {
      await connection.execute(
        "DELETE FROM users WHERE id = ? AND role = 'user'",
        [linkedUserId]
      );
    }

    // Simpan perubahan.
    await connection.commit();

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }

  // Hapus foto setelah transaksi berhasil. Foto Cloudinary dan file seed lama
  // keduanya dibersihkan; kegagalan cleanup tidak membatalkan database.
  for (const photo of [...vehiclePhotos, ...orderPhotos]) {
    try {
      const handled = await deletePhotoByUrl(photo);
      if (!handled) await deleteUploadedPhoto(photo);
    } catch (error) {
      console.error('Gagal menghapus foto:', photo, error.message);
    }
  }

  return res.status(200).json({
    success: true,
    message: 'Pelanggan berhasil dihapus',
    data: { id },
  });
}

module.exports = {
  getCustomers,
  getCustomerById,
  getMyProfile,
  updateMyProfile,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};
