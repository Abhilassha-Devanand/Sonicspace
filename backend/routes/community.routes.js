import { Router } from 'express';
import * as communityController from '../controllers/community.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { handleCommunityUpload } from '../middleware/upload.middleware.js';
import { uploadLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  albumIdParamSchema,
  artistIdParamSchema,
  createSubmissionBodySchema,
  listCommunityTracksQuerySchema,
  listMySubmissionsQuerySchema,
  reportTrackSchema,
  submissionIdParamSchema,
  trackIdParamSchema,
  updateSubmissionBodySchema,
} from '../validators/community.validator.js';

const router = Router();

router.use(requireAuth);

// Storage status for UI guidance
router.get('/storage-status', communityController.storageStatus);

// Submissions (authenticated creator studio)
router.post(
  '/submissions',
  uploadLimiter,
  handleCommunityUpload,
  validate(createSubmissionBodySchema),
  communityController.createSubmission
);
router.get(
  '/submissions/my',
  validate(listMySubmissionsQuerySchema, 'query'),
  communityController.listMySubmissions
);
router.get(
  '/submissions/:id',
  validate(submissionIdParamSchema, 'params'),
  communityController.getSubmission
);
router.patch(
  '/submissions/:id',
  uploadLimiter,
  validate(submissionIdParamSchema, 'params'),
  handleCommunityUpload,
  validate(updateSubmissionBodySchema),
  communityController.updateSubmission
);
router.delete(
  '/submissions/:id',
  validate(submissionIdParamSchema, 'params'),
  communityController.deleteSubmission
);

// Public approved community catalogue
router.get(
  '/tracks',
  validate(listCommunityTracksQuerySchema, 'query'),
  communityController.listTracks
);
router.get('/artists', communityController.listArtists);
router.get('/artists/:id', validate(artistIdParamSchema, 'params'), communityController.getArtist);
router.get('/albums', communityController.listAlbums);
router.get('/albums/:id', validate(albumIdParamSchema, 'params'), communityController.getAlbum);

// Reporting / copyright takedown flagging
router.post(
  '/tracks/:id/report',
  validate(trackIdParamSchema, 'params'),
  validate(reportTrackSchema),
  communityController.reportTrack
);

export default router;
