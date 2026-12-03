const { z } = require('zod');

/**
 * Validasi parameter :id pada URL.
 * Middleware validate() akan mengganti req.params.id menjadi number.
 */
const idParamSchema = z.object({
  id: z.coerce
    .number({ message: 'ID tidak valid' })
    .int('ID tidak valid')
    .positive('ID tidak valid'),
});

module.exports = { idParamSchema };
