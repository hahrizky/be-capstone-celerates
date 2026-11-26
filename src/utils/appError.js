class AppError extends Error {
  /**
   * @param {string} message - Pesan error yang aman ditampilkan ke klien
   * @param {number} statusCode - HTTP status code
   * @param {string} [code] - Kode error internal yang konsisten
   * @param {Array|Object|null} [details] - Detail validasi atau konteks tambahan
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

const BadRequestError = (message = 'Permintaan tidak valid', details = null) =>
  new AppError(message, 400, 'BAD_REQUEST', details);

const UnauthorizedError = (message = 'Autentikasi diperlukan') =>
  new AppError(message, 401, 'UNAUTHORIZED');

const ForbiddenError = (message = 'Anda tidak memiliki akses') =>
  new AppError(message, 403, 'FORBIDDEN');

const NotFoundError = (message = 'Data tidak ditemukan') =>
  new AppError(message, 404, 'NOT_FOUND');

const ConflictError = (message = 'Data sudah ada') =>
  new AppError(message, 409, 'CONFLICT');

const PayloadTooLargeError = (message = 'Ukuran berkas melebihi batas maksimal') =>
  new AppError(message, 413, 'PAYLOAD_TOO_LARGE');

module.exports = {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  PayloadTooLargeError,
};
