/**
 * Centralized RBAC role hierarchy and permission identifiers for SonicSpace.
 * Streamlined 3-role model: user, admin, super_admin.
 */
export const ROLES = Object.freeze({
  USER: 'user',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
});

export const STAFF_ROLES = Object.freeze([ROLES.ADMIN, ROLES.SUPER_ADMIN]);

export const PERMISSIONS = Object.freeze({
  MUSIC_READ: 'music.read',
  MUSIC_CREATE: 'music.create',
  MUSIC_UPDATE: 'music.update',
  MUSIC_DELETE: 'music.delete',
  SUBMISSION_READ: 'submission.read',
  SUBMISSION_REVIEW: 'submission.review',
  SUBMISSION_APPROVE: 'submission.approve',
  SUBMISSION_REJECT: 'submission.reject',
  REPORTS_READ: 'reports.read',
  REPORTS_RESOLVE: 'reports.resolve',
  USERS_READ: 'users.read',
  USERS_SUSPEND: 'users.suspend',
  USERS_MANAGE: 'users.manage',
  ADMINS_MANAGE: 'admins.manage',
  ANALYTICS_READ: 'analytics.read',
  AUDIT_READ: 'audit.read',
  SETTINGS_MANAGE: 'settings.manage',
});

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.USER]: [PERMISSIONS.MUSIC_READ],
  [ROLES.ADMIN]: [
    PERMISSIONS.MUSIC_READ,
    PERMISSIONS.MUSIC_CREATE,
    PERMISSIONS.MUSIC_UPDATE,
    PERMISSIONS.MUSIC_DELETE,
    PERMISSIONS.SUBMISSION_READ,
    PERMISSIONS.SUBMISSION_REVIEW,
    PERMISSIONS.SUBMISSION_APPROVE,
    PERMISSIONS.SUBMISSION_REJECT,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.REPORTS_RESOLVE,
    PERMISSIONS.USERS_READ,
    PERMISSIONS.USERS_SUSPEND,
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.AUDIT_READ,
  ],
  [ROLES.SUPER_ADMIN]: Object.values(PERMISSIONS),
});

export function getEffectivePermissions(user) {
  if (!user) return [];
  const base = ROLE_PERMISSIONS[user.role] || ROLE_PERMISSIONS[ROLES.USER];
  const extras = Array.isArray(user.permissions) ? user.permissions : [];
  return [...new Set([...base, ...extras])];
}

export function hasPermission(user, permission) {
  return getEffectivePermissions(user).includes(permission);
}

export function isStaffRole(role) {
  return STAFF_ROLES.includes(role);
}
