const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const statsService = require('../services/stats.service');
const umkmService = require('../services/umkm.service');
const messageService = require('../services/message.service');

const getAdminStats = asyncHandler(async (_req, res) => {
  const stats = await statsService.getAdminStats();
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Statistik dashboard admin berhasil diambil',
    data: stats,
  });
});

const getAdminUmkmList = asyncHandler(async (req, res) => {
  const { items, meta } = await umkmService.getAdminUmkmList(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Data seluruh UMKM berhasil diambil',
    data: items,
    meta,
  });
});

const verifyUmkm = asyncHandler(async (req, res) => {
  const verified = await umkmService.verifyUmkm(req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'UMKM berhasil diverifikasi menjadi Aktif',
    data: verified,
  });
});

const deleteUmkm = asyncHandler(async (req, res) => {
  const deleted = await umkmService.deleteUmkm(req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Data UMKM berhasil dihapus',
    data: deleted,
  });
});

const getAdminMessages = asyncHandler(async (req, res) => {
  const { items, meta } = await messageService.getAdminMessages(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar pesan masuk berhasil diambil',
    data: items,
    meta,
  });
});

const archiveMessage = asyncHandler(async (req, res) => {
  const isArchived = req.body?.is_archived !== undefined ? req.body.is_archived : true;
  const updated = await messageService.archiveMessage(req.params.id, isArchived);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pesan berhasil diarsipkan',
    data: updated,
  });
});

module.exports = {
  getAdminStats,
  getAdminUmkmList,
  verifyUmkm,
  deleteUmkm,
  getAdminMessages,
  archiveMessage,
};
