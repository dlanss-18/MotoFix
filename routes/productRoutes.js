const express = require('express');
const productController = require('../controllers/productController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const {
  productUpload,
} = require('../middlewares/productUploadMiddleware');
const { validate } = require('../middlewares/validateMiddleware');
const {
  createProductSchema,
  updateProductSchema,
} = require('../validators/productValidator');
const { idParamSchema } = require('../validators/paramsValidator');

const router = express.Router();

router.use(authMiddleware);

// Katalog dapat dibaca semua role yang sudah login.
router.get('/', productController.getProducts);

// Didaftarkan sebelum "/:id" agar tidak tertukar dengan detail produk.
router.get('/categories', productController.getProductCategories);
router.get(
  '/:id',
  validate({ params: idParamSchema }),
  productController.getProductById
);

// Pengelolaan produk hanya untuk admin.
// productUpload harus SEBELUM validate agar field multipart terbaca.
// Foto diterima di memori, divalidasi berdasarkan isi file, lalu diunggah
// ke Cloudinary oleh controller (bukan disimpan permanen di server).
router.post(
  '/',
  roleMiddleware('admin'),
  productUpload,
  validate({ body: createProductSchema }),
  productController.createProduct
);

router.put(
  '/:id',
  roleMiddleware('admin'),
  productUpload,
  validate({ params: idParamSchema, body: updateProductSchema }),
  productController.updateProduct
);

router.delete(
  '/:id',
  roleMiddleware('admin'),
  validate({ params: idParamSchema }),
  productController.deleteProduct
);

module.exports = router;
