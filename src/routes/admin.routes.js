const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { umkmIdParamSchema } = require('../validators/umkm.validator');
const {
  adminUmkmListQuerySchema,
  adminMessageListQuerySchema,
  archiveMessageBodySchema,
} = require('../validators/admin.validator');
const adminController = require('../controllers/admin.controller');

const router = express.Router();

// Seluruh endpoint /api/admin/* wajib login dengan role 'admin'
router.use(authenticate, authorize('admin'));

// Statistik Dashboard Admin
router.get('/stats', adminController.getAdminStats);

// Manajemen UMKM Admin
router.get('/umkm', validate({ query: adminUmkmListQuerySchema }), adminController.getAdminUmkmList);
router.patch('/umkm/:id/verify', validate({ params: umkmIdParamSchema }), adminController.verifyUmkm);
router.delete('/umkm/:id', validate({ params: umkmIdParamSchema }), adminController.deleteUmkm);

// Manajemen Pesan Masuk Admin
router.get('/messages', validate({ query: adminMessageListQuerySchema }), adminController.getAdminMessages);
router.patch(
  '/messages/:id/archive',
  validate({ params: umkmIdParamSchema, body: archiveMessageBodySchema }),
  adminController.archiveMessage
);

module.exports = router;
