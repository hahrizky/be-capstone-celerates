const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const env = require('../config/env');

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

/**
 * Menyimpan file gambar dari Multer memoryStorage:
 * - Di lingkungan lokal/non-serverless: disimpan ke folder `uploads/<folder>/`
 *   dan mengembalikan path URL relatif `/uploads/<folder>/<filename>`.
 * - Di Vercel serverless (filesystem read-only): mengembalikan Data URI base64
 *   agar tetap bisa disimpan di database sampai object storage eksternal terhubung.
 *
 * @param {Express.Multer.File} file
 * @param {string} [folder='avatars']
 * @returns {Promise<string>}
 */
const saveUploadedImage = async (file, folder = 'avatars') => {
  if (!file || !file.buffer) {
    throw new Error('File gambar tidak valid');
  }

  if (env.isVercel) {
    const base64 = file.buffer.toString('base64');
    return `data:${file.mimetype};base64,${base64}`;
  }

  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '');
  const targetDir = path.join(UPLOADS_ROOT, safeFolder);
  await fs.mkdir(targetDir, { recursive: true });

  const ext = MIME_TO_EXT[file.mimetype] || path.extname(file.originalname || '').toLowerCase() || '.jpg';
  const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(targetDir, filename);

  await fs.writeFile(fullPath, file.buffer);

  return `/uploads/${safeFolder}/${filename}`;
};

/**
 * Menghapus file gambar lokal lama jika berasal dari `/uploads/...`.
 * @param {string|null|undefined} imageUrl
 */
const deleteLocalImageIfExists = async (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) {
    return;
  }

  const relativePath = imageUrl.replace(/^\/uploads\//, '');
  const resolvedPath = path.resolve(UPLOADS_ROOT, relativePath);

  // Pastikan path tidak keluar dari direktori UPLOADS_ROOT (cegah path traversal)
  if (!resolvedPath.startsWith(UPLOADS_ROOT + path.sep)) {
    return;
  }

  try {
    await fs.unlink(resolvedPath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      throw err;
    }
  }
};

module.exports = {
  UPLOADS_ROOT,
  saveUploadedImage,
  deleteLocalImageIfExists,
};
