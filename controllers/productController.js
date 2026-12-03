const { pool } = require('../config/db');
const { createError } = require('../middlewares/errorMiddleware');
const {
  uploadProductImage,
  deleteProductImage,
} = require('../config/cloudinary');

const PRODUCT_SELECT = `
  SELECT
    p.id,
    p.category_id,
    c.name AS category,
    c.slug AS category_slug,
    p.name,
    p.brand,
    p.description,
    p.price,
    p.stock,
    p.is_available,
    p.photo,
    p.image_url,
    p.image_public_id,
    p.created_at,
    p.updated_at
  FROM products p
  JOIN product_categories c ON c.id = p.category_id
`;

function normalize(product) {
  // image_url adalah sumber utama. `photo` dipertahankan sebagai alias agar
  // aplikasi versi lama yang masih membaca field photo tetap bekerja.
  const imageUrl = product.image_url || product.photo || null;

  return {
    ...product,
    image_url: imageUrl,
    photo: imageUrl,
    image_public_id: product.image_public_id || null,
    is_available: Boolean(product.is_available) && product.stock > 0,
  };
}

function parseOptionalId(value, label) {
  if (value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw createError(400, `${label} tidak valid`);
  }
  return parsed;
}

async function ensureCategoryExists(categoryId) {
  const [rows] = await pool.execute(
    'SELECT id FROM product_categories WHERE id = ? LIMIT 1',
    [categoryId]
  );
  if (rows.length === 0) {
    throw createError(404, 'Kategori produk tidak ditemukan');
  }
}

async function findProductById(id) {
  const [rows] = await pool.execute(
    `${PRODUCT_SELECT} WHERE p.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] ? normalize(rows[0]) : null;
}

/**
 * Hapus gambar Cloudinary tanpa menggagalkan request utama. Dipakai untuk
 * rollback gambar baru atau membersihkan gambar lama setelah database sukses.
 */
async function safeDeleteCloudinaryImage(publicId, context) {
  if (!publicId) return;

  try {
    await deleteProductImage(publicId);
  } catch (error) {
    console.error(
      `[CLOUDINARY CLEANUP ERROR] ${context}:`,
      error.message
    );
  }
}

/**
 * GET /api/products?q=oli&category=oli-mesin&category_id=1&available=1
 * Katalog dapat dilihat semua role yang sudah login.
 */
async function getProducts(req, res) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const categorySlug =
    typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const categoryId = parseOptionalId(req.query.category_id, 'category_id');
  const available =
    typeof req.query.available === 'string' ? req.query.available.trim() : '';

  if (available && !['0', '1'].includes(available)) {
    throw createError(400, 'Filter available harus 0 atau 1');
  }

  let sql = `${PRODUCT_SELECT} WHERE 1 = 1`;
  const params = [];

  if (categoryId) {
    sql += ' AND p.category_id = ?';
    params.push(categoryId);
  }

  if (categorySlug) {
    sql += ' AND c.slug = ?';
    params.push(categorySlug);
  }

  if (q) {
    sql += ' AND (p.name LIKE ? OR p.brand LIKE ? OR p.description LIKE ? OR c.name LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }

  if (available === '1') {
    sql += ' AND p.is_available = 1 AND p.stock > 0';
  } else if (available === '0') {
    sql += ' AND (p.is_available = 0 OR p.stock <= 0)';
  }

  sql += ' ORDER BY c.sort_order ASC, p.name ASC';

  const [rows] = await pool.execute(sql, params);

  res.status(200).json({
    success: true,
    message: 'Daftar produk berhasil diambil',
    data: rows.map(normalize),
  });
}

/**
 * GET /api/products/categories
 */
async function getProductCategories(req, res) {
  const [rows] = await pool.execute(
    `SELECT
       c.id,
       c.name,
       c.slug,
       c.sort_order,
       COUNT(p.id) AS product_count
     FROM product_categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id, c.name, c.slug, c.sort_order
     ORDER BY c.sort_order ASC, c.name ASC`
  );

  res.status(200).json({
    success: true,
    message: 'Daftar kategori produk berhasil diambil',
    data: rows,
  });
}

/**
 * GET /api/products/:id
 */
async function getProductById(req, res) {
  const product = await findProductById(req.params.id);

  if (!product) {
    throw createError(404, 'Produk tidak ditemukan');
  }

  res.status(200).json({
    success: true,
    message: 'Detail produk berhasil diambil',
    data: product,
  });
}

/**
 * POST /api/products (admin, multipart/form-data)
 *
 * Alur: validasi kategori -> upload foto ke Cloudinary -> simpan URL dan
 * public_id ke MySQL. Jika penyimpanan database gagal, foto baru dihapus
 * kembali dari Cloudinary.
 */
async function createProduct(req, res) {
  const { category_id: categoryId, name, brand, description } = req.body;

  await ensureCategoryExists(categoryId);

  const price = req.body.price ?? 0;
  const stock = req.body.stock ?? 0;
  const isAvailable = req.body.is_available ?? true;

  let image = { url: null, publicId: null };

  if (req.file) {
    image = await uploadProductImage(req.file.buffer);
  }

  let insertId;

  try {
    const [result] = await pool.execute(
      `INSERT INTO products
         (category_id, name, brand, description, price, stock, is_available,
          photo, image_url, image_public_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        categoryId,
        name,
        brand,
        description ?? '',
        price,
        stock,
        isAvailable ? 1 : 0,
        null,
        image.url,
        image.publicId,
      ]
    );

    insertId = result.insertId;
  } catch (error) {
    await safeDeleteCloudinaryImage(image.publicId, 'create-rollback');
    throw error;
  }

  const product = await findProductById(insertId);

  res.status(201).json({
    success: true,
    message: 'Produk berhasil ditambahkan',
    data: product,
  });
}

/**
 * PUT /api/products/:id (admin, multipart/form-data)
 *
 * Jika ada foto baru, foto diunggah lebih dulu, database diperbarui, lalu
 * foto lama dihapus dari Cloudinary. Foto baru dibersihkan kembali apabila
 * update database gagal.
 */
async function updateProduct(req, res) {
  const { id } = req.params;

  const [existingRows] = await pool.execute(
    `SELECT id, category_id, name, brand, description, price, stock,
            is_available, photo, image_url, image_public_id
     FROM products WHERE id = ? LIMIT 1`,
    [id]
  );

  if (existingRows.length === 0) {
    throw createError(404, 'Produk tidak ditemukan');
  }

  const existing = existingRows[0];

  const categoryId = req.body.category_id ?? existing.category_id;
  if (req.body.category_id !== undefined) {
    await ensureCategoryExists(categoryId);
  }

  const name = req.body.name ?? existing.name;
  const brand = req.body.brand ?? existing.brand;
  const description = req.body.description ?? existing.description;
  const price = req.body.price ?? existing.price;
  const stock = req.body.stock ?? existing.stock;
  const isAvailable = req.body.is_available ?? Boolean(existing.is_available);
  const removeImage = req.body.remove_image === true;

  let uploadedImage = null;
  if (req.file) {
    uploadedImage = await uploadProductImage(req.file.buffer);
  }

  let imageUrl = existing.image_url || existing.photo || null;
  let imagePublicId = existing.image_public_id || null;
  let photo = existing.photo || null;

  if (uploadedImage) {
    imageUrl = uploadedImage.url;
    imagePublicId = uploadedImage.publicId;
    photo = null;
  } else if (removeImage) {
    imageUrl = null;
    imagePublicId = null;
    photo = null;
  }

  try {
    await pool.execute(
      `UPDATE products
       SET category_id = ?, name = ?, brand = ?, description = ?, price = ?,
           stock = ?, is_available = ?, photo = ?, image_url = ?,
           image_public_id = ?
       WHERE id = ?`,
      [
        categoryId,
        name,
        brand,
        description,
        price,
        stock,
        isAvailable ? 1 : 0,
        photo,
        imageUrl,
        imagePublicId,
        id,
      ]
    );
  } catch (error) {
    // Hanya gambar baru yang boleh dibatalkan. Gambar lama tidak disentuh
    // karena database belum berubah.
    await safeDeleteCloudinaryImage(
      uploadedImage?.publicId,
      'update-rollback'
    );
    throw error;
  }

  // Database sudah menyimpan gambar baru; baru setelah itu gambar lama
  // dihapus agar foto lama tetap ada bila update database gagal.
  if (
    existing.image_public_id &&
    (uploadedImage || removeImage)
  ) {
    await safeDeleteCloudinaryImage(
      existing.image_public_id,
      'update-replace-old'
    );
  }

  const product = await findProductById(id);

  res.status(200).json({
    success: true,
    message: 'Produk berhasil diperbarui',
    data: product,
  });
}

/**
 * DELETE /api/products/:id (admin)
 *
 * Data produk dihapus dari MySQL terlebih dahulu. Setelah itu gambar
 * Cloudinary dibersihkan, sehingga gambar tidak hilang jika penghapusan
 * database gagal.
 */
async function deleteProduct(req, res) {
  const { id } = req.params;

  const [rows] = await pool.execute(
    'SELECT id, image_public_id FROM products WHERE id = ? LIMIT 1',
    [id]
  );

  if (rows.length === 0) {
    throw createError(404, 'Produk tidak ditemukan');
  }

  await pool.execute('DELETE FROM products WHERE id = ?', [id]);

  await safeDeleteCloudinaryImage(
    rows[0].image_public_id,
    'delete-product-image'
  );

  res.status(200).json({
    success: true,
    message: 'Produk berhasil dihapus',
    data: { id },
  });
}

module.exports = {
  getProducts,
  getProductCategories,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
