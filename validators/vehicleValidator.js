
const { z } = require('zod');

// Field multipart/form-data berupa string,
// sehingga angka perlu dikonversi.

const requiredInt = (label) =>
  z.preprocess(
    (value) =>
      value === '' || value === null
        ? undefined
        : value,
    z.coerce
      .number({ message: `${label} wajib diisi` })
      .int(`${label} harus berupa bilangan bulat`)
      .positive(`${label} tidak valid`)
  );

// CREATE VEHICLE
const createVehicleSchema = z.object({
  customer_id: requiredInt('customer_id'),

  plate_number: z
    .string({ message: 'Nomor polisi wajib diisi' })
    .trim()
    .toUpperCase()
    .min(3, 'Nomor polisi minimal 3 karakter')
    .max(15, 'Nomor polisi maksimal 15 karakter')
    .regex(
      /^[A-Z0-9\s-]+$/,
      'Nomor polisi hanya boleh berisi huruf, angka, spasi, atau tanda hubung'
    ),

  brand: z
    .string({ message: 'Merek kendaraan wajib diisi' })
    .trim()
    .min(1, 'Merek kendaraan wajib diisi')
    .max(50, 'Merek maksimal 50 karakter'),

  model: z
    .string({ message: 'Model kendaraan wajib diisi' })
    .trim()
    .min(1, 'Model kendaraan wajib diisi')
    .max(50, 'Model maksimal 50 karakter'),

  year: z.preprocess(
    (value) =>
      value === '' || value === null
        ? undefined
        : value,
    z.coerce
      .number({ message: 'Tahun kendaraan wajib diisi' })
      .int('Tahun harus berupa bilangan bulat')
      .min(1900, 'Tahun minimal 1900')
      .max(
        new Date().getFullYear() + 1,
        'Tahun kendaraan tidak valid'
      )
  ),
});

// UPDATE VEHICLE
const updateVehicleSchema = createVehicleSchema
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: 'Minimal satu field harus diisi',
    }
  );

module.exports = {
  createVehicleSchema,
  updateVehicleSchema,
};
