import { Router } from 'express';
import * as notificationController from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { z } from 'zod';
import { objectIdSchema } from '../validators/common.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', notificationController.list);
router.get('/unread-count', notificationController.unreadCount);
router.patch('/read-all', notificationController.markAllRead);
router.patch(
  '/:id/read',
  validate(z.object({ id: objectIdSchema }), 'params'),
  notificationController.markRead
);

export default router;
