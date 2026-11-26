const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const healthService = require('../services/health.service');

const getHealth = asyncHandler(async (_req, res) => {
  const health = await healthService.getHealthStatus();
  const statusCode = health.status === 'ok' ? 200 : 503;

  return sendSuccess(res, {
    statusCode,
    message: health.status === 'ok' ? 'Server berjalan normal' : 'Koneksi database bermasalah',
    data: health,
  });
});

module.exports = {
  getHealth,
};
