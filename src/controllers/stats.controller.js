const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const statsService = require('../services/stats.service');

const getPublicStats = asyncHandler(async (_req, res) => {
  const stats = await statsService.getPublicStats();

  res.set('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=120');

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Statistik beranda berhasil diambil',
    data: stats,
  });
});

module.exports = {
  getPublicStats,
};
