
const express = require('express');
const customerController = require('../controllers/customerController');

const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const { validate } = require('../middlewares/validateMiddleware');

const {
  createCustomerSchema,
  updateCustomerSchema,
} = require('../validators/customerValidator');

const { idParamSchema } = require('../validators/paramsValidator');

const router = express.Router();

// Semua endpoint wajib login.
router.use(authMiddleware);

// =====================================
// GET CUSTOMERS
// Admin dan mekanik boleh membaca.
// =====================================

router.get(
  '/',
  roleMiddleware('admin', 'mekanik'),
  customerController.getCustomers
);

// =====================================
// PROFIL PELANGGAN SENDIRI (role user)
// Didaftarkan sebelum "/:id" agar "/me" tidak terbaca sebagai id.
// =====================================

router.get(
  '/me',
  roleMiddleware('user'),
  customerController.getMyProfile
);

router.put(
  '/me',
  roleMiddleware('user'),
  validate({ body: updateCustomerSchema }),
  customerController.updateMyProfile
);

router.get(
  '/:id',
  roleMiddleware('admin', 'mekanik'),
  validate({ params: idParamSchema }),
  customerController.getCustomerById
);

// =====================================
// CREATE CUSTOMER
// Hanya admin.
// =====================================

router.post(
  '/',
  roleMiddleware('admin'),
  validate({ body: createCustomerSchema }),
  customerController.createCustomer
);

// =====================================
// UPDATE CUSTOMER
// Hanya admin.
// =====================================

router.put(
  '/:id',
  roleMiddleware('admin'),
  validate({ 
    params: idParamSchema,
    body: updateCustomerSchema,
  }),
  customerController.updateCustomer
);

// =====================================
// DELETE CUSTOMER
// Hanya admin.
// =====================================

router.delete(
  '/:id',
  roleMiddleware('admin'),
  validate({ params: idParamSchema }),
  customerController.deleteCustomer
);

module.exports = router;
        