const path = require('path');
const multer = require('multer');

const { createError } = require('./errorMiddleware');
const { detectImageType } = require('../utils/imageSignature');

// File ditampung di memori lalu diunggah ke Cloudinary oleh controller.
// Vercel Function tidak memiliki disk yang bisa ditulis permanen, jadi
// multer.diskStorage tidak dapat dipakai di production.
const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);

const MAX_FILE_SIZE = 2 * 1024 * 1024;

function fileFilter(req, file, cb) {
  const extension = path.extname(file.originalname || '').toLowerCase();
  const mimeOk = ALLOWED_MIME_TYPES.has((file.mimetype || '').toLowerCase());
  const extensionOk = ALLOWED_EXTENSIONS.has(extension);

  if (!mimeOk || !extensionOk) {
    return cb(
      createError(400, 'Format file harus JPG, JPEG, atau PNG')
    );
  }

  return cb(null, true);
}

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

const uploadSingle = uploader.single('photo');

/**
 * Middleware upload foto kendaraan/pekerjaan servis:
 * - multipart/form-data, field `photo`
 * - maksimal 2 MB
 * - validasi MIME/ekstensi awal + signature isi file
 */
function uploadPhoto(req, res, next) {
  uploadSingle(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return next(createError(400, 'Ukuran foto maksimal 2 MB'));
        }
        if (error.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(
            createError(
              400,
              'Field file tidak dikenali. Gunakan field "photo"'
            )
          );
        }
        return next(createError(400, 'Gagal mengunggah foto'));
      }
      return next(error);
    }

    if (!req.file) return next();

    const detected = detectImageType(req.file.buffer);
    if (!detected || !['jpg', 'png'].includes(detected.format)) {
      return next(
        createError(
          400,
          'Isi file bukan gambar JPG atau PNG yang valid'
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

// Nama lama dipertahankan agar route yang sudah ada tidak perlu diubah.
// `upload` kini memakai memoryStorage, bukan diskStorage.
const upload = uploadPhoto;

/**
 * Helper lama untuk path /uploads/... pada data seed. File upload baru tidak
 * lagi memakai fungsi ini; controller memakai Cloudinary.
 */
function getUploadedPhotoPath(file) {
  return file && file.filename ? `/uploads/${file.filename}` : null;
}

/**
 * Hapus file lokal lama (/uploads/...). Hanya dipakai untuk data seed saat
 * backend berjalan di localhost; di Vercel file tersebut disajikan dari
 * folder public/.
 */
async function deleteUploadedPhoto(photoPath) {
  if (
    !photoPath ||
    typeof photoPath !== 'string' ||
    !photoPath.startsWith('/uploads/')
  ) {
    return;
  }

  const filename = photoPath.slice('/uploads/'.length);

  if (
    !filename ||
    filename !== path.basename(filename) ||
    !filename.startsWith('motofix-')
  ) {
    return;
  }

  const fs = require('fs');
  const baseDir = path.resolve(__dirname, '..', 'uploads');
  const filePath = path.resolve(baseDir, filename);

  if (!filePath.startsWith(`${baseDir}${path.sep}`)) {
    return;
  }

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('[UPLOAD CLEANUP ERROR]', error.message);
    }
  }
}

module.exports = {
  upload,
  uploadPhoto,
  getUploadedPhotoPath,
  deleteUploadedPhoto,
  MAX_FILE_SIZE,
};
