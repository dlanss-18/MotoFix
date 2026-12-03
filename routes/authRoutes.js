const express = require('express');
const authController = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { validate } = require('../middlewares/validateMiddleware');
const { registerSchema, loginSchema } = require('../validators/authValidator');

const router = express.Router();

// Public
router.post('/register', validate({ body: registerSchema }), authController.register);
router.post('/login', validate({ body: loginSchema }), authController.login);

// Butuh token
router.get('/profile', authMiddleware, authController.getProfile);

// Admin & pelanggan: daftar akun mekanik (dropdown penugasan pesanan dan
// pemilihan mekanik saat booking). Hanya id/nama/email yang dikirim.
router.get(
  '/mechanics',
  authMiddleware,
  roleMiddleware('admin', 'user'),
  authController.listMechanics
);

module.exports = router;
