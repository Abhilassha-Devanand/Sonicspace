import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const SUBMISSION_STATUSES = [
  'draft',
  'pending_review',
  'under_review',
  'changes_requested',
  'approved',
  'rejected',
  'removed',
];

export const LICENSE_TYPES = [
  'original_copyright',
  'cc_by_4',
  'cc_by_nc_4',
  'royalty_free_licensed',
  'other_permission',
];

export const REPORT_REASONS = [
  'copyright',
  'unauthorized_upload',
  'inappropriate',
  'spam',
  'other',
];

export const submissionIdParamSchema = z.object({ id: objectIdSchema });
export const trackIdParamSchema = z.object({ id: objectIdSchema });
export const artistIdParamSchema = z.object({ id: objectIdSchema });
export const albumIdParamSchema = z.object({ id: objectIdSchema });
export const reportIdParamSchema = z.object({ reportId: objectIdSchema });

const booleanFromForm = z.preprocess((val) => {
  if (typeof val === 'boolean') return val;
  if (val === 'true' || val === '1') return true;
  if (val === 'false' || val === '0' || val === '' || val === undefined) return false;
  return val;
}, z.boolean());

export const createSubmissionBodySchema = z.object({
  songTitle: z.string().trim().min(1, 'Song title is required.').max(160),
  artistName: z.string().trim().min(1, 'Artist name is required.').max(100),
  albumName: z.string().trim().max(140).optional().default(''),
  genre: z.string().trim().toLowerCase().min(1, 'Genre is required.').max(50),
  releaseDate: z.string().trim().optional().default(''),
  description: z.string().trim().max(1500).optional().default(''),
  artistBio: z.string().trim().max(1500).optional().default(''),
  duration: z.coerce.number().min(0).max(3600).optional().default(0),
  action: z.enum(['draft', 'submit']).optional().default('submit'),
  confirmedOriginalOrLicensed: booleanFromForm.optional().default(false),
  licenseType: z.enum(LICENSE_TYPES).optional().default('original_copyright'),
  rightsHolder: z.string().trim().max(160).optional().default(''),
  attribution: z.string().trim().max(400).optional().default(''),
  // Optional pre-uploaded URLs (supported only when client uploads directly to configured HTTPS storage)
  audioUrl: z.string().url().optional(),
  artworkUrl: z.string().url().optional(),
});

export const updateSubmissionBodySchema = z.object({
  songTitle: z.string().trim().min(1).max(160).optional(),
  artistName: z.string().trim().min(1).max(100).optional(),
  albumName: z.string().trim().max(140).optional(),
  genre: z.string().trim().toLowerCase().min(1).max(50).optional(),
  releaseDate: z.string().trim().optional(),
  description: z.string().trim().max(1500).optional(),
  artistBio: z.string().trim().max(1500).optional(),
  duration: z.coerce.number().min(0).max(3600).optional(),
  action: z.enum(['save', 'submit']).optional().default('save'),
  confirmedOriginalOrLicensed: booleanFromForm.optional(),
  licenseType: z.enum(LICENSE_TYPES).optional(),
  rightsHolder: z.string().trim().max(160).optional(),
  attribution: z.string().trim().max(400).optional(),
});

export const listMySubmissionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum([...SUBMISSION_STATUSES, 'all']).optional().default('all'),
});

export const listCommunityTracksQuerySchema = paginationQuerySchema.extend({
  genre: z.string().trim().toLowerCase().optional(),
  q: z.string().trim().max(80).optional(),
  sort: z.enum(['recent', 'trending', 'title']).optional().default('recent'),
});

export const reportTrackSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).optional().default(''),
});

export const adminListSubmissionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum([...SUBMISSION_STATUSES, 'all']).optional().default('all'),
  q: z.string().trim().max(80).optional(),
});

export const adminReviewSubmissionSchema = z.object({
  action: z.enum(['under_review', 'approve', 'reject', 'changes_requested', 'remove']),
  reason: z.string().trim().max(1000).optional().default(''),
  featuredArtist: z.boolean().optional(),
  verifyArtist: z.boolean().optional(),
});

export const adminUpdateReportSchema = z.object({
  status: z.enum(['reviewing', 'resolved', 'dismissed']),
  resolutionNote: z.string().trim().max(1000).optional().default(''),
  takedownSong: z.boolean().optional().default(false),
});
