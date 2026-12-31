import { ApiError } from '../utils/ApiError.js';

/**
 * Ensures the authenticated user possesses one of the allowed backend-verified roles.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.', 'AUTH_TOKEN_MISSING'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          'You do not have the required role to perform this action.',
          'ROLE_FORBIDDEN'
        )
      );
    }
    return next();
  };
}
