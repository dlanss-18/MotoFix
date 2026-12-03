
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

// Pastikan folder uploads tersedia.
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
];

const ALLOWED_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
];

const MAX_FILE_SIZE = 2 * 1024 * 1024;

// =====================================
// STORAGE
// =====================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },

  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();

    const unique = `${Date.now()}-${crypto
      .randomBytes(8)
      .toString('hex')}`;

    cb(null, `motofix-${unique}${ext}`);
  },
});

// =====================================
// FILE FILTER
// =====================================

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();

  const mimeOk = ALLOWED_MIME_TYPES.includes(file.mimetype);
  const extOk = ALLOWED_EXTENSIONS.includes(ext);

  if (!mimeOk || !extOk) {
    const error = new Error(
      'Format file harus JPG, JPEG, atau PNG'
    );

    error.status = 400;

    return cb(error);
  }

  return cb(null, true);
}

// =====================================
// MULTER CONFIGURATION
// =====================================

const upload = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

// =====================================
// GET UPLOADED PHOTO PATH
// =====================================

function getUploadedPhotoPath(file) {
  if (!file || !file.filename) {
    return null;
  }

  return `/uploads/${file.filename}`;
}

// =====================================
// DELETE UPLOADED PHOTO
// =====================================

async function deleteUploadedPhoto(photoPath) {
  if (
    !photoPath ||
    typeof photoPath !== 'string' ||
    !photoPath.startsWith('/uploads/')
  ) {
    return;
  }

  const filename = photoPath.slice('/uploads/'.length);

  // Pastikan hanya nama file yang diperbolehkan.
  if (
    !filename ||
    filename !== path.basename(filename) ||
    !filename.startsWith('motofix-')
  ) {
    return;
  }

  const baseDir = path.resolve(UPLOAD_DIR);
  const filePath = path.resolve(baseDir, filename);

  // Proteksi path traversal.
  if (!filePath.startsWith(`${baseDir}${path.sep}`)) {
    return;
  }

  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(
        '[UPLOAD CLEANUP ERROR]',
        error.message
      );

      throw error;
    }
  }
}

module.exports = {
  upload,
  getUploadedPhotoPath,
  deleteUploadedPhoto,
  UPLOAD_DIR,
  MAX_FILE_SIZE,
};
