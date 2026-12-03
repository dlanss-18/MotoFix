
const { createError } = require('./errorMiddleware');

// Role yang tersedia di database MotoFix.
// `user` adalah pelanggan bengkel yang mendaftar sendiri.
const VALID_ROLES = ['admin', 'mekanik', 'user'];

/**
 * Middleware pembatasan akses berdasarkan role.
 *
 * Pemakaian:
 * authMiddleware,
 * roleMiddleware('admin')
 *
 * Atau:
 * authMiddleware,
 * roleMiddleware('admin', 'mekanik')
 *
 * Role yang tidak terdaftar di VALID_ROLES akan ditolak, sehingga penambahan
 * role baru harus selalu disertai pembaruan daftar ini.
 */
function roleMiddleware(...allowedRoles) {
  return (req, res, next) => {
    // 1. Pastikan user sudah login
    if (!req.user) {
      return next(
        createError(401, 'Autentikasi diperlukan')
      );
    }

    // 2. Pastikan konfigurasi role tersedia
    if (allowedRoles.length === 0) {
      return next(
        createError(500, 'Role yang diizinkan belum dikonfigurasi')
      );
    }

    // 3. Validasi role yang dikonfigurasi
    const invalidRoles = allowedRoles.filter(
      (role) => !VALID_ROLES.includes(role)
    );

    if (invalidRoles.length > 0) {
      return next(
        createError(500, 'Konfigurasi role tidak valid')
      );
    }

    // 4. Periksa hak akses user
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        createError(
          403,
          `Akses ditolak. Endpoint ini hanya untuk role: ${allowedRoles.join(', ')}`
        )
      );
    }

    return next();
  };
}

module.exports = roleMiddleware;
