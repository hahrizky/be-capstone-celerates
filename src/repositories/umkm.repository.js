const {
  query,
  sanitizeSortColumn,
  sanitizeSortOrder,
} = require('./base.repository');

const ALLOWED_SORT_COLUMNS = ['created_at', 'nama_usaha', 'status'];

const UMKM_SELECT_FIELDS = `
  u.id,
  u.user_id,
  u.category_id,
  c.nama AS kategori,
  u.nama_usaha,
  u.nama_pemilik,
  u.deskripsi,
  u.nomor_wa,
  u.dusun,
  u.alamat_lengkap,
  u.latitude,
  u.longitude,
  u.foto_url,
  u.status,
  u.created_at,
  u.updated_at
`;

const escapeLikePattern = (value) => value.replace(/[\\%_]/g, '\\$&');

const mapUmkmRow = (row) => {
  if (!row) return null;
  return {
    ...row,
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
  };
};

const findCatalogWithFilters = async ({
  search,
  category_id,
  dusun,
  status,
  page = 1,
  limit = 10,
  sortBy = 'created_at',
  sortOrder = 'desc',
}) => {
  const conditions = [];
  const params = [];

  if (status) {
    params.push(status);
    conditions.push(`u.status = $${params.length}`);
  }

  if (search) {
    params.push(`%${escapeLikePattern(search)}%`);
    const searchIdx = params.length;
    conditions.push(
      `(u.nama_usaha ILIKE $${searchIdx} ESCAPE '\\' OR u.nama_pemilik ILIKE $${searchIdx} ESCAPE '\\')`
    );
  }

  if (category_id) {
    params.push(category_id);
    conditions.push(`u.category_id = $${params.length}`);
  }

  if (dusun) {
    params.push(dusun);
    conditions.push(`u.dusun = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeSortColumn = sanitizeSortColumn(sortBy, ALLOWED_SORT_COLUMNS, 'created_at');
  const safeSortOrder = sanitizeSortOrder(sortOrder, 'DESC');
  const offset = (page - 1) * limit;

  const countSql = `
    SELECT COUNT(*)::int AS total
    FROM umkm u
    ${whereClause}
  `;

  const listParams = [...params, limit, offset];
  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;

  const listSql = `
    SELECT ${UMKM_SELECT_FIELDS}
    FROM umkm u
    INNER JOIN categories c ON c.id = u.category_id
    ${whereClause}
    ORDER BY u.${safeSortColumn} ${safeSortOrder}
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const [countResult, listResult] = await Promise.all([
    query(countSql, params),
    query(listSql, listParams),
  ]);

  const total = countResult.rows[0]?.total ?? 0;

  return {
    items: listResult.rows.map(mapUmkmRow),
    total,
  };
};

const findActiveCatalog = async (filters) => {
  return findCatalogWithFilters({
    ...filters,
    status: 'Aktif',
  });
};

const findAdminCatalog = async (filters) => {
  return findCatalogWithFilters(filters);
};

const findActiveById = async (id) => {
  const sql = `
    SELECT ${UMKM_SELECT_FIELDS}
    FROM umkm u
    INNER JOIN categories c ON c.id = u.category_id
    WHERE u.id = $1 AND u.status = 'Aktif'
    LIMIT 1
  `;

  const { rows } = await query(sql, [id]);
  return mapUmkmRow(rows[0] || null);
};

const findById = async (id) => {
  const sql = `
    SELECT ${UMKM_SELECT_FIELDS}
    FROM umkm u
    INNER JOIN categories c ON c.id = u.category_id
    WHERE u.id = $1
    LIMIT 1
  `;

  const { rows } = await query(sql, [id]);
  return mapUmkmRow(rows[0] || null);
};

const findByUserId = async (userId) => {
  const sql = `
    SELECT ${UMKM_SELECT_FIELDS}
    FROM umkm u
    INNER JOIN categories c ON c.id = u.category_id
    WHERE u.user_id = $1
    ORDER BY u.created_at DESC
    LIMIT 1
  `;

  const { rows } = await query(sql, [userId]);
  return mapUmkmRow(rows[0] || null);
};

const createUmkm = async ({
  user_id = null,
  category_id,
  nama_usaha,
  nama_pemilik,
  deskripsi,
  nomor_wa,
  dusun,
  alamat_lengkap,
  latitude,
  longitude,
  foto_url = null,
  status = 'Verifikasi',
}) => {
  const sql = `
    WITH inserted AS (
      INSERT INTO umkm (
        user_id,
        category_id,
        nama_usaha,
        nama_pemilik,
        deskripsi,
        nomor_wa,
        dusun,
        alamat_lengkap,
        latitude,
        longitude,
        foto_url,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    )
    SELECT ${UMKM_SELECT_FIELDS}
    FROM inserted u
    LEFT JOIN categories c ON c.id = u.category_id
  `;

  const { rows } = await query(sql, [
    user_id,
    category_id,
    nama_usaha,
    nama_pemilik,
    deskripsi,
    nomor_wa,
    dusun,
    alamat_lengkap,
    latitude,
    longitude,
    foto_url,
    status,
  ]);

  return mapUmkmRow(rows[0]);
};

const updateUmkm = async (
  id,
  {
    category_id,
    nama_usaha,
    nama_pemilik,
    deskripsi,
    nomor_wa,
    dusun,
    alamat_lengkap,
    latitude,
    longitude,
    foto_url,
  }
) => {
  const sql = `
    WITH updated AS (
      UPDATE umkm
      SET
        category_id = $2,
        nama_usaha = $3,
        nama_pemilik = $4,
        deskripsi = $5,
        nomor_wa = $6,
        dusun = $7,
        alamat_lengkap = $8,
        latitude = $9,
        longitude = $10,
        foto_url = $11
      WHERE id = $1
      RETURNING *
    )
    SELECT ${UMKM_SELECT_FIELDS}
    FROM updated u
    LEFT JOIN categories c ON c.id = u.category_id
  `;

  const { rows } = await query(sql, [
    id,
    category_id,
    nama_usaha,
    nama_pemilik,
    deskripsi,
    nomor_wa,
    dusun,
    alamat_lengkap,
    latitude,
    longitude,
    foto_url,
  ]);

  return mapUmkmRow(rows[0] || null);
};

const updateStatus = async (id, status = 'Aktif') => {
  const sql = `
    WITH updated AS (
      UPDATE umkm
      SET status = $2
      WHERE id = $1
      RETURNING *
    )
    SELECT ${UMKM_SELECT_FIELDS}
    FROM updated u
    LEFT JOIN categories c ON c.id = u.category_id
  `;

  const { rows } = await query(sql, [id, status]);
  return mapUmkmRow(rows[0] || null);
};

const deleteById = async (id) => {
  const sql = `
    DELETE FROM umkm
    WHERE id = $1
    RETURNING id, foto_url, status
  `;
  const { rows } = await query(sql, [id]);
  return rows[0] || null;
};

module.exports = {
  findActiveCatalog,
  findAdminCatalog,
  findActiveById,
  findById,
  findByUserId,
  createUmkm,
  updateUmkm,
  updateStatus,
  deleteById,
  mapUmkmRow,
};
