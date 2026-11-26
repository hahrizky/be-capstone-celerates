const { Pool } = require('pg');
const env = require('./env');
const logger = require('./logger');

const buildPoolConfig = () => {
  const sslConfig = env.db.ssl ? { rejectUnauthorized: false } : false;

  if (env.db.connectionString) {
    return {
      connectionString: env.db.connectionString,
      ssl: sslConfig,
      max: env.db.maxPool,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };
  }

  return {
    host: env.db.host,
    port: env.db.port,
    database: env.db.database,
    user: env.db.user,
    password: env.db.password,
    ssl: sslConfig,
    max: env.db.maxPool,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };
};

const pool = new Pool(buildPoolConfig());

pool.on('error', (err) => {
  logger.error('Unexpected PostgreSQL pool error', { error: err.message });
});

/**
 * Menjalankan parameterized query untuk mencegah SQL Injection.
 * @param {string} text - Query SQL dengan placeholder ($1, $2, ...)
 * @param {Array} params - Parameter query yang akan di-bind
 */
const query = async (text, params = []) => {
  const start = Date.now();
  const result = await pool.query(text, params);
  const durationMs = Date.now() - start;

  logger.debug('Executed SQL query', {
    durationMs,
    rowCount: result.rowCount,
  });

  return result;
};

/**
 * Menjalankan callback di dalam transaksi PostgreSQL (BEGIN/COMMIT/ROLLBACK).
 * @param {(client: import('pg').PoolClient) => Promise<any>} callback
 */
const withTransaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

/**
 * Mengecek konektivitas ke database PostgreSQL.
 */
const testConnection = async () => {
  const { rows } = await pool.query('SELECT NOW() AS server_time');
  return rows[0];
};

const closePool = async () => {
  await pool.end();
};

module.exports = {
  pool,
  query,
  withTransaction,
  testConnection,
  closePool,
};
