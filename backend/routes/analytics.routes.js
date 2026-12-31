import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  analyticsRangeQuerySchema,
  analyticsTrendsQuerySchema,
} from '../validators/analytics.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', validate(analyticsRangeQuerySchema, 'query'), analyticsController.overview);
router.get('/top-songs', validate(analyticsRangeQuerySchema, 'query'), analyticsController.topSongs);
router.get('/top-artists', validate(analyticsRangeQuerySchema, 'query'), analyticsController.topArtists);
router.get('/genres', validate(analyticsRangeQuerySchema, 'query'), analyticsController.genres);
router.get('/trends', validate(analyticsTrendsQuerySchema, 'query'), analyticsController.trends);

export default router;
