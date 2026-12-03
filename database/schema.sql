-- ============================================================
-- MotoFix - Skema database
-- Struktur ini mengikuti tabel yang SUDAH ADA di database motofix_db
-- (nama tabel/kolom tidak diubah). Semua statement memakai IF NOT EXISTS
-- sehingga aman dijalankan pada database yang sudah memiliki tabel.
--
-- Catatan struktur yang sudah ada:
--   - users.email            = VARCHAR(100) UNIQUE
--   - users.role             = admin | mekanik | user
--   - customers.user_id      = akun login pelanggan (NULL untuk pelanggan
--                              yang didaftarkan admin tanpa akun)
--   - customers.address      = TEXT NULL
--   - vehicles.plate_number  = VARCHAR(20) UNIQUE
--   - vehicles.year          = YEAR NULL
--   - service_orders.mechanic_id = INT NULL (ON DELETE SET NULL)
--   - service_orders.vehicle_id  -> vehicles (tanpa ON DELETE CASCADE)
--
-- Role `user` adalah pelanggan bengkel yang mendaftar sendiri melalui
-- POST /api/auth/register. Role `admin` dan `mekanik` tetap seperti semula.
-- ============================================================

CREATE DATABASE IF NOT EXISTS motofix_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE motofix_db;

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'mekanik', 'user') NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY email (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS customers (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NULL DEFAULT NULL,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NULL DEFAULT NULL,
  address TEXT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_customer_user (user_id),
  CONSTRAINT fk_customer_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS vehicles (
  id INT NOT NULL AUTO_INCREMENT,
  customer_id INT NOT NULL,
  plate_number VARCHAR(20) NOT NULL,
  brand VARCHAR(50) NOT NULL,
  model VARCHAR(50) NOT NULL,
  year YEAR NULL DEFAULT NULL,
  photo VARCHAR(255) NULL DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY plate_number (plate_number),
  KEY fk_vehicle_customer (customer_id),
  CONSTRAINT fk_vehicle_customer
    FOREIGN KEY (customer_id) REFERENCES customers (id)
    ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS service_orders (
  id INT NOT NULL AUTO_INCREMENT,
  vehicle_id INT NOT NULL,
  mechanic_id INT NULL DEFAULT NULL,
  complaint TEXT NOT NULL,
  service_date DATE NOT NULL,
  status ENUM('menunggu', 'dikerjakan', 'selesai') NULL DEFAULT 'menunggu',
  cost DECIMAL(12, 2) NULL DEFAULT 0.00,
  photo VARCHAR(255) NULL DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_service_vehicle (vehicle_id),
  KEY fk_service_mechanic (mechanic_id),
  CONSTRAINT fk_service_vehicle
    FOREIGN KEY (vehicle_id) REFERENCES vehicles (id),
  CONSTRAINT fk_service_mechanic
    FOREIGN KEY (mechanic_id) REFERENCES users (id)
    ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- ============================================================
-- Akun admin awal (opsional, jalankan sekali)
-- Email    : admin@motofix.local
-- Password : admin123
-- Hash bcrypt di bawah dibuat dengan bcrypt (10 salt rounds).
-- SEGERA ganti password setelah login pertama di lingkungan nyata.
-- ============================================================
INSERT INTO users (name, email, password, role)
VALUES (
  'Admin MotoFix',
  'admin@motofix.local',
  '$2b$10$hB3lnnPDZVacMvQWO9QVl.dOR1a/6aQ/SV35at07ObKbxTQbWrebS',
  'admin'
)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Akun mekanik tidak lagi dibuat lewat registrasi publik (registrasi publik
-- selalu role `user`). Buat mekanik langsung di tabel users dengan hash bcrypt
-- baru, atau ubah role akun yang sudah ada:
--
--   UPDATE users SET role = 'mekanik' WHERE email = 'nama@bengkel.com';
--
-- Untuk database yang sudah berjalan, jalankan migration:
--   database/migrations/001_add_role_user.sql

-- ============================================================
-- Daftar harga servis & katalog produk sparepart
-- Tabel baru untuk fitur "Daftar Harga Servis" dan "Produk Sparepart".
-- Data contoh (harga, produk, foto) ada di:
--   database/migrations/002_add_services_and_products.sql
-- Kolom Cloudinary (image_url/image_public_id) ditambahkan oleh:
--   database/migrations/003_add_cloudinary_product_images.sql
-- Jalankan kedua migration tersebut setelah schema ini.
-- ============================================================

CREATE TABLE IF NOT EXISTS services (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  icon VARCHAR(40) NOT NULL DEFAULT 'service',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_service_name (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS product_categories (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(80) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_category_name (name),
  UNIQUE KEY uq_category_slug (slug)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS products (
  id INT NOT NULL AUTO_INCREMENT,
  category_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  stock INT NOT NULL DEFAULT 0,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  photo VARCHAR(255) NULL DEFAULT NULL,
  image_url VARCHAR(500) NULL DEFAULT NULL,
  image_public_id VARCHAR(255) NULL DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_product_name (name),
  KEY fk_product_category (category_id),
  CONSTRAINT fk_product_category
    FOREIGN KEY (category_id) REFERENCES product_categories (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
