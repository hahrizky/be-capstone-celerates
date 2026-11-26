const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { uploadFlexibleImage } = require('../middlewares/upload.middleware');
const { sanitizeInput } = require('../middlewares/security.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  umkmListQuerySchema,
  umkmIdParamSchema,
  createUmkmBodySchema,
  updateUmkmBodySchema,
} = require('../validators/umkm.validator');
const umkmController = require('../controllers/umkm.controller');

const router = express.Router();

// Endpoint publik katalog UMKM
router.get('/', validate({ query: umkmListQuerySchema }), umkmController.getPublicCatalog);

// Endpoint UMKM milik user yang sedang login (harus sebelum /:id)
router.get('/me', authenticate, authorize('user', 'admin'), umkmController.getMyUmkm);

// Endpoint detail UMKM publik
router.get('/:id', validate({ params: umkmIdParamSchema }), umkmController.getPublicDetail);

// Endpoint daftar / tambah UMKM (user & admin)
router.post(
  '/',
  authenticate,
  authorize('user', 'admin'),
  uploadFlexibleImage(['foto', 'foto_usaha', 'image']),
  sanitizeInput,
  validate({ body: createUmkmBodySchema }),
  umkmController.createUmkm
);

// Endpoint edit UMKM (user pemilik & admin)
router.put(
  '/:id',
  authenticate,
  authorize('user', 'admin'),
  validate({ params: umkmIdParamSchema }),
  uploadFlexibleImage(['foto', 'foto_usaha', 'image']),
  sanitizeInput,
  validate({ body: updateUmkmBodySchema }),
  umkmController.updateUmkm
);

module.exports = router;
