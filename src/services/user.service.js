const userRepository = require('../repositories/user.repository');
const storageService = require('./storage.service');
const {
  BadRequestError,
  ConflictError,
  NotFoundError,
} = require('../utils/appError');

const getProfile = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw NotFoundError('Pengguna tidak ditemukan.');
  }
  return user;
};

const updateProfile = async (userId, payload = {}, avatarFile = null) => {
  const existingUser = await userRepository.findById(userId);
  if (!existingUser) {
    throw NotFoundError('Pengguna tidak ditemukan.');
  }

  const hasTextUpdates =
    payload.nama !== undefined ||
    payload.no_telepon !== undefined ||
    payload.email !== undefined;

  if (!hasTextUpdates && !avatarFile) {
    throw BadRequestError('Minimal satu data profil atau foto profil harus dikirim.');
  }

  if (payload.email && payload.email.toLowerCase() !== existingUser.email.toLowerCase()) {
    const emailOwner = await userRepository.findByEmailExcludingId(payload.email, userId);
    if (emailOwner) {
      throw ConflictError('Email sudah digunakan oleh akun lain.');
    }
  }

  let newAvatarUrl;
  if (avatarFile) {
    newAvatarUrl = await storageService.saveUploadedImage(avatarFile, 'avatars');
  }

  const updatedUser = await userRepository.updateProfile(userId, {
    nama: payload.nama,
    no_telepon: payload.no_telepon,
    email: payload.email,
    avatar_url: newAvatarUrl,
  });

  if (newAvatarUrl && existingUser.avatar_url && existingUser.avatar_url !== newAvatarUrl) {
    await storageService.deleteLocalImageIfExists(existingUser.avatar_url);
  }

  return updatedUser;
};

module.exports = {
  getProfile,
  updateProfile,
};
