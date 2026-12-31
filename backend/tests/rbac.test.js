import { describe, it, expect } from 'vitest';
import {
  ROLES,
  PERMISSIONS,
  hasPermission,
  getEffectivePermissions,
} from '../config/permissions.js';
import { generateTotpSecret, generateTotpCode, verifyTotpCode } from '../utils/totp.js';
import { requirePermission } from '../middleware/permissionMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

describe('RBAC Permissions, Middleware & TOTP MFA (3-Role Model)', () => {
  it('enforces strict role-to-permission hierarchy across user, admin, super_admin', () => {
    const user = { role: ROLES.USER };
    const admin = { role: ROLES.ADMIN };
    const superAdmin = { role: ROLES.SUPER_ADMIN };

    expect(hasPermission(user, PERMISSIONS.SUBMISSION_APPROVE)).toBe(false);
    expect(hasPermission(user, PERMISSIONS.USERS_READ)).toBe(false);

    // Admin holds full platform & moderation control (except super-admin settings/admin management)
    expect(hasPermission(admin, PERMISSIONS.SUBMISSION_READ)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.SUBMISSION_APPROVE)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.REPORTS_RESOLVE)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.USERS_SUSPEND)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.ADMINS_MANAGE)).toBe(false);
    expect(hasPermission(admin, PERMISSIONS.SETTINGS_MANAGE)).toBe(false);

    // Super Admin holds all permissions
    expect(hasPermission(superAdmin, PERMISSIONS.ADMINS_MANAGE)).toBe(true);
    expect(hasPermission(superAdmin, PERMISSIONS.SETTINGS_MANAGE)).toBe(true);
    expect(getEffectivePermissions(superAdmin)).toHaveLength(Object.keys(PERMISSIONS).length);
  });

  it('blocks unauthorized users in requirePermission & requireRole middleware', () => {
    const req = { user: { role: ROLES.ADMIN } };
    let capturedErr = null;
    requirePermission(PERMISSIONS.ADMINS_MANAGE)(req, {}, (err) => {
      capturedErr = err;
    });
    expect(capturedErr?.statusCode).toBe(403);
    expect(capturedErr?.code).toBe('PERMISSION_DENIED');

    let roleErr = null;
    requireRole(ROLES.SUPER_ADMIN)(req, {}, (err) => {
      roleErr = err;
    });
    expect(roleErr?.statusCode).toBe(403);
    expect(roleErr?.code).toBe('ROLE_FORBIDDEN');
  });

  it('generates and verifies RFC 6238 TOTP codes with constant-time comparison', () => {
    const secret = generateTotpSecret(20);
    const now = Date.now();
    const validCode = generateTotpCode(secret, now);
    expect(validCode).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, validCode, { nowMs: now })).toBe(true);
    expect(verifyTotpCode(secret, '000000', { nowMs: now })).toBe(validCode === '000000');
    expect(verifyTotpCode(secret, 'abcdef', { nowMs: now })).toBe(false);
  });
});
