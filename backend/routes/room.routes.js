import { Router } from 'express';
import * as roomController from '../controllers/room.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  addQueueItemSchema,
  createRoomSchema,
  joinRoomSchema,
  participantRoleParamSchema,
  queueItemParamSchema,
  roomCodeParamSchema,
  roomIdParamSchema,
  updateParticipantRoleSchema,
  updateRoomSettingsSchema,
} from '../validators/room.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', roomController.list);
router.post('/', validate(createRoomSchema), roomController.create);
router.get('/code/:roomCode', validate(roomCodeParamSchema, 'params'), roomController.getByCode);
router.post('/join', validate(joinRoomSchema), roomController.join);
router.get('/:roomId', validate(roomIdParamSchema, 'params'), roomController.getSnapshot);
router.patch(
  '/:roomId/settings',
  validate(roomIdParamSchema, 'params'),
  validate(updateRoomSettingsSchema),
  roomController.updateSettings
);
router.post('/:roomId/leave', validate(roomIdParamSchema, 'params'), roomController.leave);
router.delete('/:roomId', validate(roomIdParamSchema, 'params'), roomController.remove);
router.get('/:roomId/messages', validate(roomIdParamSchema, 'params'), roomController.getMessages);
router.post(
  '/:roomId/queue',
  validate(roomIdParamSchema, 'params'),
  validate(addQueueItemSchema),
  roomController.addToQueue
);
router.delete(
  '/:roomId/queue/:queueItemId',
  validate(queueItemParamSchema, 'params'),
  roomController.removeFromQueue
);
router.post(
  '/:roomId/queue/:queueItemId/approve',
  validate(queueItemParamSchema, 'params'),
  roomController.approveQueue
);
router.post(
  '/:roomId/participants/:userId/role',
  validate(participantRoleParamSchema, 'params'),
  validate(updateParticipantRoleSchema),
  roomController.updateRole
);

export default router;
