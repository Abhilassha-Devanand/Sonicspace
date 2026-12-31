import { Router } from 'express';
import * as playlistController from '../controllers/playlist.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  addTrackSchema,
  createPlaylistSchema,
  playlistIdParamSchema,
  playlistTrackParamSchema,
  reorderTracksSchema,
  updatePlaylistSchema,
} from '../validators/playlist.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/me', playlistController.myPlaylists);
router.get('/discover', playlistController.discover);
router.post('/', validate(createPlaylistSchema), playlistController.create);
router.get('/:playlistId', validate(playlistIdParamSchema, 'params'), playlistController.getOne);
router.patch(
  '/:playlistId',
  validate(playlistIdParamSchema, 'params'),
  validate(updatePlaylistSchema),
  playlistController.update
);
router.delete('/:playlistId', validate(playlistIdParamSchema, 'params'), playlistController.remove);
router.post(
  '/:playlistId/tracks',
  validate(playlistIdParamSchema, 'params'),
  validate(addTrackSchema),
  playlistController.addTrack
);
router.delete(
  '/:playlistId/tracks/:songId',
  validate(playlistTrackParamSchema, 'params'),
  playlistController.removeTrack
);
router.patch(
  '/:playlistId/reorder',
  validate(playlistIdParamSchema, 'params'),
  validate(reorderTracksSchema),
  playlistController.reorder
);

export default router;
