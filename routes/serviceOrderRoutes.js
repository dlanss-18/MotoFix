const express = require('express');
const serviceOrderController = require('../controllers/serviceOrderController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');
const { validate } = require('../middlewares/validateMiddleware');
const {
  createServiceOrderSchema,
  createBookingSchema,
  updateServiceOrderSchema,
  updateStatusSchema,
} = require('../validators/serviceOrderValidator');
const { idParamSchema } = require('../validators/paramsValidator');

const router = express.Router();

router.use(authMiddleware);

// Admin melihat semua, mekanik hanya pesanan miliknya, dan role user hanya
// pesanan dari kendaraannya sendiri (difilter di controller).
router.get('/', serviceOrderController.getServiceOrders);
router.get(
  '/:id',
  validate({ params: idParamSchema }),
  serviceOrderController.getServiceOrderById
);

// Booking mandiri pelanggan (role user).
// Didaftarkan sebelum "/:id" agar tidak tertukar dengan detail pesanan.
router.post(
  '/bookings',
  roleMiddleware('user'),
  upload.single('photo'),
  validate({ body: createBookingSchema }),
  serviceOrderController.createBooking
);

// Admin membuat & mengubah pesanan secara penuh.
router.post(
  '/',
  roleMiddleware('admin'),
  upload.single('photo'),
  validate({ body: createServiceOrderSchema }),
  serviceOrderController.createServiceOrder
);

router.put(
  '/:id',
  roleMiddleware('admin'),
  upload.single('photo'),
  validate({ params: idParamSchema, body: updateServiceOrderSchema }),
  serviceOrderController.updateServiceOrder
);

// Admin & mekanik (hanya pesanan yang ditugaskan) dapat memperbarui status,
// mengisi biaya servis (wajib saat "selesai"), dan mengunggah foto pekerjaan.
// Role user tidak boleh mengubah status.
router.patch(
  '/:id/status',
  roleMiddleware('admin', 'mekanik'),
  upload.single('photo'),
  validate({ params: idParamSchema, body: updateStatusSchema }),
  serviceOrderController.updateServiceOrderStatus
);

router.delete(
  '/:id',
  roleMiddleware('admin'),
  validate({ params: idParamSchema }),
  serviceOrderController.deleteServiceOrder
);

module.exports = router;
