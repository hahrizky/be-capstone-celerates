const cors = require('cors');
const env = require('../config/env');
const { ForbiddenError } = require('../utils/appError');

const corsOptions = {
  origin(origin, callback) {
    // Izinkan request tanpa header Origin (Postman, curl, health check internal)
    if (!origin) {
      return callback(null, true);
    }

    if (env.cors.origins.includes('*') || env.cors.origins.includes(origin)) {
      return callback(null, true);
    }

    return callback(ForbiddenError(`Origin '${origin}' tidak diizinkan oleh kebijakan CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Content-Disposition'],
  maxAge: 86400,
};

module.exports = cors(corsOptions);
