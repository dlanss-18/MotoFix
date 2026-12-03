-- ============================================================
-- MotoFix - Migration: foto produk berbasis Cloudinary
-- ============================================================
-- Jalankan pada database `motofix_db` yang sudah berjalan:
--
--   mysql -u root -p motofix_db < database/migrations/003_add_cloudinary_product_images.sql
--
-- Perubahan:
--   1. products.image_url        : URL aman (secure_url) dari Cloudinary
--   2. products.image_public_id  : public_id Cloudinary untuk hapus/ganti foto
--   3. Foto produk lama (kolom `photo`) disalin ke image_url sebagai data awal.
--
-- Kolom `photo` tidak dihapus agar data lama dan endpoint lama tetap aman.
-- Upload baru tidak lagi disimpan ke disk server; file baru langsung ke
-- Cloudinary pada folder motofix/products.
--
-- Script aman dijalankan ulang: penambahan kolom dicek melalui
-- information_schema sebelum ALTER TABLE.
-- ============================================================

USE motofix_db;

-- 1. Kolom image_url ------------------------------------------------

SET @db_name = DATABASE();

SET @has_image_url = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db_name
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'image_url'
);

SET @sql = IF(
  @has_image_url = 0,
  'ALTER TABLE products ADD COLUMN image_url VARCHAR(500) NULL DEFAULT NULL AFTER photo',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Kolom image_public_id ------------------------------------------

SET @has_image_public_id = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db_name
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'image_public_id'
);

SET @sql = IF(
  @has_image_public_id = 0,
  'ALTER TABLE products ADD COLUMN image_public_id VARCHAR(255) NULL DEFAULT NULL AFTER image_url',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3. Salin path foto seed lama ke image_url -------------------------
-- Produk lama tetap tampil sampai admin mengganti fotonya dengan upload
-- Cloudinary. image_public_id dibiarkan NULL karena bukan milik Cloudinary.

UPDATE products
SET image_url = photo
WHERE (image_url IS NULL OR image_url = '')
  AND photo IS NOT NULL
  AND photo <> '';
