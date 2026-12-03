const path = require('path');
const multer = require('multer');

const { createError } = require('./errorMiddleware');
const { detectImageType } = require('../utils/imageSignature');

// Multer menyimpan sementara di memori, lalu controller mengunggah buffer ke
// Cloudinary. Tidak ada foto produk yang disimpan permanen di disk server.
const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const MAX_PRODUCT_IMAGE_SIZE = 5 * 1024 * 1024;

function fileFilter(req, file, cb) {
  const extension = path.extname(file.originalname || '').toLowerCase();
  const mimeOk = ALLOWED_MIME_TYPES.has((file.mimetype || '').toLowerCase());
  const extensionOk = ALLOWED_EXTENSIONS.has(extension);

  if (!mimeOk || !extensionOk) {
    const error = new Error(
      'Format foto produk harus JPG, JPEG, PNG, atau WEBP'
    );
    error.status = 400;
    return cb(error);
  }

  return cb(null, true);
}

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_PRODUCT_IMAGE_SIZE,
    files: 1,
  },
});

const uploadSingle = uploader.single('photo');

/**
 * Middleware upload foto produk:
 * - multipart/form-data, field `photo`
 * - maksimal 5 MB
 * - validasi MIME/ekstensi awal + signature isi file
 */
function productUpload(req, res, next) {
  uploadSingle(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return next(createError(400, 'Ukuran foto maksimal 5 MB'));
        }
        if (error.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(
            createError(400, 'Field file tidak dikenali. Gunakan field "photo"')
          );
        }
        return next(createError(400, 'Gagal mengunggah foto produk'));
      }
      return next(error);
    }

    if (!req.file) return next();

    const detected = detectImageType(req.file.buffer);
    if (!detected) {
      return next(
        createError(
          400,
          'Isi file bukan gambar JPG, JPEG, PNG, atau WEBP yang valid'
        )
      );
    }

    // Gunakan tipe hasil deteksi konten, bukan klaim klien.
    req.file.mimetype = detected.mime;
    req.file.detectedFormat = detected.format;
    req.file.detectedExtension = detected.extension;

    return next();
  });
}

module.exports = {
  productUpload,
  MAX_PRODUCT_IMAGE_SIZE,
};
