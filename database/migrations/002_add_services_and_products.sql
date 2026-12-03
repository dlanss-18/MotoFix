-- ============================================================
-- MotoFix - Migration: daftar harga servis + katalog produk
-- ============================================================
-- Jalankan pada database `motofix_db` yang sudah berjalan:
--
--   mysql -u root -p motofix_db < database/migrations/002_add_services_and_products.sql
--
-- Perubahan:
--   1. services           : daftar layanan bengkel beserta harga (bisa diubah admin)
--   2. product_categories : kategori katalog sparepart
--   3. products           : katalog produk sparepart + stok & ketersediaan
--
-- Harga dan produk di bawah hanyalah data contoh. Script memakai
-- CREATE TABLE IF NOT EXISTS dan INSERT IGNORE sehingga aman dijalankan ulang
-- dan tidak menimpa perubahan harga yang sudah dilakukan admin.
-- ============================================================

USE motofix_db;

-- 1. Daftar harga servis ---------------------------------------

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

INSERT IGNORE INTO services (name, description, price, icon) VALUES
  ('Servis Reguler', 'Pemeriksaan menyeluruh mesin, kelistrikan, rem, dan ban serta penyetelan ulang agar motor kembali nyaman dipakai harian.', 100000, 'regular'),
  ('Servis Ringan', 'Pengecekan cepat kondisi motor, penyetelan rem dan rantai, serta pengecekan tekanan angin tanpa bongkar mesin.', 50000, 'light'),
  ('Servis Lengkap', 'Servis menyeluruh dengan bongkar tuning, pembersihan komponen mesin, dan pengecekan seluruh sistem kendaraan.', 150000, 'complete'),
  ('Servis CVT', 'Pembersihan dan pengecekan komponen CVT seperti roller, v-belt, dan kampas ganda agar tarikan motor kembali halus.', 75000, 'cvt'),
  ('Ganti Oli', 'Penggantian oli mesin dengan pilihan oli sesuai kebutuhan motor beserta pengecekan kebocoran oli.', 15000, 'oil'),
  ('Ganti Kampas Rem', 'Penggantian kampas rem depan atau belakang dan penyetelan rem agar pengereman kembali pakem.', 20000, 'brake'),
  ('Ganti Busi', 'Penggantian busi motor dan pengecekan sistem pengapian agar mesin mudah dinyalakan.', 15000, 'spark_plug'),
  ('Pembersihan Karburator', 'Pembersihan karburator dari kerak dan kotoran serta penyetelan ulang campuran bahan bakar.', 35000, 'carburetor'),
  ('Pengecekan Kondisi Motor', 'Pengecekan menyeluruh kondisi mesin, kelistrikan, rem, dan ban sebagai dasar rekomendasi perawatan.', 20000, 'inspection'),
  ('Servis Injeksi', 'Pembersihan injektor dan throttle body serta pengecekan sensor injeksi untuk motor berbahan bakar injeksi.', 75000, 'injection');

-- 2. Kategori produk -------------------------------------------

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

INSERT IGNORE INTO product_categories (id, name, slug, sort_order) VALUES
  (1, 'Oli Mesin', 'oli-mesin', 1),
  (2, 'Busi Motor', 'busi-motor', 2),
  (3, 'Kampas Rem', 'kampas-rem', 3),
  (4, 'Filter Udara', 'filter-udara', 4),
  (5, 'Aki Motor', 'aki-motor', 5),
  (6, 'Ban Motor', 'ban-motor', 6),
  (7, 'Rantai dan Gear', 'rantai-dan-gear', 7);

-- 3. Produk sparepart ------------------------------------------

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

INSERT IGNORE INTO products
  (category_id, name, brand, description, price, stock, is_available, photo)
VALUES
  (1, 'Shell Advance AX7 1L', 'Shell', 'Oli mesin sintetis 10W-40 untuk motor 4-tak, menjaga mesin tetap bersih dan tarikan responsif.', 65000, 24, 1, '/uploads/products/oli-shell-ax7.png'),
  (1, 'Yamalube Super Matic 0.8L', 'Yamalube', 'Oli khusus motor matic Yamaha dengan perlindungan ekstra untuk pemakaian harian.', 48000, 30, 1, '/uploads/products/oli-yamalube-super-matic.png'),
  (1, 'Federal Oil Matic 0.8L', 'Federal Oil', 'Oli mesin motor matic dengan formula anti-gosok untuk menjaga performa mesin.', 45000, 18, 1, '/uploads/products/oli-federal-matic.png'),
  (1, 'Motul Scooter Expert 1L', 'Motul', 'Oli sintetis premium untuk skuter matic, melindungi mesin pada suhu kerja tinggi.', 95000, 12, 1, '/uploads/products/oli-motul-scooter.png'),
  (2, 'NGK Standard', 'NGK', 'Busi standar untuk motor harian dengan pengapian stabil dan harga ekonomis.', 20000, 40, 1, '/uploads/products/busi-ngk-standard.png'),
  (2, 'NGK Iridium', 'NGK', 'Busi iridium dengan ujung elektroda tahan lama untuk pembakaran lebih sempurna.', 85000, 15, 1, '/uploads/products/busi-ngk-iridium.png'),
  (2, 'Denso Standard', 'Denso', 'Busi standar Denso untuk pengapian yang andal pada berbagai kondisi pemakaian.', 18000, 35, 1, '/uploads/products/busi-denso-standard.png'),
  (3, 'Kampas Rem Depan', 'MotoFix Parts', 'Kampas rem depan dengan material kampas yang pakem dan minim bunyi.', 35000, 22, 1, '/uploads/products/kampas-rem-depan.png'),
  (3, 'Kampas Rem Belakang', 'MotoFix Parts', 'Kampas rem belakang untuk pengereman yang stabil dan awet.', 30000, 20, 1, '/uploads/products/kampas-rem-belakang.png'),
  (3, 'Kampas Rem Cakram', 'MotoFix Parts', 'Kampas rem cakram dengan daya cengkeram tinggi untuk motor matic dan sport.', 45000, 16, 1, '/uploads/products/kampas-rem-cakram.png'),
  (4, 'Filter Udara Honda Beat', 'Honda Genuine Parts', 'Filter udara original untuk Honda Beat, menyaring debu agar aliran udara mesin tetap bersih.', 35000, 14, 1, '/uploads/products/filter-udara-beat.png'),
  (4, 'Filter Udara Vario', 'Honda Genuine Parts', 'Filter udara original untuk Honda Vario dengan kerapatan filter yang sesuai standar.', 45000, 10, 1, '/uploads/products/filter-udara-vario.png'),
  (4, 'Filter Udara Yamaha Mio', 'Yamaha Genuine Parts', 'Filter udara original Yamaha Mio untuk menjaga performa dan konsumsi bahan bakar.', 40000, 11, 1, '/uploads/products/filter-udara-mio.png'),
  (5, 'Aki Kering GS Astra', 'GS Astra', 'Aki kering bebas perawatan dengan daya starter kuat untuk motor harian.', 220000, 8, 1, '/uploads/products/aki-gs-astra.png'),
  (5, 'Aki Yuasa', 'Yuasa', 'Aki motor Yuasa dengan daya tahan tinggi dan performa starter yang stabil.', 200000, 0, 0, '/uploads/products/aki-yuasa.png'),
  (6, 'Ban Tubeless Ring 14', 'MotoFix Parts', 'Ban tubeless ring 14 untuk motor matic, anti bocor mendadak dan nyaman di jalan basah.', 180000, 9, 1, '/uploads/products/ban-tubeless-14.png'),
  (6, 'Ban Tubeless Ring 17', 'MotoFix Parts', 'Ban tubeless ring 17 untuk motor bebek dan sport dengan cengkeraman optimal.', 220000, 7, 1, '/uploads/products/ban-tubeless-17.png'),
  (6, 'Ban Tube Type', 'MotoFix Parts', 'Ban tube type ekonomis untuk pemakaian harian di dalam kota.', 130000, 0, 0, '/uploads/products/ban-tube-type.png'),
  (7, 'Rantai Motor', 'MotoFix Parts', 'Rantai motor dengan material baja kuat, cocok untuk penggantian rantai aus.', 85000, 13, 1, '/uploads/products/rantai-motor.png'),
  (7, 'Gear Set', 'MotoFix Parts', 'Set gir depan dan belakang plus rantai untuk mentransfer tenaga mesin lebih halus.', 150000, 6, 1, '/uploads/products/gear-set.png');
