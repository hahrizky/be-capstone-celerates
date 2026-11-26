const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const userService = require('../services/user.service');

const getProfile = asyncHandler(async (req, res) => {
  const user = await userService.getProfile(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profil pengguna berhasil diambil',
    data: user,
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const updatedUser = await userService.updateProfile(req.user.id, req.body, req.file);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profil pengguna berhasil diperbarui',
    data: updatedUser,
  });
});

module.exports = {
  getProfile,
  updateProfile,
};
