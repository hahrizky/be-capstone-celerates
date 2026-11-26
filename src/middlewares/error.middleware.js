const { ZodError } = require('zod');
const multer = require('multer');
const env = require('../config/env');
const logger = require('../config/logger');
const { AppError, NotFoundError } = require('../utils/appError');

const PG_ERROR_MAP = {
  23505: { statusCode: 409, code: 'CONFLICT', message: 'Data sudah terdaftar.' },
  23503: { statusCode: 400, code: 'FOREIGN_KEY_VIOLATION', message: 'Referensi data tidak ditemukan.' },
  23502: { statusCode: 400, code: 'NOT_NULL_VIOLATION', message: 'Field wajib tidak boleh kosong.' },
  23514: { statusCode: 400, code: 'CHECK_VIOLATION', message: 'Nilai input tidak sesuai aturan data.' },
  '22P02': { statusCode: 400, code: 'INVALID_SYNTAX', message: 'Format ID atau tipe data tidak valid.' },
};

const notFoundHandler = (req, _res, next) => {
  next(NotFoundError(`Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`));
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'Terjadi kesalahan pada server.';
  let details = null;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validasi input gagal';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
  } else if (err instanceof multer.MulterError) {
    statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = err.code || 'UPLOAD_ERROR';
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran gambar melebihi batas maksimal 5MB.'
        : err.message;
  } else if (err && err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Format JSON pada request body tidak valid.';
  } else if (err && err.code && PG_ERROR_MAP[err.code]) {
    const mapped = PG_ERROR_MAP[err.code];
    statusCode = mapped.statusCode;
    code = mapped.code;
    message = mapped.message;
  } else if (err && err.name === 'JsonWebTokenError') {
    statusCode = 401;
    code = 'INVALID_TOKEN';
    message = 'Token autentikasi tidak valid.';
  } else if (err && err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Sesi autentikasi telah berakhir.';
  }

  const logMeta = {
    method: req.method,
    url: req.originalUrl,
    statusCode,
    code,
  };

  if (statusCode >= 500) {
    logger.error(err.message || message, {
      ...logMeta,
      stack: err.stack,
    });
  } else {
    logger.warn(message, logMeta);
  }

  const responsePayload = {
    success: false,
    code,
    message,
  };

  if (details) {
    responsePayload.details = details;
  }

  if (!env.isProduction && statusCode >= 500 && err.stack) {
    responsePayload.stack = err.stack;
  }

  return res.status(statusCode).json(responsePayload);
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
