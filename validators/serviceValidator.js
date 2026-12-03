const { z } = require('zod');

// Harga layanan dapat diubah admin. Nama, deskripsi, ikon, dan status aktif
// ikut dapat diperbarui agar admin bisa menyesuaikan daftar harga.
const updateServiceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama layanan minimal 2 karakter')
      .max(100, 'Nama layanan maksimal 100 karakter')
      .optional(),
    description: z
      .string()
      .trim()
      .max(255, 'Deskripsi maksimal 255 karakter')
      .optional(),
    price: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      z.coerce
        .number({ message: 'Harga harus berupa angka' })
        .min(0, 'Harga tidak boleh negatif')
        .optional()
    ),
    icon: z
      .string()
      .trim()
      .max(40, 'Ikon maksimal 40 karakter')
      .optional(),
    is_active: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      z.coerce
        .number()
        .int()
        .min(0, 'is_active hanya 0 atau 1')
        .max(1, 'is_active hanya 0 atau 1')
        .optional()
    ),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diisi',
  });

module.exports = { updateServiceSchema };
