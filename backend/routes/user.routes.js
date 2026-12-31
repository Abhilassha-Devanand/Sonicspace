import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { handleAvatarUpload } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  changePasswordSchema,
  searchUsersQuerySchema,
  updateProfileSchema,
  userIdParamSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/search', validate(searchUsersQuerySchema, 'query'), userController.search);
router.patch('/me', validate(updateProfileSchema), userController.patchMe);
router.patch('/me/avatar', handleAvatarUpload, userController.patchAvatar);
router.patch('/me/password', validate(changePasswordSchema), userController.patchPassword);
router.get('/:userId', validate(userIdParamSchema, 'params'), userController.getProfile);

export default router;
