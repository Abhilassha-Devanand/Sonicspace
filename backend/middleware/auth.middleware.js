import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { getEffectivePermissions } from '../config/permissions.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function getAccessSecret() {
  if (!env.JWT_ACCESS_SECRET) {
    throw new ApiError(500, 'JWT_ACCESS_SECRET is not configured.', 'CONFIG_ERROR');
  }
  return env.JWT_ACCESS_SECRET;
}

export function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
}

/**
 * Verifies the Bearer JWT access token and attaches a lean user object to req.user.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw ApiError.unauthorized('Access token is required.', 'AUTH_TOKEN_MISSING');
  }

  let payload;
  try {
    payload = jwt.verify(token, getAccessSecret());
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Access token expired.', 'TOKEN_EXPIRED');
    }
    throw ApiError.unauthorized('Invalid access token.', 'INVALID_TOKEN');
  }

  if (payload.type !== 'access' || !payload.sub) {
    throw ApiError.unauthorized('Invalid token type.', 'INVALID_TOKEN');
  }

  const user = await User.findById(payload.sub)
    .select(
      '_id username displayName email avatarUrl bio role accountStatus suspensionReason permissions mfaEnabled privacy presence friends'
    )
    .lean();

  if (!user) {
    throw ApiError.unauthorized('User account no longer exists.', 'USER_NOT_FOUND');
  }

  if (user.accountStatus === 'suspended') {
    throw ApiError.forbidden(
      user.suspensionReason
        ? `Account suspended: ${user.suspensionReason}`
        : 'Your account has been suspended by an administrator.',
      'ACCOUNT_SUSPENDED'
    );
  }

  req.user = {
    ...user,
    resolvedPermissions: getEffectivePermissions(user),
  };
  next();
});

/**
 * Enforces administrator authorization strictly against the verified DB user record.
 * Never trusts role claims from request body, query params, or frontend state.
 */
export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(ApiError.unauthorized('Access token is required.', 'AUTH_TOKEN_MISSING'));
  }
  if (!['admin', 'super_admin'].includes(req.user.role)) {
    return next(ApiError.forbidden('Administrator access required.', 'ADMIN_ONLY'));
  }
  return next();
}
