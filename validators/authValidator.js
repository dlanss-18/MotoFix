
const { z } = require('zod');

// ======================================
// EMAIL VALIDATION
// ======================================

const emailSchema = z
  .string({ message: 'Email wajib diisi' })
  .trim()
  .toLowerCase()
  .min(1, 'Email wajib diisi')
  .max(100, 'Email maksimal 100 karakter')
  .email('Format email tidak valid');

// ======================================
// PASSWORD VALIDATION
// ======================================

const passwordSchema = z
  .string({ message: 'Password wajib diisi' })
  .min(6, 'Password minimal 6 karakter')
  .max(72, 'Password maksimal 72 karakter');

// ======================================
// REGISTER VALIDATION
// ======================================

const registerSchema = z
  .object({
    name: z
      .string({ message: 'Nama wajib diisi' })
      .trim()
      .min(2, 'Nama minimal 2 karakter')
      .max(100, 'Nama maksimal 100 karakter'),

    email: emailSchema,

    password: passwordSchema,

    // Default pelanggan. Admin/mekanik wajib menyertakan invite_code yang
    // cocok dengan STAFF_INVITE_CODE (dicek di controller).
    role: z
      .enum(['admin', 'mekanik', 'user'], {
        message: 'Jenis akun tidak valid',
      })
      .default('user'),

    invite_code: z
      .string({ message: 'Kode undangan tidak valid' })
      .trim()
      .max(100, 'Kode undangan maksimal 100 karakter')
      .optional(),
  })
  .strict();

// ======================================
// LOGIN VALIDATION
// ======================================

const loginSchema = z
  .object({
    email: emailSchema,

    password: z
      .string({ message: 'Password wajib diisi' })
      .min(1, 'Password wajib diisi')
      .max(72, 'Password maksimal 72 karakter'),

    // Pilihan "Masuk sebagai" pada aplikasi. Opsional agar klien lama tetap
    // bisa login; bila dikirim, controller memastikan cocok dengan role akun.
    role: z
      .enum(['admin', 'mekanik', 'user'], {
        message: 'Jenis akun tidak valid',
      })
      .optional(),
  })
  .strict();

module.exports = {
  registerSchema,
  loginSchema,
};
