const { query, withTransaction } = require('../config/database');

/**
 * Memastikan nama kolom sorting berasal dari whitelist yang aman
 * untuk mencegah SQL Injection pada klausa ORDER BY.
 */
const sanitizeSortColumn = (column, allowedColumns, defaultColumn = 'created_at') => {
  if (typeof column === 'string' && allowedColumns.includes(column)) {
    return column;
  }
  return defaultColumn;
};

/**
 * Memastikan arah sorting hanya ASC atau DESC.
 */
const sanitizeSortOrder = (order, defaultOrder = 'DESC') => {
  if (typeof order === 'string') {
    const normalized = order.trim().toUpperCase();
    if (normalized === 'ASC' || normalized === 'DESC') {
      return normalized;
    }
  }
  return defaultOrder;
};

module.exports = {
  query,
  withTransaction,
  sanitizeSortColumn,
  sanitizeSortOrder,
};
