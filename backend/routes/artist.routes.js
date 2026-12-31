import { Router } from 'express';
import * as musicController from '../controllers/music.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { artistIdParamSchema } from '../validators/music.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', musicController.listArtists);
router.get('/:artistId', validate(artistIdParamSchema, 'params'), musicController.getArtist);
router.post(
  '/:artistId/follow',
  validate(artistIdParamSchema, 'params'),
  musicController.toggleFollowArtist
);

export default router;
