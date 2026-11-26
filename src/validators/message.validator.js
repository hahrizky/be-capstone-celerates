const { z } = require('zod');

const createMessageSchema = z.object({
  nama: z
    .string({ required_error: 'Nama wajib diisi' })
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(120, 'Nama maksimal 120 karakter'),
  email: z
    .string({ required_error: 'Email wajib diisi' })
    .trim()
    .toLowerCase()
    .email('Format email tidak valid')
    .max(255, 'Email maksimal 255 karakter'),
  pesan: z
    .string({ required_error: 'Pesan wajib diisi' })
    .trim()
    .min(5, 'Pesan minimal 5 karakter')
    .max(3000, 'Pesan maksimal 3000 karakter'),
});

module.exports = {
  createMessageSchema,
};
