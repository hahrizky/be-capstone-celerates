const sendSuccess = (
  res,
  { statusCode = 200, message = 'Berhasil', data = undefined, meta = null } = {}
) => {
  const payload = {
    success: true,
    message,
  };

  if (data !== undefined) {
    payload.data = data;
  }

  if (meta !== null) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
};

const sendCreated = (res, { message = 'Data berhasil dibuat', data = undefined } = {}) =>
  sendSuccess(res, { statusCode: 201, message, data });

module.exports = {
  sendSuccess,
  sendCreated,
};
