const { v2: cloudinary } = require('cloudinary');
const { detectImageType } = require('../utils/imageSignature');

// Kredensial hanya dibaca dari environment backend. API secret tidak pernah
// dikirim ke frontend maupun dimasukkan ke respons API.
const CLOUD_NAME = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
const API_KEY = (process.env.CLOUDINARY_API_KEY || '').trim();
const API_SECRET = (process.env.CLOUDINARY_API_SECRET || '').trim();

const PRODUCT_FOLDER = 'motofix/products';
const VEHICLE_FOLDER = 'motofix/vehicles';
const SERVICE_ORDER_FOLDER = 'motofix/service-orders';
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
      'CLOUDINARY_API_SECRET pada environment backend.'
  );
  error.status = 503;
  return error;
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/**
 * Unggah buffer gambar ke folder tertentu di Cloudinary.
 * Dipakai foto produk, kendaraan, dan pekerjaan servis.
 */
function uploadImage(buffer, folder) {
  if (!isConfigured) {
    return Promise.reject(configurationError());
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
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
          return reject(
            httpError(
              502,
              'Gagal mengunggah foto ke Cloudinary. Silakan coba lagi.'
            )
          );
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
 * Unggah buffer gambar produk ke Cloudinary.
 *
 * @param {Buffer} buffer Isi file yang sudah divalidasi berdasarkan signature.
 * @returns {Promise<{url: string, publicId: string}>}
 */
function uploadProductImage(buffer) {
  return uploadImage(buffer, PRODUCT_FOLDER);
}

/**
 * Simpan foto kendaraan/servis yang diterima multer di memori.
 * Mengembalikan URL absolut Cloudinary, atau null bila tidak ada file.
 *
 * @param {object|null|undefined} file
 * @param {string} folder
 * @returns {Promise<string|null>}
 */
async function savePhoto(file, folder) {
  if (!file) return null;

  const detected = detectImageType(file.buffer);
  if (!detected) {
    throw httpError(
      400,
      'Isi file bukan gambar JPG, PNG, atau WEBP yang valid'
    );
  }

  const image = await uploadImage(file.buffer, folder);
  return image.url;
}

/**
 * Ambil public_id dari URL Cloudinary milik akun ini.
 * Hanya folder motofix/ yang diproses agar aset lain tidak ikut terhapus.
 */
function publicIdFromUrl(url) {
  if (!url || typeof url !== 'string') return null;

  const marker = '/image/upload/';
  const index = url.indexOf(marker);
  if (index < 0) return null;
  if (CLOUD_NAME && !url.includes(`/${CLOUD_NAME}/`)) return null;

  return url
    .slice(index + marker.length)
    .replace(/^v\d+\//, '')
    .replace(/\.[a-zA-Z0-9]+(?:[?#].*)?$/, '');
}

/**
 * Hapus foto berdasarkan URL Cloudinary. Mengembalikan false bila URL bukan
 * foto Cloudinary milik aplikasi ini, sehingga caller bisa membersihkan path
 * lama (/uploads/...) dengan cara lain.
 */
async function deletePhotoByUrl(url) {
  const publicId = publicIdFromUrl(url);
  if (!publicId || !publicId.startsWith('motofix/')) return false;

  const result = await cloudinary.uploader.destroy(String(publicId), {
    resource_type: 'image',
    invalidate: true,
  });

  if (result.result !== 'ok' && result.result !== 'not found') {
    console.error('[CLOUDINARY DELETE ERROR]', publicId, result.result);
  }

  return true;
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
  uploadImage,
  savePhoto,
  deletePhotoByUrl,
  deleteProductImage,
  isCloudinaryConfigured,
  PRODUCT_FOLDER,
  VEHICLE_FOLDER,
  SERVICE_ORDER_FOLDER,
};
