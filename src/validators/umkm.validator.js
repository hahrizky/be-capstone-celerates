const { z } = require('zod');
const { DUSUN_LIST, uuidSchema } = require('./common.validator');

const umkmListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category_id: uuidSchema.optional(),
  dusun: z
    .enum(DUSUN_LIST, {
      message: `Dusun harus salah satu dari: ${DUSUN_LIST.join(', ')}`,
    })
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sortBy: z.enum(['created_at', 'nama_usaha']).default('created_at'),
  sortOrder: z.enum(['asc', 'desc', 'ASC', 'DESC']).default('desc'),
});

const umkmIdParamSchema = z.object({
  id: uuidSchema,
});

const createUmkmBodySchema = z.object({
  user_id: z
    .union([uuidSchema, z.literal('')])
    .optional()
    .transform((val) => (val ? val : undefined)),
  category_id: uuidSchema,
  nama_usaha: z
    .string({ required_error: 'Nama usaha wajib diisi' })
    .trim()
    .min(2, 'Nama usaha minimal 2 karakter')
    .max(150, 'Nama usaha maksimal 150 karakter'),
  nama_pemilik: z
    .string()
    .trim()
    .min(2, 'Nama pemilik minimal 2 karakter')
    .max(120, 'Nama pemilik maksimal 120 karakter')
    .optional(),
  deskripsi: z
    .string({ required_error: 'Deskripsi usaha wajib diisi' })
    .trim()
    .min(5, 'Deskripsi minimal 5 karakter')
    .max(5000, 'Deskripsi maksimal 5000 karakter'),
  nomor_wa: z
    .string({ required_error: 'Nomor WhatsApp wajib diisi' })
    .trim()
    .regex(/^[+]?[0-9\s-]{8,20}$/, 'Nomor WhatsApp tidak valid (8-20 digit)'),
  dusun: z.enum(DUSUN_LIST, {
    message: `Dusun harus salah satu dari: ${DUSUN_LIST.join(', ')}`,
  }),
  alamat_lengkap: z
    .string({ required_error: 'Alamat lengkap wajib diisi' })
    .trim()
    .min(5, 'Alamat lengkap minimal 5 karakter')
    .max(1000, 'Alamat lengkap maksimal 1000 karakter'),
  latitude: z.coerce
    .number({ invalid_type_error: 'Latitude harus berupa angka' })
    .min(-90, 'Latitude minimal -90')
    .max(90, 'Latitude maksimal 90'),
  longitude: z.coerce
    .number({ invalid_type_error: 'Longitude harus berupa angka' })
    .min(-180, 'Longitude minimal -180')
    .max(180, 'Longitude maksimal 180'),
});

const booleanLikeSchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .optional()
  .transform((val) => val === true || val === 'true' || val === '1');

const updateUmkmBodySchema = z.object({
  category_id: uuidSchema.optional(),
  nama_usaha: z
    .string()
    .trim()
    .min(2, 'Nama usaha minimal 2 karakter')
    .max(150, 'Nama usaha maksimal 150 karakter')
    .optional(),
  nama_pemilik: z
    .string()
    .trim()
    .min(2, 'Nama pemilik minimal 2 karakter')
    .max(120, 'Nama pemilik maksimal 120 karakter')
    .optional(),
  deskripsi: z
    .string()
    .trim()
    .min(5, 'Deskripsi minimal 5 karakter')
    .max(5000, 'Deskripsi maksimal 5000 karakter')
    .optional(),
  nomor_wa: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{8,20}$/, 'Nomor WhatsApp tidak valid (8-20 digit)')
    .optional(),
  dusun: z
    .enum(DUSUN_LIST, {
      message: `Dusun harus salah satu dari: ${DUSUN_LIST.join(', ')}`,
    })
    .optional(),
  alamat_lengkap: z
    .string()
    .trim()
    .min(5, 'Alamat lengkap minimal 5 karakter')
    .max(1000, 'Alamat lengkap maksimal 1000 karakter')
    .optional(),
  latitude: z.coerce
    .number({ invalid_type_error: 'Latitude harus berupa angka' })
    .min(-90, 'Latitude minimal -90')
    .max(90, 'Latitude maksimal 90')
    .optional(),
  longitude: z.coerce
    .number({ invalid_type_error: 'Longitude harus berupa angka' })
    .min(-180, 'Longitude minimal -180')
    .max(180, 'Longitude maksimal 180')
    .optional(),
  remove_foto: booleanLikeSchema,
  hapus_foto: booleanLikeSchema,
});

module.exports = {
  umkmListQuerySchema,
  umkmIdParamSchema,
  createUmkmBodySchema,
  updateUmkmBodySchema,
};
