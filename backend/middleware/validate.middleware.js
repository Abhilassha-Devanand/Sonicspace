import { ApiError } from '../utils/ApiError.js';

/**
 * Validates Express req.body / req.query / req.params against a Zod schema.
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', 'VALIDATION_ERROR', errors));
    }
    req[source] = result.data;
    return next();
  };
}
