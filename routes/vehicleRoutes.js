const express = require('express');
const vehicleController = require('../controllers/vehicleController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const {
  attachOwnCustomer,
} = require('../middlewares/customerScopeMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');
const { validate } = require('../middlewares/validateMiddleware');
const {
  createVehicleSchema,
  updateVehicleSchema,
} = require('../validators/vehicleValidator');
const { idParamSchema } = require('../validators/paramsValidator');

const router = express.Router();

router.use(authMiddleware);

// Admin & mekanik boleh membaca data kendaraan.
// Role user otomatis dibatasi ke kendaraan miliknya (lihat controller).
router.get('/', vehicleController.getVehicles);
router.get(
  '/:id',
  validate({ params: idParamSchema }),
  vehicleController.getVehicleById
);

// Admin boleh menambah/mengubah kendaraan pelanggan mana pun.
// Role user hanya untuk kendaraan miliknya sendiri; customer_id diisi server.
// upload.single('photo') harus SEBELUM validate agar field multipart terbaca.
router.post(
  '/',
  roleMiddleware('admin', 'user'),
  upload.single('photo'),
  attachOwnCustomer,
  validate({ body: createVehicleSchema }),
  vehicleController.createVehicle
);

router.put(
  '/:id',
  roleMiddleware('admin', 'user'),
  upload.single('photo'),
  attachOwnCustomer,
  validate({ params: idParamSchema, body: updateVehicleSchema }),
  vehicleController.updateVehicle
);

// Hapus kendaraan tetap hanya admin: data ini membawa riwayat servis.
router.delete(
  '/:id',
  roleMiddleware('admin'),
  validate({ params: idParamSchema }),
  vehicleController.deleteVehicle
);

module.exports = router;
