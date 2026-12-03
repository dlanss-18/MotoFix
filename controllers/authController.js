const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { createError } = require('../middlewares/errorMiddleware');

const SALT_ROUNDS = 10;

const ROLE_LABELS = {
  admin: 'Admin',
  mekanik: 'Mekanik',
  user: 'Pelanggan',
};

/**
 * Registrasi staf (admin/mekanik) hanya boleh dengan kode undangan yang
 * disimpan di environment, bukan di kode sumber. Perbandingan dibuat
 * constant-time agar kode tidak bisa ditebak lewat perbedaan waktu respons.
 */
function isValidStaffInvite(code) {
  const expected = process.env.STAFF_INVITE_CODE;
  if (!expected || !code) return false;

  const provided = Buffer.from(String(code));
  const secret = Buffer.from(String(expected));
  if (provided.length !== secret.length) return false;

  return crypto.timingSafeEqual(provided, secret);
}

function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

/**
 * POST /api/auth/register
 * Membuat akun `user` (pelanggan), `admin`, atau `mekanik`.
 *
 * Akun pelanggan bebas didaftarkan dan otomatis mendapat baris `customers`
 * yang terhubung melalui customers.user_id. Akun admin/mekanik hanya dibuat
 * bila `invite_code` cocok dengan STAFF_INVITE_CODE di environment; tanpa
 * kode yang benar server menolak sehingga publik tidak bisa menjadi admin.
 */
async function register(req, res) {
  const {
    name,
    email,
    password,
    role = 'user',
    invite_code: inviteCode,
  } = req.body;

  if (role !== 'user') {
    if (!process.env.STAFF_INVITE_CODE) {
      throw createError(
        403,
        'Pendaftaran akun staf belum diaktifkan. Hubungi pemilik bengkel.'
      );
    }
    if (!isValidStaffInvite(inviteCode)) {
      throw createError(403, 'Kode undangan staf salah');
    }
  }

  const [existing] = await pool.execute(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  if (existing.length > 0) {
    throw createError(409, 'Email sudah terdaftar');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  const connection = await pool.getConnection();
  let userId;

  try {
    await connection.beginTransaction();

    const [result] = await connection.execute(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, hashedPassword, role]
    );
    userId = result.insertId;

    // Profil pelanggan hanya untuk role user. Nomor telepon & alamat
    // dilengkapi lewat PUT /api/customers/me setelah login.
    if (role === 'user') {
      await connection.execute(
        'INSERT INTO customers (user_id, name, phone, address) VALUES (?, ?, ?, ?)',
        [userId, name, null, null]
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();

    if (error && error.code === 'ER_DUP_ENTRY') {
      throw createError(409, 'Email sudah terdaftar');
    }

    throw error;
  } finally {
    connection.release();
  }

  const [rows] = await pool.execute(
    'SELECT id, name, email, role, created_at FROM users WHERE id = ?',
    [userId]
  );
  const user = rows[0];

  const [customerRows] = await pool.execute(
    'SELECT id, user_id, name, phone, address, created_at FROM customers WHERE user_id = ? LIMIT 1',
    [userId]
  );

  // Akun staf tidak punya profil pelanggan.
  const customer = role === 'user' ? customerRows[0] || null : null;

  const token = generateToken(user);

  res.status(201).json({
    success: true,
    message: 'Registrasi berhasil',
    data: { user, token, customer },
  });
}

/**
 * POST /api/auth/login
 */
async function login(req, res) {
  const { email, password, role } = req.body;

  const [rows] = await pool.execute(
    'SELECT id, name, email, password, role, created_at FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  if (rows.length === 0) {
    console.warn('[AUTH] Login gagal: email tidak ditemukan:', email);
    throw createError(401, 'Email atau password salah');
  }

  const user = rows[0];
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    console.warn(
      `[AUTH] Login gagal: password tidak cocok untuk ${email} ` +
        `(role akun: ${user.role})`
    );
    throw createError(401, 'Email atau password salah');
  }

  console.log(`[AUTH] Login berhasil: ${email} (role: ${user.role})`);

  // Bila aplikasi mengirim pilihan "Masuk sebagai", role harus cocok dengan
  // role akun. Ini mencegah admin tidak sengaja masuk lewat pintu pelanggan.
  if (role && role !== user.role) {
    throw createError(
      403,
      `Akun ini terdaftar sebagai ${ROLE_LABELS[user.role] || user.role}. ` +
        `Pilih "${ROLE_LABELS[user.role] || user.role}" untuk masuk.`
    );
  }

  // Jangan pernah mengirim password/hash ke response.
  const { password: _password, ...safeUser } = user;
  const token = generateToken(safeUser);

  // Informasi role ikut pada user agar Flutter dapat memilih dashboard.
  // JWT juga memuat { id, email, role }.
  res.status(200).json({
    success: true,
    message: 'Login berhasil',
    data: { user: safeUser, token },
  });
}

/**
 * GET /api/auth/profile
 */
async function getProfile(req, res) {
  res.status(200).json({
    success: true,
    message: 'Profil berhasil diambil',
    data: { user: req.user },
  });
}

/**
 * GET /api/auth/mechanics (admin)
 * Dipakai frontend untuk memilih mekanik saat membuat pesanan servis.
 */
async function listMechanics(req, res) {
  const [rows] = await pool.execute(
    'SELECT id, name, email, role, created_at FROM users WHERE role = ? ORDER BY name ASC',
    ['mekanik']
  );

  res.status(200).json({
    success: true,
    message: 'Daftar mekanik berhasil diambil',
    data: rows,
  });
}

module.exports = { register, login, getProfile, listMechanics };
