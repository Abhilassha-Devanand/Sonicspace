import { Router } from 'express';
import * as chatController from '../controllers/chat.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  conversationIdParamSchema,
  createConversationSchema,
  messagesQuerySchema,
} from '../validators/chat.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/conversations', chatController.listConversations);
router.post('/conversations', validate(createConversationSchema), chatController.createConversation);
router.get(
  '/conversations/:conversationId/messages',
  validate(conversationIdParamSchema, 'params'),
  validate(messagesQuerySchema, 'query'),
  chatController.getMessages
);
router.post(
  '/conversations/:conversationId/read',
  validate(conversationIdParamSchema, 'params'),
  chatController.markRead
);
router.get('/unread-count', chatController.unreadCount);

export default router;
