import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  acceptInvitationSchema,
  forgotPasswordSchema,
  loginSchema,
  mfaCodeSchema,
  mfaVerifyLoginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/mfa/verify', authLimiter, validate(mfaVerifyLoginSchema), authController.verifyMfa);
router.post('/mfa/setup', requireAuth, authController.mfaSetup);
router.post('/mfa/enable', requireAuth, validate(mfaCodeSchema), authController.mfaEnable);
router.post('/mfa/disable', requireAuth, validate(mfaCodeSchema), authController.mfaDisable);
router.post('/refresh', authLimiter, authController.refresh);
router.post('/logout', authController.logout);
router.post('/logout-all', requireAuth, authController.logoutAll);
router.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);
router.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchema),
  authController.handleResetPassword
);
router.get('/invitations/:token', authLimiter, authController.previewInvite);
router.post(
  '/invitations/accept',
  authLimiter,
  validate(acceptInvitationSchema),
  authController.acceptInvite
);
router.post('/invitations/accept-existing', requireAuth, authController.acceptInviteExisting);
router.post('/invitations/:token/decline', requireAuth, authController.declineInvite);
router.get('/me', requireAuth, authController.me);

export default router;
