const { z } = require('zod');

const updateProfileSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(120, 'Nama maksimal 120 karakter')
    .optional(),
  no_telepon: z
    .union([
      z.string().trim().regex(/^[+]?[0-9\s-]{8,20}$/, 'Nomor telepon tidak valid (8-20 digit)'),
      z.literal(''),
      z.null(),
    ])
    .optional()
    .transform((val) => (val === '' ? null : val)),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Format email tidak valid')
    .max(255, 'Email maksimal 255 karakter')
    .optional(),
});

module.exports = {
  updateProfileSchema,
};
