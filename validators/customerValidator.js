const { z } = require('zod');

const phoneSchema = z
  .string({ message: 'Nomor telepon wajib diisi' })
  .trim()
  .min(6, 'Nomor telepon minimal 6 karakter')
  .max(20, 'Nomor telepon maksimal 20 karakter')
  .regex(/^[0-9+\-\s()]+$/, 'Nomor telepon hanya boleh berisi angka, +, -, spasi, atau tanda kurung');

const createCustomerSchema = z.object({
  name: z
    .string({ message: 'Nama pelanggan wajib diisi' })
    .trim()
    .min(2, 'Nama pelanggan minimal 2 karakter')
    .max(100, 'Nama pelanggan maksimal 100 karakter'),
  phone: phoneSchema,
  address: z
    .string()
    .trim()
    .max(255, 'Alamat maksimal 255 karakter')
    .optional()
    .nullable(),
});

const updateCustomerSchema = createCustomerSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Minimal satu field harus diisi' }
);

module.exports = { createCustomerSchema, updateCustomerSchema };
