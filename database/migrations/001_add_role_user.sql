-- ============================================================
-- MotoFix - Migration: menambahkan role `user` (pelanggan)
-- ============================================================
-- Jalankan SEKALI pada database `motofix_db` yang sudah berjalan:
--
--   mysql -u root -p motofix_db < database/migrations/001_add_role_user.sql
--
-- Perubahan:
--   1. users.role  : ENUM('admin','mekanik') -> ENUM('admin','mekanik','user')
--   2. customers   : tambah kolom user_id (akun login pelanggan) + UNIQUE + FK
--   3. customers   : phone boleh NULL karena registrasi mandiri hanya
--                    mengirim nama, email, dan password
--
-- Script aman dijalankan ulang: penambahan kolom/index/FK diperiksa lewat
-- information_schema. Data lama tidak dihapus dan role admin/mekanik tetap.
-- ============================================================

USE motofix_db;

-- 1. Role baru -------------------------------------------------

ALTER TABLE users
  MODIFY COLUMN role ENUM('admin', 'mekanik', 'user') NOT NULL;

-- 2. Nomor telepon opsional ------------------------------------

ALTER TABLE customers
  MODIFY COLUMN phone VARCHAR(20) NULL DEFAULT NULL;

-- 3. customers.user_id ----------------------------------------

SET @has_column := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'customers'
    AND COLUMN_NAME = 'user_id'
);

SET @sql := IF(
  @has_column = 0,
  'ALTER TABLE customers ADD COLUMN user_id INT NULL DEFAULT NULL AFTER id',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_index := (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'customers'
    AND INDEX_NAME = 'uq_customer_user'
);

SET @sql := IF(
  @has_index = 0,
  'ALTER TABLE customers ADD UNIQUE KEY uq_customer_user (user_id)',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_fk := (
  SELECT COUNT(*)
  FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'customers'
    AND CONSTRAINT_NAME = 'fk_customer_user'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);

SET @sql := IF(
  @has_fk = 0,
  'ALTER TABLE customers
     ADD CONSTRAINT fk_customer_user
     FOREIGN KEY (user_id) REFERENCES users (id)
     ON DELETE CASCADE',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 4. Akun mekanik lama tetap mekanik. Registrasi publik berikutnya selalu
--    menghasilkan role `user`. Untuk mengubah akun menjadi mekanik:
--
--    UPDATE users SET role = 'mekanik' WHERE email = 'nama@bengkel.com';
