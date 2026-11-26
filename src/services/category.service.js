const categoryRepository = require('../repositories/category.repository');
const { invalidatePublicStatsCache } = require('./stats.service');
const {
  BadRequestError,
  ConflictError,
  NotFoundError,
} = require('../utils/appError');

const listCategories = async (filters) => {
  const { page = 1, limit = 20 } = filters;
  const { items, total } = await categoryRepository.findAllCategories(filters);
  const totalPages = Math.ceil(total / limit) || 1;

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

const getCategoryById = async (id) => {
  const category = await categoryRepository.findById(id);
  if (!category) {
    throw NotFoundError('Kategori tidak ditemukan.');
  }
  return category;
};

const createCategory = async ({ nama }) => {
  const existing = await categoryRepository.findByName(nama);
  if (existing) {
    throw ConflictError('Nama kategori sudah terdaftar.');
  }

  const created = await categoryRepository.createCategory({ nama });
  invalidatePublicStatsCache();
  return created;
};

const updateCategory = async (id, { nama }) => {
  const existing = await categoryRepository.findById(id);
  if (!existing) {
    throw NotFoundError('Kategori tidak ditemukan.');
  }

  const duplicate = await categoryRepository.findByName(nama, id);
  if (duplicate) {
    throw ConflictError('Nama kategori sudah digunakan oleh kategori lain.');
  }

  const updated = await categoryRepository.updateCategory(id, { nama });
  return updated;
};

const deleteCategory = async (id) => {
  const existing = await categoryRepository.findById(id);
  if (!existing) {
    throw NotFoundError('Kategori tidak ditemukan.');
  }

  const usedCount = await categoryRepository.countUmkmByCategoryId(id);
  if (usedCount > 0) {
    throw BadRequestError(
      `Kategori '${existing.nama}' tidak dapat dihapus karena masih digunakan oleh ${usedCount} UMKM.`
    );
  }

  const deleted = await categoryRepository.deleteById(id);
  invalidatePublicStatsCache();
  return deleted;
};

module.exports = {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
