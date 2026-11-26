const messageRepository = require('../repositories/message.repository');
const { NotFoundError } = require('../utils/appError');

const submitContactMessage = async ({ nama, email, pesan }) => {
  return messageRepository.createMessage({ nama, email, pesan });
};

const getAdminMessages = async (filters) => {
  const { page = 1, limit = 10 } = filters;
  const { items, total } = await messageRepository.findAllMessages(filters);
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

const archiveMessage = async (id, isArchived = true) => {
  const updated = await messageRepository.updateArchiveStatus(id, isArchived);
  if (!updated) {
    throw NotFoundError('Pesan kontak tidak ditemukan.');
  }
  return updated;
};

module.exports = {
  submitContactMessage,
  getAdminMessages,
  archiveMessage,
};
