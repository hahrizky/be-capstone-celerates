const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const categoryService = require('../services/category.service');

const listCategories = asyncHandler(async (req, res) => {
  const { items, meta } = await categoryService.listCategories(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar kategori berhasil diambil',
    data: items,
    meta,
  });
});

const getCategoryById = asyncHandler(async (req, res) => {
  const category = await categoryService.getCategoryById(req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Detail kategori berhasil diambil',
    data: category,
  });
});

const createCategory = asyncHandler(async (req, res) => {
  const created = await categoryService.createCategory(req.body);
  return sendCreated(res, {
    message: 'Kategori baru berhasil ditambahkan',
    data: created,
  });
});

const updateCategory = asyncHandler(async (req, res) => {
  const updated = await categoryService.updateCategory(req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Kategori berhasil diperbarui',
    data: updated,
  });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const deleted = await categoryService.deleteCategory(req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Kategori berhasil dihapus',
    data: deleted,
  });
});

module.exports = {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
