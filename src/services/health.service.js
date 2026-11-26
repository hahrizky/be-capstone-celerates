const env = require('../config/env');
const healthRepository = require('../repositories/health.repository');

const getHealthStatus = async () => {
  let dbStatus = 'connected';
  let dbTime = null;
  let dbError = null;

  try {
    const result = await healthRepository.checkDatabase();
    dbTime = result ? result.server_time : null;
  } catch (err) {
    dbStatus = 'disconnected';
    dbError = env.isProduction ? 'Database connection failed' : err.message;
  }

  return {
    status: dbStatus === 'connected' ? 'ok' : 'degraded',
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
      ...(dbTime ? { serverTime: dbTime } : {}),
      ...(dbError ? { error: dbError } : {}),
    },
  };
};

module.exports = {
  getHealthStatus,
};
