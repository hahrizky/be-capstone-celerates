const { cache } = require('../utils/cache');
const statsRepository = require('../repositories/stats.repository');

const PUBLIC_STATS_CACHE_KEY = 'stats:public';
const STATS_TTL_MS = 60 * 1000;

const getPublicStats = async () => {
  const cached = cache.get(PUBLIC_STATS_CACHE_KEY);
  if (cached) {
    return {
      ...cached,
      cached: true,
    };
  }

  const stats = await statsRepository.getPublicStats();
  const payload = {
    total_umkm: stats.total_umkm,
    total_kategori: stats.total_kategori,
    total_kategori_aktif: stats.total_kategori_aktif,
  };

  cache.set(PUBLIC_STATS_CACHE_KEY, payload, STATS_TTL_MS);

  return {
    ...payload,
    cached: false,
  };
};

const getAdminStats = async () => {
  return statsRepository.getAdminStats();
};

const invalidatePublicStatsCache = () => {
  cache.del(PUBLIC_STATS_CACHE_KEY);
};

module.exports = {
  PUBLIC_STATS_CACHE_KEY,
  STATS_TTL_MS,
  getPublicStats,
  getAdminStats,
  invalidatePublicStatsCache,
};
