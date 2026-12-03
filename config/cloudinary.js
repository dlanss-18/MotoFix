const { v2: cloudinary } = require('cloudinary');

// Kredensial hanya dibaca dari environment backend. API secret tidak pernah
// dikirim ke frontend maupun dimasukkan ke respons API.
const CLOUD_NAME = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
const API_KEY = (process.env.CLOUDINARY_API_KEY || '').trim();
const API_SECRET = (process.env.CLOUDINARY_API_SECRET || '').trim();

const PRODUCT_FOLDER = 'motofix/products';
const UPLOAD_TIMEOUT_MS = 60 * 1000;

const isConfigured = Boolean(CLOUD_NAME && API_KEY && API_SECRET);

if (isConfigured) {
  cloudinary.config({
    cloud_name: CLOUD_NAME,
    api_key: API_KEY,
    api_secret: API_SECRET,
    secure: true,
  });
}

function isCloudinaryConfigured() {
  return isConfigured;
}

function configurationError() {
  const error = new Error(
    'Penyimpanan gambar Cloudinary belum dikonfigurasi. ' +
      'Isi CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan ' +
      'CLOUDINARY_API_SECRET pada file .env backend.'
  );
  error.status = 503;
  return error;
}

/**
 * Unggah buffer gambar produk ke Cloudinary.
 *
 * @param {Buffer} buffer Isi file yang sudah divalidasi berdasarkan signature.
 * @returns {Promise<{url: string, publicId: string}>}
 */
function uploadProductImage(buffer) {
  if (!isConfigured) {
    return Promise.reject(configurationError());
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: PRODUCT_FOLDER,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        unique_filename: true,
        overwrite: false,
        timeout: UPLOAD_TIMEOUT_MS,
      },
      (error, result) => {
        if (error || !result || !result.secure_url || !result.public_id) {
          console.error(
            '[CLOUDINARY UPLOAD ERROR]',
            error?.message || 'Respons Cloudinary kosong'
          );
          const uploadError = new Error(
            'Gagal mengunggah foto produk ke Cloudinary. Silakan coba lagi.'
          );
          uploadError.status = 502;
          return reject(uploadError);
        }

        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
}

/**
 * Hapus gambar produk dari Cloudinary. Hanya public_id di folder produk yang
 * diizinkan agar aset Cloudinary lain tidak ikut terhapus.
 *
 * @param {string|null|undefined} publicId
 */
async function deleteProductImage(publicId) {
  if (!publicId) return;

  if (!isConfigured) {
    throw configurationError();
  }

  if (!String(publicId).startsWith(`${PRODUCT_FOLDER}/`)) {
    console.warn('[CLOUDINARY SKIP DELETE] public_id di luar folder produk');
    return;
  }

  const result = await cloudinary.uploader.destroy(String(publicId), {
    resource_type: 'image',
    invalidate: true,
  });

  if (result.result !== 'ok' && result.result !== 'not found') {
    const error = new Error('Gagal menghapus foto produk dari Cloudinary');
    error.status = 502;
    throw error;
  }
}

module.exports = {
  uploadProductImage,
  deleteProductImage,
  isCloudinaryConfigured,
  PRODUCT_FOLDER,
};
