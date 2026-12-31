import { Router } from 'express';
import { search } from '../controllers/music.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { searchQuerySchema } from '../validators/music.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', validate(searchQuerySchema, 'query'), search);

export default router;
