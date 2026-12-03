const { z } = require('zod');

const SERVICE_STATUSES = ['menunggu', 'dikerjakan', 'selesai'];

const requiredInt = (label) =>
  z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.coerce
      .number({ message: `${label} wajib diisi` })
      .int(`${label} harus berupa bilangan bulat`)
      .positive(`${label} tidak valid`)
  );

const optionalCost = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.coerce
    .number({ message: 'Biaya harus berupa angka' })
    .min(0, 'Biaya tidak boleh negatif')
    .optional()
);

const serviceDateSchema = z
  .string({ message: 'Tanggal servis wajib diisi' })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal servis harus berformat YYYY-MM-DD')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), {
    message: 'Tanggal servis tidak valid',
  });

const createServiceOrderSchema = z.object({
  vehicle_id: requiredInt('vehicle_id'),
  mechanic_id: requiredInt('mechanic_id'),
  complaint: z
    .string({ message: 'Keluhan wajib diisi' })
    .trim()
    .min(5, 'Keluhan minimal 5 karakter')
    .max(1000, 'Keluhan maksimal 1000 karakter'),
  service_date: serviceDateSchema,
  status: z.enum(SERVICE_STATUSES, {
    message: `Status harus salah satu dari: ${SERVICE_STATUSES.join(', ')}`,
  }).optional(),
  cost: optionalCost,
});

// Booking mandiri (role user): pelanggan boleh memilih mekanik yang sudah
// terdaftar atau membiarkannya kosong agar ditentukan bengkel. Status awal
// selalu `menunggu`, dan biaya belum ditetapkan.
const createBookingSchema = z.object({
  vehicle_id: requiredInt('vehicle_id'),
  mechanic_id: z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.coerce.number().int().positive('mechanic_id tidak valid').optional()
  ),
  complaint: z
    .string({ message: 'Keluhan wajib diisi' })
    .trim()
    .min(5, 'Keluhan minimal 5 karakter')
    .max(1000, 'Keluhan maksimal 1000 karakter'),
  service_date: serviceDateSchema,
});

const updateServiceOrderSchema = z
  .object({
    vehicle_id: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      z.coerce.number().int().positive('vehicle_id tidak valid').optional()
    ),
    mechanic_id: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      z.coerce.number().int().positive('mechanic_id tidak valid').optional()
    ),
    complaint: z.string().trim().min(5, 'Keluhan minimal 5 karakter').max(1000).optional(),
    service_date: serviceDateSchema.optional(),
    status: z
      .enum(SERVICE_STATUSES, {
        message: `Status harus salah satu dari: ${SERVICE_STATUSES.join(', ')}`,
      })
      .optional(),
    cost: optionalCost,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diisi',
  });

// Saat pesanan ditandai selesai, biaya servis wajib diisi agar pesanan yang
// sudah selesai selalu punya harga.
const updateStatusSchema = z
  .object({
    status: z.enum(SERVICE_STATUSES, {
      message: `Status harus salah satu dari: ${SERVICE_STATUSES.join(', ')}`,
    }),
    cost: optionalCost,
  })
  .refine((data) => data.status !== 'selesai' || (data.cost ?? 0) > 0, {
    message: 'Biaya servis wajib diisi saat pesanan selesai',
    path: ['cost'],
  });

module.exports = {
  SERVICE_STATUSES,
  createServiceOrderSchema,
  createBookingSchema,
  updateServiceOrderSchema,
  updateStatusSchema,
};
