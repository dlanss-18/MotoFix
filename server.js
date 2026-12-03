
require('dotenv').config();

const app = require('./app');
const { pool, testConnection } = require('./config/db');

const PORT = Number(process.env.PORT || 3000);

let isShuttingDown = false;

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('[FATAL] JWT_SECRET belum diatur di file .env');
    process.exit(1);
  }

  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    console.error('[FATAL] PORT tidak valid');
    process.exit(1);
  }

  try {
    await testConnection();
    console.log(
      `[DB] Terhubung ke database "${process.env.DB_NAME || 'motofix_db'}"`
    );
  } catch (error) {
    console.error('[FATAL] Gagal terhubung ke MySQL:', error.message);
    console.error(
      'Periksa DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, dan DB_NAME di file .env'
    );
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`[SERVER] MotoFix API berjalan di http://localhost:${PORT}`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`[FATAL] Port ${PORT} sudah dipakai proses lain`);
    } else {
      console.error('[FATAL] Gagal menjalankan server:', error.message);
    }
    process.exit(1);
  });

  async function shutdown(signal) {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`\n[SHUTDOWN] Menerima ${signal}, menutup server...`);

    server.close(async (error) => {
      try {
        if (error) throw error;

        await pool.end();
        console.log('[SHUTDOWN] Server dan koneksi database berhasil ditutup.');
        process.exitCode = 0;
      } catch (err) {
        console.error('[SHUTDOWN] Gagal menutup aplikasi:', err.message);
        process.exitCode = 1;
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

// Vercel dapat memilih server.js sebagai entry point. Saat di-import oleh
// runtime Function, file ini hanya perlu mengekspor app; tidak boleh membuka
// port atau menunggu testConnection sebelum request pertama.
if (require.main === module) {
  start();
}

module.exports = app;
