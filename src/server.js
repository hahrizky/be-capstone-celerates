const app = require('./app');
const env = require('./config/env');
const logger = require('./config/logger');
const { testConnection, closePool } = require('./config/database');

const startServer = async () => {
  try {
    await testConnection();
    logger.info('PostgreSQL connection established');
  } catch (err) {
    logger.warn('PostgreSQL belum terhubung saat startup, server tetap dijalankan', {
      error: err.message,
    });
  }

  const server = app.listen(env.port, () => {
    logger.info(`Server berjalan di http://localhost:${env.port}${env.apiPrefix}`, {
      environment: env.nodeEnv,
    });
  });

  const gracefulShutdown = async (signal) => {
    logger.info(`Menerima sinyal ${signal}, menutup server...`);
    server.close(async () => {
      try {
        await closePool();
        logger.info('Koneksi PostgreSQL dan HTTP server ditutup dengan aman');
        process.exit(0);
      } catch (err) {
        logger.error('Gagal menutup pool PostgreSQL', { error: err.message });
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
};

startServer();
