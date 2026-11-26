const { testConnection } = require('../config/database');

const checkDatabase = async () => {
  return testConnection();
};

module.exports = {
  checkDatabase,
};
