import { Router } from 'express';
import * as musicController from '../controllers/music.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { albumIdParamSchema } from '../validators/music.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', musicController.listAlbums);
router.get('/:albumId', validate(albumIdParamSchema, 'params'), musicController.getAlbum);
router.post(
  '/:albumId/save',
  validate(albumIdParamSchema, 'params'),
  musicController.toggleSaveAlbum
);

export default router;
