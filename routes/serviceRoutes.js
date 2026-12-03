const express = require('express');
const serviceController = require('../controllers/serviceController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { validate } = require('../middlewares/validateMiddleware');
const { updateServiceSchema } = require('../validators/serviceValidator');
const { idParamSchema } = require('../validators/paramsValidator');

const router = express.Router();

router.use(authMiddleware);

// Semua role dapat melihat daftar harga servis.
router.get('/', serviceController.getServices);
router.get(
  '/:id',
  validate({ params: idParamSchema }),
  serviceController.getServiceById
);

// Hanya admin yang dapat mengubah harga layanan.
router.put(
  '/:id',
  roleMiddleware('admin'),
  validate({ params: idParamSchema, body: updateServiceSchema }),
  serviceController.updateService
);

module.exports = router;
