require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');

const { pool } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const customerRoutes = require('./routes/customerRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const serviceOrderRoutes = require('./routes/serviceOrderRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const productRoutes = require('./routes/productRoutes');
const {
  notFoundHandler,
  errorHandler,
} = require('./middlewares/errorMiddleware');

const app = express();

// CORS: Flutter web memerlukan ini. Untuk mobile CORS tidak berpengaruh.
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Akses file upload: GET http://localhost:3000/uploads/<nama-file>
app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'), {
    maxAge: '1d',
    fallthrough: false,
  })
);

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MotoFix API berjalan',
    data: {
      name: 'MotoFix API',
      version: '1.0.0',
      docs: '/api/health',
    },
  });
});

// Health check yang benar-benar mengecek koneksi database.
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1 AS ok');
    res.status(200).json({
      success: true,
      message: 'API dan database terhubung',
      data: { database: 'connected' },
    });
  } catch (error) {
    // Catat detailnya di log server, jangan di response (bisa memuat host DB).
    console.error(
      '[HEALTH] Pemeriksaan database gagal:',
      error.code || error.message
    );
    res.status(503).json({
      success: false,
      message: 'API berjalan tetapi database tidak terhubung',
      data: { database: 'disconnected' },
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/service-orders', serviceOrderRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/products', productRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
