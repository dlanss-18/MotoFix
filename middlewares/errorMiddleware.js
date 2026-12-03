
const {
  getUploadedPhotoPath,
  deleteUploadedPhoto,
} = require('./uploadMiddleware');

/**
 * Membuat error dengan HTTP status.
 */
function createError(status, message, details) {
  const error = new Error(message);
  error.status = status;

  if (details) {
    error.details = details;
  }

  return error;
}

/**
 * Handler endpoint tidak ditemukan.
 */
function notFoundHandler(req, res, next) {
  next(
    createError(
      404,
      `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`
    )
  );
}

/**
 * Error handler terpusat.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = Number(err.status || err.statusCode || 500);
  let message = err.message || 'Terjadi kesalahan pada server';
  let errors;

  // Pastikan HTTP status valid
  if (!Number.isInteger(status) || status < 400 || status > 599) {
    status = 500;
  }

  // Zod validation error
  if (err.name === 'ZodError') {
    status = 400;
    message = 'Validasi input gagal';

    errors = (err.issues || []).map((issue) => ({
      field: issue.path.join('.') || null,
      message: issue.message,
    }));
  }

  // Multer error
  if (err.name === 'MulterError') {
    status = 400;

    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Ukuran file maksimal 2 MB';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Field file tidak dikenali. Gunakan field "photo"';
    } else {
      message = 'Gagal mengunggah file';
    }
  }

  // JWT error
  if (
    err.name === 'JsonWebTokenError' ||
    err.name === 'NotBeforeError'
  ) {
    status = 401;
    message = 'Token tidak valid';
  }

  if (err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Token sudah kedaluwarsa, silakan login ulang';
  }

  // JSON parsing error
  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Body request bukan JSON yang valid';
  }

  // MySQL duplicate entry
  if (err.code === 'ER_DUP_ENTRY') {
    status = 409;

    if (err.sqlMessage?.includes('plate_number')) {
      message = 'Nomor polisi sudah terdaftar';
    } else if (err.sqlMessage?.includes('email')) {
      message = 'Email sudah terdaftar';
    } else {
      message = 'Data sudah ada (duplikat)';
    }
  }

  // MySQL foreign key
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    status = 409;
    message = 'Data masih digunakan oleh data lain';
  }

  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    status = 400;
    message = 'Data relasi tidak ditemukan';
  }

  // MySQL connection error
  if (
    err.code === 'ECONNREFUSED' ||
    err.code === 'ER_ACCESS_DENIED_ERROR'
  ) {
    status = 500;
    message = 'Gagal terhubung ke database MySQL';
  }

  // Error server jangan membocorkan detail internal
  if (status >= 500) {
    console.error('[ERROR]', err);

    if (!err.status && !err.statusCode) {
      message = 'Terjadi kesalahan pada server';
    }
  }

  // Hapus file jika request gagal setelah upload
  if (req.file) {
    try {
      const filePath = getUploadedPhotoPath(req.file);

      if (filePath) {
        deleteUploadedPhoto(filePath);
      }
    } catch (cleanupError) {
      console.error('[UPLOAD CLEANUP ERROR]', cleanupError);
    }
  }

  return res.status(status).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
}

module.exports = {
  createError,
  notFoundHandler,
  errorHandler,
};
