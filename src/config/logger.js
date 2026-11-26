const env = require('./env');

const formatLog = (level, message, meta = {}) => {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };

  if (env.isProduction) {
    return JSON.stringify(payload);
  }

  const metaKeys = Object.keys(meta);
  const metaSuffix = metaKeys.length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `[${payload.timestamp}] ${level.toUpperCase()}: ${message}${metaSuffix}`;
};

const logger = {
  info(message, meta) {
    if (!env.isTest) {
      console.info(formatLog('info', message, meta));
    }
  },
  warn(message, meta) {
    if (!env.isTest) {
      console.warn(formatLog('warn', message, meta));
    }
  },
  error(message, meta) {
    if (!env.isTest) {
      console.error(formatLog('error', message, meta));
    }
  },
  debug(message, meta) {
    if (!env.isProduction && !env.isTest) {
      console.debug(formatLog('debug', message, meta));
    }
  },
  stream: {
    write(message) {
      logger.info(message.trim());
    },
  },
};

module.exports = logger;
