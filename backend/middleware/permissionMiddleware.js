import { hasPermission } from '../config/permissions.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Ensures the authenticated user holds EVERY required permission identifier.
 * Permissions are resolved strictly from the DB user record, never frontend payloads.
 */
export function requirePermission(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.', 'AUTH_TOKEN_MISSING'));
    }

    const missing = requiredPermissions.filter((perm) => !hasPermission(req.user, perm));
    if (missing.length > 0) {
      return next(
        ApiError.forbidden(
          `Missing required permission: ${missing.join(', ')}`,
          'PERMISSION_DENIED'
        )
      );
    }

    return next();
  };
}

/**
 * Ensures the authenticated user holds AT LEAST ONE of the provided permissions.
 */
export function requireAnyPermission(...permissions) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.', 'AUTH_TOKEN_MISSING'));
    }

    const allowed = permissions.some((perm) => hasPermission(req.user, perm));
    if (!allowed) {
      return next(
        ApiError.forbidden('You do not have permission to access this resource.', 'PERMISSION_DENIED')
      );
    }

    return next();
  };
}
