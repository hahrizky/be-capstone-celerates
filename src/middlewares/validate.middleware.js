const { ZodError } = require('zod');
const { BadRequestError } = require('../utils/appError');

/**
 * Middleware validasi input berbasis Zod untuk body, query, dan params.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
const validate = (schemas = {}) => (req, _res, next) => {
  try {
    if (schemas.params) {
      req.params = schemas.params.parse(req.params);
    }

    if (schemas.query) {
      const parsedQuery = schemas.query.parse(req.query);
      Object.defineProperty(req, 'query', {
        value: parsedQuery,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }

    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }

    return next();
  } catch (err) {
    if (err instanceof ZodError) {
      const details = err.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      return next(BadRequestError('Validasi input gagal', details));
    }

    return next(err);
  }
};

module.exports = validate;
