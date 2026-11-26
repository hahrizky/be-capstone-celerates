const { query } = require('./base.repository');

const escapeLikePattern = (value) => value.replace(/[\\%_]/g, '\\$&');

const createMessage = async ({ nama, email, pesan }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const sql = `
    INSERT INTO contact_messages (nama, email, pesan)
    VALUES ($1, $2, $3)
    RETURNING id, nama, email, pesan, is_archived, created_at
  `;
  const { rows } = await query(sql, [nama, normalizedEmail, pesan]);
  return rows[0];
};

const findAllMessages = async ({
  search,
  is_archived,
  page = 1,
  limit = 10,
}) => {
  const conditions = [];
  const params = [];

  if (typeof is_archived === 'boolean') {
    params.push(is_archived);
    conditions.push(`is_archived = $${params.length}`);
  }

  if (search) {
    params.push(`%${escapeLikePattern(search)}%`);
    const idx = params.length;
    conditions.push(
      `(nama ILIKE $${idx} ESCAPE '\\' OR email ILIKE $${idx} ESCAPE '\\' OR pesan ILIKE $${idx} ESCAPE '\\')`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countSql = `
    SELECT COUNT(*)::int AS total
    FROM contact_messages
    ${whereClause}
  `;

  const listParams = [...params, limit, offset];
  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;

  const listSql = `
    SELECT id, nama, email, pesan, is_archived, created_at
    FROM contact_messages
    ${whereClause}
    ORDER BY created_at DESC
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
    SELECT id, nama, email, pesan, is_archived, created_at
    FROM contact_messages
    WHERE id = $1
    LIMIT 1
  `;
  const { rows } = await query(sql, [id]);
  return rows[0] || null;
};

const updateArchiveStatus = async (id, isArchived = true) => {
  const sql = `
    UPDATE contact_messages
    SET is_archived = $2
    WHERE id = $1
    RETURNING id, nama, email, pesan, is_archived, created_at
  `;
  const { rows } = await query(sql, [id, isArchived]);
  return rows[0] || null;
};

module.exports = {
  createMessage,
  findAllMessages,
  findById,
  updateArchiveStatus,
};
