import { Router } from 'express';
import * as musicController from '../controllers/music.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  listSongsQuerySchema,
  recordPlaySchema,
  songIdParamSchema,
} from '../validators/music.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate(listSongsQuerySchema, 'query'), musicController.listSongs);
router.get('/trending', musicController.trending);
router.get('/genres', musicController.genres);
router.get('/favorites', musicController.favorites);
router.get('/recently-played', musicController.recentlyPlayed);
router.get('/library', musicController.library);
router.get('/:songId', validate(songIdParamSchema, 'params'), musicController.getSong);
router.post('/:songId/like', validate(songIdParamSchema, 'params'), musicController.toggleLike);
router.post(
  '/:songId/play',
  validate(songIdParamSchema, 'params'),
  validate(recordPlaySchema),
  musicController.recordPlay
);

export default router;
