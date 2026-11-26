const umkmRepository = require('../repositories/umkm.repository');
const storageService = require('./storage.service');
const { invalidatePublicStatsCache } = require('./stats.service');
const {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} = require('../utils/appError');

const buildPaginationMeta = (page, limit, total) => {
  const totalPages = Math.ceil(total / limit) || 1;
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};

const getPublicUmkmCatalog = async (filters) => {
  const { page = 1, limit = 10 } = filters;
  const { items, total } = await umkmRepository.findActiveCatalog(filters);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
};

const getAdminUmkmList = async (filters) => {
  const { page = 1, limit = 10 } = filters;
  const { items, total } = await umkmRepository.findAdminCatalog(filters);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
};

const getPublicUmkmDetail = async (id) => {
  const umkm = await umkmRepository.findActiveById(id);
  if (!umkm) {
    throw NotFoundError('Data UMKM tidak ditemukan.');
  }
  return umkm;
};

const getMyUmkm = async (userId) => {
  return umkmRepository.findByUserId(userId);
};

const createUmkm = async (actor, payload, imageFile = null) => {
  const isAdmin = actor.role === 'admin';

  let ownerUserId = null;
  let ownerName = payload.nama_pemilik;
  let initialStatus = 'Verifikasi';

  if (isAdmin) {
    if (!ownerName) {
      throw BadRequestError('Nama pemilik wajib diisi saat admin menambahkan UMKM.');
    }
    ownerUserId = payload.user_id ?? null;
    initialStatus = 'Aktif';
  } else {
    const existingUmkm = await umkmRepository.findByUserId(actor.id);
    if (existingUmkm) {
      throw ConflictError('Akun Anda sudah memiliki UMKM terdaftar (maksimal 1 UMKM per akun).');
    }
    ownerUserId = actor.id;
    ownerName = actor.nama;
    initialStatus = 'Verifikasi';
  }

  let fotoUrl = null;
  if (imageFile) {
    fotoUrl = await storageService.saveUploadedImage(imageFile, 'umkm');
  }

  const created = await umkmRepository.createUmkm({
    user_id: ownerUserId,
    category_id: payload.category_id,
    nama_usaha: payload.nama_usaha,
    nama_pemilik: ownerName,
    deskripsi: payload.deskripsi,
    nomor_wa: payload.nomor_wa,
    dusun: payload.dusun,
    alamat_lengkap: payload.alamat_lengkap,
    latitude: payload.latitude,
    longitude: payload.longitude,
    foto_url: fotoUrl,
    status: initialStatus,
  });

  if (initialStatus === 'Aktif') {
    invalidatePublicStatsCache();
  }

  return created;
};

const updateUmkm = async (id, actor, payload = {}, imageFile = null) => {
  const existing = await umkmRepository.findById(id);
  if (!existing) {
    throw NotFoundError('Data UMKM tidak ditemukan.');
  }

  const isAdmin = actor.role === 'admin';
  if (!isAdmin) {
    if (!existing.user_id || existing.user_id !== actor.id) {
      throw ForbiddenError('Anda tidak memiliki hak akses untuk mengubah UMKM ini.');
    }
  }

  const shouldRemovePhoto = Boolean(payload.remove_foto || payload.hapus_foto);
  let nextFotoUrl = existing.foto_url;

  if (imageFile) {
    nextFotoUrl = await storageService.saveUploadedImage(imageFile, 'umkm');
  } else if (shouldRemovePhoto) {
    nextFotoUrl = null;
  }

  const nextNamaPemilik = isAdmin
    ? payload.nama_pemilik ?? existing.nama_pemilik
    : existing.nama_pemilik;

  const updated = await umkmRepository.updateUmkm(id, {
    category_id: payload.category_id ?? existing.category_id,
    nama_usaha: payload.nama_usaha ?? existing.nama_usaha,
    nama_pemilik: nextNamaPemilik,
    deskripsi: payload.deskripsi ?? existing.deskripsi,
    nomor_wa: payload.nomor_wa ?? existing.nomor_wa,
    dusun: payload.dusun ?? existing.dusun,
    alamat_lengkap: payload.alamat_lengkap ?? existing.alamat_lengkap,
    latitude: payload.latitude ?? existing.latitude,
    longitude: payload.longitude ?? existing.longitude,
    foto_url: nextFotoUrl,
  });

  if ((imageFile || shouldRemovePhoto) && existing.foto_url && existing.foto_url !== nextFotoUrl) {
    await storageService.deleteLocalImageIfExists(existing.foto_url);
  }

  if (existing.status === 'Aktif') {
    invalidatePublicStatsCache();
  }

  return updated;
};

const verifyUmkm = async (id) => {
  const existing = await umkmRepository.findById(id);
  if (!existing) {
    throw NotFoundError('Data UMKM tidak ditemukan.');
  }

  const verified = await umkmRepository.updateStatus(id, 'Aktif');
  invalidatePublicStatsCache();
  return verified;
};

const deleteUmkm = async (id) => {
  const deleted = await umkmRepository.deleteById(id);
  if (!deleted) {
    throw NotFoundError('Data UMKM tidak ditemukan.');
  }

  if (deleted.foto_url) {
    await storageService.deleteLocalImageIfExists(deleted.foto_url);
  }

  invalidatePublicStatsCache();
  return { id: deleted.id };
};

module.exports = {
  getPublicUmkmCatalog,
  getAdminUmkmList,
  getPublicUmkmDetail,
  getMyUmkm,
  createUmkm,
  updateUmkm,
  verifyUmkm,
  deleteUmkm,
};
