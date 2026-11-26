const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  categoryListQuerySchema,
  categoryIdParamSchema,
  categoryBodySchema,
} = require('../validators/category.validator');
const categoryController = require('../controllers/category.controller');

const router = express.Router();

// Endpoint publik untuk mengambil daftar & detail kategori
router.get('/', validate({ query: categoryListQuerySchema }), categoryController.listCategories);
router.get('/:id', validate({ params: categoryIdParamSchema }), categoryController.getCategoryById);

// Endpoint khusus Admin untuk tambah, ubah, dan hapus kategori
router.post(
  '/',
  authenticate,
  authorize('admin'),
  validate({ body: categoryBodySchema }),
  categoryController.createCategory
);

router.put(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ params: categoryIdParamSchema, body: categoryBodySchema }),
  categoryController.updateCategory
);

router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ params: categoryIdParamSchema }),
  categoryController.deleteCategory
);

module.exports = router;
