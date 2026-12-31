import { Router } from 'express';
import { z } from 'zod';
import * as adminController from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requirePermission, requireAnyPermission } from '../middleware/permissionMiddleware.js';
import { PERMISSIONS } from '../config/permissions.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '../validators/common.validator.js';
import {
  adminListSubmissionsQuerySchema,
  adminReviewSubmissionSchema,
  adminUpdateReportSchema,
  reportIdParamSchema,
  submissionIdParamSchema,
} from '../validators/community.validator.js';

const router = Router();

const idParamSchema = z.object({ id: objectIdSchema });
const statusBodySchema = z.object({
  accountStatus: z.enum(['active', 'suspended']),
  reason: z.string().trim().max(500).optional().default(''),
});
const inviteAdminSchema = z.object({
  email: z.string().trim().toLowerCase().email('Provide a valid email address.'),
  role: z.enum(['admin', 'super_admin']).optional().default('admin'),
});
const updateRoleSchema = z.object({
  role: z.enum(['user', 'admin', 'super_admin']),
  reason: z.string().trim().max(500).optional().default(''),
});
const songStatusSchema = z.object({
  publicationStatus: z.enum(['published', 'removed']),
  reason: z.string().trim().max(500).optional().default(''),
});

// Require valid active JWT on EVERY admin route
router.use(requireAuth);

// Dashboard (accessible to moderators, admins, super_admins)
router.get(
  '/dashboard',
  requireAnyPermission(PERMISSIONS.SUBMISSION_READ, PERMISSIONS.USERS_READ, PERMISSIONS.ANALYTICS_READ),
  adminController.dashboard
);
router.get(
  '/overview',
  requireAnyPermission(PERMISSIONS.SUBMISSION_READ, PERMISSIONS.USERS_READ, PERMISSIONS.ANALYTICS_READ),
  adminController.overview
);

// Community Submissions & Moderation
router.get(
  '/submissions',
  requirePermission(PERMISSIONS.SUBMISSION_READ),
  validate(adminListSubmissionsQuerySchema, 'query'),
  adminController.listSubmissions
);
router.get(
  '/submissions/:id',
  requirePermission(PERMISSIONS.SUBMISSION_READ),
  validate(submissionIdParamSchema, 'params'),
  adminController.getSubmission
);
router.patch(
  '/submissions/:id/review',
  requirePermission(PERMISSIONS.SUBMISSION_REVIEW),
  validate(submissionIdParamSchema, 'params'),
  validate(adminReviewSubmissionSchema),
  adminController.reviewSubmission
);

// Reported Content
router.get(
  '/reports',
  requirePermission(PERMISSIONS.REPORTS_READ),
  adminController.listReports
);
router.patch(
  '/reports/:reportId',
  requirePermission(PERMISSIONS.REPORTS_RESOLVE),
  validate(reportIdParamSchema, 'params'),
  validate(adminUpdateReportSchema),
  adminController.updateReport
);

// Users Management (admin & super_admin)
router.get('/users', requirePermission(PERMISSIONS.USERS_READ), adminController.listUsers);
router.patch(
  '/users/:id/status',
  requirePermission(PERMISSIONS.USERS_SUSPEND),
  validate(idParamSchema, 'params'),
  validate(statusBodySchema),
  adminController.updateUserStatus
);

// Administrator Management (SUPER_ADMIN ONLY)
router.get(
  '/administrators',
  requirePermission(PERMISSIONS.ADMINS_MANAGE),
  adminController.listAdministrators
);
router.post(
  '/administrators/invite',
  requirePermission(PERMISSIONS.ADMINS_MANAGE),
  validate(inviteAdminSchema),
  adminController.inviteAdministrator
);
router.patch(
  '/administrators/:id/role',
  requirePermission(PERMISSIONS.ADMINS_MANAGE),
  validate(idParamSchema, 'params'),
  validate(updateRoleSchema),
  adminController.updateAdministratorRole
);
router.patch(
  '/administrators/:id/status',
  requirePermission(PERMISSIONS.ADMINS_MANAGE),
  validate(idParamSchema, 'params'),
  validate(statusBodySchema),
  adminController.updateAdministratorStatus
);
router.delete(
  '/invitations/:id',
  requirePermission(PERMISSIONS.ADMINS_MANAGE),
  validate(idParamSchema, 'params'),
  adminController.revokeInvitation
);

// Music, Albums & Artists Management
router.get('/music', requirePermission(PERMISSIONS.MUSIC_UPDATE), adminController.listMusic);
router.patch(
  '/music/:id/status',
  requirePermission(PERMISSIONS.MUSIC_DELETE),
  validate(idParamSchema, 'params'),
  validate(songStatusSchema),
  adminController.updateSongStatus
);
router.get('/albums', requirePermission(PERMISSIONS.MUSIC_UPDATE), adminController.listAlbums);
router.get('/artists', requirePermission(PERMISSIONS.MUSIC_UPDATE), adminController.listArtists);
router.patch(
  '/artists/:id/verify',
  requirePermission(PERMISSIONS.MUSIC_UPDATE),
  validate(idParamSchema, 'params'),
  adminController.verifyArtist
);

// Platform Analytics, Immutable Audit Logs & Settings
router.get(
  '/analytics',
  requirePermission(PERMISSIONS.ANALYTICS_READ),
  adminController.analytics
);
router.get(
  '/audit-logs',
  requirePermission(PERMISSIONS.AUDIT_READ),
  adminController.auditLogs
);
router.get(
  '/settings',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  adminController.getSettings
);
router.patch(
  '/settings',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  adminController.updateSettings
);

export default router;
