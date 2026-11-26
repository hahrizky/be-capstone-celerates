const asyncHandler = require('../utils/asyncHandler');
const { sendCreated } = require('../utils/response');
const messageService = require('../services/message.service');

const createContactMessage = asyncHandler(async (req, res) => {
  const message = await messageService.submitContactMessage(req.body);

  return sendCreated(res, {
    message: 'Pesan Anda berhasil dikirim',
    data: message,
  });
});

module.exports = {
  createContactMessage,
};
