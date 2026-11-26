const { z } = require('zod');

const registerSchema = z.object({
  nama: z
    .string({ required_error: 'Nama wajib diisi' })
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(120, 'Nama maksimal 120 karakter'),
  no_telepon: z
    .union([
      z.string().trim().regex(/^[+]?[0-9\s-]{8,20}$/, 'Nomor telepon tidak valid (8-20 digit)'),
      z.literal(''),
      z.null(),
    ])
    .optional()
    .transform((val) => (val ? val : null)),
  email: z
    .string({ required_error: 'Email wajib diisi' })
    .trim()
    .toLowerCase()
    .email('Format email tidak valid')
    .max(255, 'Email maksimal 255 karakter'),
  password: z
    .string({ required_error: 'Password wajib diisi' })
    .min(8, 'Password minimal 8 karakter')
    .max(100, 'Password maksimal 100 karakter'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email wajib diisi' })
    .trim()
    .toLowerCase()
    .email('Format email tidak valid'),
  password: z
    .string({ required_error: 'Password wajib diisi' })
    .min(1, 'Password wajib diisi'),
});

module.exports = {
  registerSchema,
  loginSchema,
};
