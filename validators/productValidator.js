const { z } = require('zod');

const requiredCategory = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.coerce
    .number({ message: 'Kategori wajib dipilih' })
    .int('Kategori tidak valid')
    .positive('Kategori tidak valid')
);

const optionalStock = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.coerce
    .number({ message: 'Stok harus berupa angka' })
    .int('Stok harus berupa bilangan bulat')
    .min(0, 'Stok tidak boleh negatif')
    .optional()
);

const optionalPrice = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.coerce
    .number({ message: 'Harga harus berupa angka' })
    .min(0, 'Harga tidak boleh negatif')
    .optional()
);

// Nilai dari multipart/form-data selalu berupa string ("1"/"0"/"true").
const optionalAvailability = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'boolean') return value;
    const text = String(value).trim().toLowerCase();
    if (['1', 'true', 'yes', 'ya'].includes(text)) return true;
    if (['0', 'false', 'no', 'tidak'].includes(text)) return false;
    return value;
  },
  z.boolean({ message: 'is_available harus bernilai true atau false' }).optional()
);

// Flag multipart untuk menghapus foto lama tanpa mengunggah foto baru.
const optionalRemoveImage = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'boolean') return value;
    const text = String(value).trim().toLowerCase();
    if (['1', 'true', 'yes', 'ya'].includes(text)) return true;
    if (['0', 'false', 'no', 'tidak'].includes(text)) return false;
    return value;
  },
  z.boolean({ message: 'remove_image harus bernilai true atau false' }).optional()
);

const createProductSchema = z.object({
  category_id: requiredCategory,
  name: z
    .string({ message: 'Nama produk wajib diisi' })
    .trim()
    .min(2, 'Nama produk minimal 2 karakter')
    .max(120, 'Nama produk maksimal 120 karakter'),
  brand: z
    .string({ message: 'Merek wajib diisi' })
    .trim()
    .min(1, 'Merek wajib diisi')
    .max(80, 'Merek maksimal 80 karakter'),
  description: z
    .string()
    .trim()
    .max(500, 'Deskripsi maksimal 500 karakter')
    .optional(),
  price: z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.coerce
      .number({ message: 'Harga wajib diisi' })
      .min(0, 'Harga tidak boleh negatif')
  ),
  stock: optionalStock,
  is_available: optionalAvailability,
});

const updateProductSchema = z
  .object({
    category_id: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      z.coerce
        .number()
        .int('Kategori tidak valid')
        .positive('Kategori tidak valid')
        .optional()
    ),
    name: z
      .string()
      .trim()
      .min(2, 'Nama produk minimal 2 karakter')
      .max(120, 'Nama produk maksimal 120 karakter')
      .optional(),
    brand: z
      .string()
      .trim()
      .min(1, 'Merek wajib diisi')
      .max(80, 'Merek maksimal 80 karakter')
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, 'Deskripsi maksimal 500 karakter')
      .optional(),
    price: optionalPrice,
    stock: optionalStock,
    is_available: optionalAvailability,
    remove_image: optionalRemoveImage,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diisi',
  });

module.exports = {
  createProductSchema,
  updateProductSchema,
};
