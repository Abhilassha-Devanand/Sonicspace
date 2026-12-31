import { Router } from 'express';
import * as socialController from '../controllers/social.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  friendIdParamSchema,
  requestIdParamSchema,
  sendFriendRequestSchema,
} from '../validators/social.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/friends', socialController.friends);
router.get('/requests', socialController.requests);
router.post('/requests', validate(sendFriendRequestSchema), socialController.sendRequest);
router.post(
  '/requests/:requestId/accept',
  validate(requestIdParamSchema, 'params'),
  socialController.acceptRequest
);
router.post(
  '/requests/:requestId/reject',
  validate(requestIdParamSchema, 'params'),
  socialController.rejectRequest
);
router.delete(
  '/requests/:requestId',
  validate(requestIdParamSchema, 'params'),
  socialController.cancelRequest
);
router.delete(
  '/friends/:friendId',
  validate(friendIdParamSchema, 'params'),
  socialController.removeFriend
);

export default router;
