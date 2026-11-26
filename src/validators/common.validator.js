const { z } = require('zod');

const USER_ROLES = ['user', 'admin'];
const DUSUN_LIST = ['Pohwates', 'Kenting', 'Clingur', 'Wirosobo'];
const UMKM_STATUS_LIST = ['Verifikasi', 'Aktif'];

const uuidSchema = z.string().uuid('Format ID harus berupa UUID yang valid');

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().max(120).optional(),
});

const umkmCreateSchema = z.object({
  user_id: uuidSchema.nullable().optional(),
  category_id: uuidSchema,
  nama_usaha: z.string().min(2, 'Nama usaha minimal 2 karakter').max(150),
  nama_pemilik: z.string().min(2, 'Nama pemilik minimal 2 karakter').max(120),
  deskripsi: z.string().min(10, 'Deskripsi minimal 10 karakter').max(5000),
  nomor_wa: z
    .string()
    .regex(/^(\+62|62|0)8[1-9][0-9]{6,11}$/, 'Nomor WhatsApp Indonesia tidak valid'),
  dusun: z.enum(DUSUN_LIST, {
    message: `Dusun harus salah satu dari: ${DUSUN_LIST.join(', ')}`,
  }),
  alamat_lengkap: z.string().min(5, 'Alamat lengkap minimal 5 karakter').max(1000),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

const contactMessageCreateSchema = z.object({
  nama: z.string().min(2, 'Nama minimal 2 karakter').max(120),
  email: z.string().email('Format email tidak valid').max(255),
  pesan: z.string().min(5, 'Pesan minimal 5 karakter').max(3000),
});

module.exports = {
  USER_ROLES,
  DUSUN_LIST,
  UMKM_STATUS_LIST,
  uuidSchema,
  paginationQuerySchema,
  umkmCreateSchema,
  contactMessageCreateSchema,
};
