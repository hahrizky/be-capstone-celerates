const { query } = require('./base.repository');

const PUBLIC_USER_COLUMNS = `
  id,
  nama,
  no_telepon,
  email,
  role,
  avatar_url,
  created_at,
  updated_at
`;

const findByEmail = async (email) => {
  const normalizedEmail = email.trim().toLowerCase();
  const sql = `
    SELECT
      ${PUBLIC_USER_COLUMNS},
      password_hash
    FROM users
    WHERE LOWER(email) = $1
    LIMIT 1
  `;
  const { rows } = await query(sql, [normalizedEmail]);
  return rows[0] || null;
};

const findByEmailExcludingId = async (email, excludeId) => {
  const normalizedEmail = email.trim().toLowerCase();
  const sql = `
    SELECT ${PUBLIC_USER_COLUMNS}
    FROM users
    WHERE LOWER(email) = $1 AND id <> $2
    LIMIT 1
  `;
  const { rows } = await query(sql, [normalizedEmail, excludeId]);
  return rows[0] || null;
};

const findById = async (id) => {
  const sql = `
    SELECT ${PUBLIC_USER_COLUMNS}
    FROM users
    WHERE id = $1
    LIMIT 1
  `;
  const { rows } = await query(sql, [id]);
  return rows[0] || null;
};

const createUser = async ({
  nama,
  no_telepon,
  email,
  password_hash,
  role = 'user',
  avatar_url = null,
}) => {
  const normalizedEmail = email.trim().toLowerCase();
  const sql = `
    INSERT INTO users (nama, no_telepon, email, password_hash, role, avatar_url)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING ${PUBLIC_USER_COLUMNS}
  `;
  const { rows } = await query(sql, [
    nama,
    no_telepon,
    normalizedEmail,
    password_hash,
    role,
    avatar_url,
  ]);
  return rows[0];
};

const updateProfile = async (id, { nama, no_telepon, email, avatar_url }) => {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : email;
  const sql = `
    UPDATE users
    SET
      nama = COALESCE($2, nama),
      no_telepon = COALESCE($3, no_telepon),
      email = COALESCE($4, email),
      avatar_url = COALESCE($5, avatar_url)
    WHERE id = $1
    RETURNING ${PUBLIC_USER_COLUMNS}
  `;
  const { rows } = await query(sql, [
    id,
    nama ?? null,
    no_telepon ?? null,
    normalizedEmail ?? null,
    avatar_url ?? null,
  ]);
  return rows[0] || null;
};

module.exports = {
  findByEmail,
  findByEmailExcludingId,
  findById,
  createUser,
  updateProfile,
};
