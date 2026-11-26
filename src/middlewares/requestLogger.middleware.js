const morgan = require('morgan');
const env = require('../config/env');
const logger = require('../config/logger');

const format = env.isProduction ? 'combined' : 'dev';

const requestLogger = morgan(format, {
  stream: logger.stream,
  skip: () => env.isTest,
});

module.exports = requestLogger;
