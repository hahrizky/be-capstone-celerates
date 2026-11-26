const { z } = require('zod');
const {
  DUSUN_LIST,
  UMKM_STATUS_LIST,
  uuidSchema,
} = require('./common.validator');

const adminUmkmListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z
    .enum(UMKM_STATUS_LIST, {
      message: `Status harus salah satu dari: ${UMKM_STATUS_LIST.join(', ')}`,
    })
    .optional(),
  category_id: uuidSchema.optional(),
  dusun: z
    .enum(DUSUN_LIST, {
      message: `Dusun harus salah satu dari: ${DUSUN_LIST.join(', ')}`,
    })
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sortBy: z.enum(['created_at', 'nama_usaha', 'status']).default('created_at'),
  sortOrder: z.enum(['asc', 'desc', 'ASC', 'DESC']).default('desc'),
});

const adminMessageListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  is_archived: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const archiveMessageBodySchema = z
  .object({
    is_archived: z.boolean().optional().default(true),
  })
  .optional()
  .default({ is_archived: true });

module.exports = {
  adminUmkmListQuerySchema,
  adminMessageListQuerySchema,
  archiveMessageBodySchema,
};
