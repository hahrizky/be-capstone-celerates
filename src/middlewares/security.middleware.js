const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const xss = require('xss');
const env = require('../config/env');

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const PASSWORD_KEYS = new Set(['password', 'currentPassword', 'newPassword', 'confirmPassword', 'password_hash']);

const xssOptions = {
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
};

const sanitizeString = (value, skipXss = false) => {
  // Hapus null byte yang sering dipakai dalam bypass payload
  const withoutNullBytes = value.replace(/\0/g, '');
  if (skipXss) {
    return withoutNullBytes;
  }
  return xss(withoutNullBytes.trim(), xssOptions);
};

const sanitizeValue = (value, keyName = '') => {
  const isPasswordField = PASSWORD_KEYS.has(keyName);

  if (typeof value === 'string') {
    return sanitizeString(value, isPasswordField);
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, keyName));
  }

  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    sanitizeObjectInPlace(value);
    return value;
  }

  return value;
};

const sanitizeObjectInPlace = (target) => {
  if (!target || typeof target !== 'object') {
    return;
  }

  for (const key of Object.keys(target)) {
    if (FORBIDDEN_KEYS.has(key)) {
      delete target[key];
      continue;
    }

    target[key] = sanitizeValue(target[key], key);
  }
};

const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
});

const apiRateLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    code: 'TOO_MANY_REQUESTS',
    message: 'Terlalu banyak permintaan dari IP ini, silakan coba lagi nanti.',
  },
});

/**
 * Middleware sanitasi input untuk mencegah XSS dan prototype pollution
 * pada req.body, req.query, dan req.params.
 */
const sanitizeInput = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    sanitizeObjectInPlace(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const sanitizedQuery = { ...req.query };
    sanitizeObjectInPlace(sanitizedQuery);
    Object.defineProperty(req, 'query', {
      value: sanitizedQuery,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }
  if (req.params && typeof req.params === 'object') {
    sanitizeObjectInPlace(req.params);
  }
  next();
};

module.exports = {
  securityHeaders,
  apiRateLimiter,
  sanitizeInput,
  sanitizeString,
};
