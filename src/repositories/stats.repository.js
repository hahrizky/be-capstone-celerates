const { query } = require('./base.repository');

const getPublicStats = async () => {
  const sql = `
    SELECT
      (SELECT COUNT(*)::int FROM umkm WHERE status = 'Aktif') AS total_umkm,
      (SELECT COUNT(*)::int FROM categories) AS total_kategori,
      (SELECT COUNT(DISTINCT category_id)::int FROM umkm WHERE status = 'Aktif') AS total_kategori_aktif
  `;
  const { rows } = await query(sql);
  return rows[0];
};

const getAdminStats = async () => {
  const countsSql = `
    SELECT
      (SELECT COUNT(*)::int FROM umkm) AS total_umkm,
      (SELECT COUNT(*)::int FROM umkm WHERE status = 'Aktif') AS total_umkm_aktif,
      (SELECT COUNT(*)::int FROM umkm WHERE status = 'Verifikasi') AS menunggu_verifikasi,
      (SELECT COUNT(*)::int FROM contact_messages WHERE is_archived = FALSE) AS pesan_masuk,
      (SELECT COUNT(*)::int FROM contact_messages) AS total_pesan
  `;

  const topCategorySql = `
    SELECT
      c.id,
      c.nama,
      COUNT(u.id)::int AS jumlah_umkm
    FROM categories c
    LEFT JOIN umkm u ON u.category_id = c.id
    GROUP BY c.id, c.nama
    ORDER BY jumlah_umkm DESC, c.nama ASC
    LIMIT 1
  `;

  const [countsResult, topCategoryResult] = await Promise.all([
    query(countsSql),
    query(topCategorySql),
  ]);

  const counts = countsResult.rows[0];
  const topCategory = topCategoryResult.rows[0] || null;

  return {
    total_umkm: counts.total_umkm,
    total_umkm_aktif: counts.total_umkm_aktif,
    menunggu_verifikasi: counts.menunggu_verifikasi,
    kategori_terpopuler: topCategory,
    pesan_masuk: counts.pesan_masuk,
    total_pesan: counts.total_pesan,
  };
};

module.exports = {
  getPublicStats,
  getAdminStats,
};
