const express = require('express');
const env = require('./config/env');
const corsMiddleware = require('./middlewares/cors.middleware');
const requestLogger = require('./middlewares/requestLogger.middleware');
const {
  securityHeaders,
  apiRateLimiter,
  sanitizeInput,
} = require('./middlewares/security.middleware');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');
const { UPLOADS_ROOT } = require('./services/storage.service');
const routes = require('./routes');

const app = express();

// Diperlukan agar rate-limiter & IP detection akurat di balik reverse proxy (Vercel/Nginx)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Keamanan & CORS
app.use(securityHeaders);
app.use(corsMiddleware);

// Logging HTTP request
app.use(requestLogger);

// Rate limiting global untuk API
app.use(env.apiPrefix, apiRateLimiter);

// Body parser dengan batas payload JSON & URL-encoded
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Sanitasi input anti-XSS & prototype pollution
app.use(sanitizeInput);

// Akses file gambar upload lokal (mode non-serverless)
app.use('/uploads', express.static(UPLOADS_ROOT));

// Root endpoint ringkas
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'BE Capstone UMKM Desa API',
    docs: `${env.apiPrefix}/health`,
  });
});

// Routing modular API
app.use(env.apiPrefix, routes);

// Penanganan 404 & Error terpusat
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
