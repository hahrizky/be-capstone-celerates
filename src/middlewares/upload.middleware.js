const path = require('path');
const multer = require('multer');
const env = require('../config/env');
const { BadRequestError, PayloadTooLargeError } = require('../utils/appError');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);

const hasValidImageMagicBytes = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    return false;
  }

  // Signature JPEG: FF D8 FF
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  // Signature PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  return isJpeg || isPng;
};

const storage = multer.memoryStorage();

const imageFileFilter = (_req, file, callback) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isMimeAllowed = ALLOWED_MIME_TYPES.has(file.mimetype);
  const isExtAllowed = ALLOWED_EXTENSIONS.has(ext);

  if (!isMimeAllowed || !isExtAllowed) {
    return callback(
      BadRequestError('Format berkas tidak valid. Hanya gambar JPG atau PNG yang diperbolehkan.')
    );
  }

  return callback(null, true);
};

const upload = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: env.upload.maxSizeBytes,
    files: 5,
  },
});

const mapMulterError = (err) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = (env.upload.maxSizeBytes / (1024 * 1024)).toFixed(0);
      return PayloadTooLargeError(`Ukuran gambar melebihi batas maksimal ${maxMb}MB.`);
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return BadRequestError('Jumlah berkas melebihi batas yang diperbolehkan.');
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return BadRequestError(`Field upload '${err.field}' tidak sesuai.`);
    }
    return BadRequestError(`Gagal memproses upload berkas: ${err.message}`);
  }

  return err;
};

const validateUploadedImages = (req) => {
  const files = [];
  if (req.file) {
    files.push(req.file);
  }
  if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    Object.values(req.files).forEach((group) => {
      if (Array.isArray(group)) {
        files.push(...group);
      }
    });
  }

  for (const file of files) {
    if (!hasValidImageMagicBytes(file.buffer)) {
      throw BadRequestError('Isi berkas bukan gambar JPG atau PNG yang valid.');
    }
  }
};

const wrapMulterMiddleware = (multerMiddleware) => (req, res, next) => {
  multerMiddleware(req, res, (err) => {
    if (err) {
      return next(mapMulterError(err));
    }

    try {
      validateUploadedImages(req);
      return next();
    } catch (validationErr) {
      return next(validationErr);
    }
  });
};

/**
 * Middleware upload satu gambar (JPG/PNG, maksimal 5MB).
 * @param {string} [fieldName='foto']
 */
const uploadSingleImage = (fieldName = 'foto') =>
  wrapMulterMiddleware(upload.single(fieldName));

/**
 * Middleware upload satu gambar dengan beberapa kemungkinan nama field
 * (misalnya 'avatar' atau 'foto'), lalu menormalkan hasilnya ke req.file.
 * @param {string[]} [fieldNames=['avatar', 'foto']]
 */
const uploadFlexibleImage = (fieldNames = ['avatar', 'foto']) => {
  const fieldsConfig = fieldNames.map((name) => ({ name, maxCount: 1 }));
  const baseMiddleware = wrapMulterMiddleware(upload.fields(fieldsConfig));

  return (req, res, next) => {
    baseMiddleware(req, res, (err) => {
      if (err) {
        return next(err);
      }

      if (req.files && typeof req.files === 'object') {
        const uploadedFiles = fieldNames
          .flatMap((name) => (Array.isArray(req.files[name]) ? req.files[name] : []));

        if (uploadedFiles.length > 1) {
          return next(BadRequestError('Hanya boleh mengunggah satu gambar profil.'));
        }

        if (uploadedFiles.length === 1) {
          req.file = uploadedFiles[0];
        }
      }

      return next();
    });
  };
};

/**
 * Middleware upload banyak gambar (JPG/PNG, masing-masing maksimal 5MB).
 * @param {string} [fieldName='fotos']
 * @param {number} [maxCount=5]
 */
const uploadMultipleImages = (fieldName = 'fotos', maxCount = 5) =>
  wrapMulterMiddleware(upload.array(fieldName, maxCount));

module.exports = {
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  hasValidImageMagicBytes,
  uploadSingleImage,
  uploadFlexibleImage,
  uploadMultipleImages,
};
