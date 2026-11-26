const { z } = require('zod');
const { uuidSchema } = require('./common.validator');

const categoryListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const categoryIdParamSchema = z.object({
  id: uuidSchema,
});

const categoryBodySchema = z.object({
  nama: z
    .string({ required_error: 'Nama kategori wajib diisi' })
    .trim()
    .min(2, 'Nama kategori minimal 2 karakter')
    .max(100, 'Nama kategori maksimal 100 karakter'),
});

module.exports = {
  categoryListQuerySchema,
  categoryIdParamSchema,
  categoryBodySchema,
};
