const { requireOwnCustomerId } = require('../utils/customerScope');

/**
 * Menentukan cakupan data pelanggan untuk request yang sedang berjalan.
 *
 * - role `user` : `customer_id` pada body selalu ditimpa dengan id pelanggan
 *   milik akun yang login, sehingga pelanggan tidak dapat menulis data ke
 *   pelanggan lain walau mengirim `customer_id` sendiri.
 * - role lain (admin) : tidak diubah, perilaku lama tetap sama.
 *
 * Middleware ini harus dipasang SETELAH `authMiddleware` dan SETELAH parser
 * multipart (`upload.single`), tetapi SEBELUM `validate`, agar skema validasi
 * yang sama dapat dipakai untuk admin dan pelanggan.
 */
async function attachOwnCustomer(req, res, next) {
  try {
    if (!req.user || req.user.role !== 'user') {
      return next();
    }

    const customerId = await requireOwnCustomerId(req.user.id);

    req.customerScopeId = customerId;
    req.body = { ...(req.body || {}), customer_id: customerId };

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { attachOwnCustomer };
