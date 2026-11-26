const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const umkmService = require('../services/umkm.service');

const getPublicCatalog = asyncHandler(async (req, res) => {
  const { items, meta } = await umkmService.getPublicUmkmCatalog(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar UMKM berhasil diambil',
    data: items,
    meta,
  });
});

const getPublicDetail = asyncHandler(async (req, res) => {
  const umkm = await umkmService.getPublicUmkmDetail(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Detail UMKM berhasil diambil',
    data: umkm,
  });
});

const getMyUmkm = asyncHandler(async (req, res) => {
  const umkm = await umkmService.getMyUmkm(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: umkm
      ? 'Data UMKM Anda berhasil diambil'
      : 'Belum ada UMKM terdaftar pada akun Anda',
    data: umkm,
  });
});

const createUmkm = asyncHandler(async (req, res) => {
  const created = await umkmService.createUmkm(req.user, req.body, req.file);

  return sendCreated(res, {
    message:
      req.user.role === 'admin'
        ? 'Data UMKM berhasil ditambahkan dan langsung aktif'
        : 'Pendaftaran UMKM berhasil dikirim dan menunggu verifikasi admin',
    data: created,
  });
});

const updateUmkm = asyncHandler(async (req, res) => {
  const updated = await umkmService.updateUmkm(req.params.id, req.user, req.body, req.file);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Data UMKM berhasil diperbarui',
    data: updated,
  });
});

module.exports = {
  getPublicCatalog,
  getPublicDetail,
  getMyUmkm,
  createUmkm,
  updateUmkm,
};
