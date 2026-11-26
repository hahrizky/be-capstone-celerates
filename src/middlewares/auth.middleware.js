const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepository = require('../repositories/user.repository');
const asyncHandler = require('../utils/asyncHandler');
const {
  AppError,
  UnauthorizedError,
  ForbiddenError,
} = require('../utils/appError');

const extractBearerToken = (authorizationHeader) => {
  if (typeof authorizationHeader !== 'string') {
    return null;
  }
  const [scheme, token] = authorizationHeader.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return null;
  }
  return token.trim();
};

/**
 * Middleware autentikasi JWT.
 * Memverifikasi Bearer token dan menyisipkan data user aktif ke req.user.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    throw UnauthorizedError('Token autentikasi tidak ditemukan.');
  }

  if (!env.jwt.secret) {
    throw new AppError('Konfigurasi JWT_SECRET belum diatur pada server.', 500, 'CONFIG_ERROR');
  }

  const decoded = jwt.verify(token, env.jwt.secret);
  const userId = decoded.id || decoded.sub;

  if (!userId) {
    throw UnauthorizedError('Payload token autentikasi tidak valid.');
  }

  const user = await userRepository.findById(userId);
  if (!user) {
    throw UnauthorizedError('Akun pengguna tidak ditemukan atau sudah tidak aktif.');
  }

  req.user = user;
  next();
});

/**
 * Middleware otorisasi berbasis role ('user', 'admin', atau keduanya).
 * Wajib dipasang setelah middleware `authenticate`.
 * @param {...('user'|'admin')} allowedRoles
 */
const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(UnauthorizedError('Autentikasi diperlukan.'));
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
    return next(
      ForbiddenError('Anda tidak memiliki hak akses untuk endpoint ini.')
    );
  }

  return next();
};

module.exports = {
  authenticate,
  authorize,
  extractBearerToken,
};
