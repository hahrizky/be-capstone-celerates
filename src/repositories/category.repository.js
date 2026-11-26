const { query } = require('./base.repository');

const escapeLikePattern = (value) => value.replace(/[\\%_]/g, '\\$&');

const findAllCategories = async ({ search, page = 1, limit = 10 }) => {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${escapeLikePattern(search)}%`);
    conditions.push(`c.nama ILIKE $${params.length} ESCAPE '\\'`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countSql = `
    SELECT COUNT(*)::int AS total
    FROM categories c
    ${whereClause}
  `;

  const listParams = [...params, limit, offset];
  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;

  const listSql = `
    SELECT
      c.id,
      c.nama,
      c.created_at,
      COUNT(u.id)::int AS jumlah_umkm
    FROM categories c
    LEFT JOIN umkm u ON u.category_id = c.id
    ${whereClause}
    GROUP BY c.id, c.nama, c.created_at
    ORDER BY c.nama ASC
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const [countResult, listResult] = await Promise.all([
    query(countSql, params),
    query(listSql, listParams),
  ]);

  return {
    items: listResult.rows,
    total: countResult.rows[0]?.total ?? 0,
  };
};

const findById = async (id) => {
  const sql = `
    SELECT
      c.id,
      c.nama,
      c.created_at,
      COUNT(u.id)::int AS jumlah_umkm
    FROM categories c
    LEFT JOIN umkm u ON u.category_id = c.id
    WHERE c.id = $1
    GROUP BY c.id, c.nama, c.created_at
    LIMIT 1
  `;
  const { rows } = await query(sql, [id]);
  return rows[0] || null;
};

const findByName = async (nama, excludeId = null) => {
  const normalized = nama.trim().toLowerCase();
  if (excludeId) {
    const sql = `
      SELECT id, nama, created_at
      FROM categories
      WHERE LOWER(nama) = $1 AND id <> $2
      LIMIT 1
    `;
    const { rows } = await query(sql, [normalized, excludeId]);
    return rows[0] || null;
  }

  const sql = `
    SELECT id, nama, created_at
    FROM categories
    WHERE LOWER(nama) = $1
    LIMIT 1
  `;
  const { rows } = await query(sql, [normalized]);
  return rows[0] || null;
};

const createCategory = async ({ nama }) => {
  const sql = `
    INSERT INTO categories (nama)
    VALUES ($1)
    RETURNING id, nama, created_at
  `;
  const { rows } = await query(sql, [nama.trim()]);
  return rows[0];
};

const updateCategory = async (id, { nama }) => {
  const sql = `
    UPDATE categories
    SET nama = $2
    WHERE id = $1
    RETURNING id, nama, created_at
  `;
  const { rows } = await query(sql, [id, nama.trim()]);
  return rows[0] || null;
};

const countUmkmByCategoryId = async (categoryId) => {
  const sql = `
    SELECT COUNT(*)::int AS total
    FROM umkm
    WHERE category_id = $1
  `;
  const { rows } = await query(sql, [categoryId]);
  return rows[0]?.total ?? 0;
};

const deleteById = async (id) => {
  const sql = `
    DELETE FROM categories
    WHERE id = $1
    RETURNING id, nama
  `;
  const { rows } = await query(sql, [id]);
  return rows[0] || null;
};

module.exports = {
  findAllCategories,
  findById,
  findByName,
  createCategory,
  updateCategory,
  countUmkmByCategoryId,
  deleteById,
};
