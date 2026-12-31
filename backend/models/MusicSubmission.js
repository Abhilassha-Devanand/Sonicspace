import mongoose from 'mongoose';

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [
        'draft',
        'pending_review',
        'under_review',
        'changes_requested',
        'approved',
        'rejected',
        'removed',
      ],
      required: true,
    },
    reason: { type: String, default: '', maxlength: 1000 },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const licensingDeclarationSchema = new mongoose.Schema(
  {
    confirmedOriginalOrLicensed: { type: Boolean, required: true, default: false },
    licenseType: {
      type: String,
      enum: ['original_copyright', 'cc_by_4', 'cc_by_nc_4', 'royalty_free_licensed', 'other_permission'],
      default: 'original_copyright',
    },
    rightsHolder: { type: String, trim: true, maxlength: 160, default: '' },
    attribution: { type: String, trim: true, maxlength: 400, default: '' },
    acceptedAt: { type: Date, default: null },
  },
  { _id: false }
);

const musicSubmissionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    songTitle: { type: String, required: true, trim: true, maxlength: 160 },
    artistName: { type: String, required: true, trim: true, maxlength: 100 },
    albumName: { type: String, trim: true, maxlength: 140, default: '' },
    genre: { type: String, required: true, lowercase: true, trim: true, maxlength: 50 },
    releaseDate: { type: Date, default: null },
    description: { type: String, trim: true, maxlength: 1500, default: '' },
    artistBio: { type: String, trim: true, maxlength: 1500, default: '' },
    audioUrl: { type: String, default: '' },
    audioPublicId: { type: String, default: '', select: false },
    audioFormat: { type: String, default: '' },
    audioSizeBytes: { type: Number, default: 0, min: 0 },
    artworkUrl: { type: String, default: '' },
    artworkPublicId: { type: String, default: '', select: false },
    duration: { type: Number, default: 0, min: 0, max: 3600 },
    licensingDeclaration: {
      type: licensingDeclarationSchema,
      default: () => ({}),
    },
    submissionStatus: {
      type: String,
      enum: [
        'draft',
        'pending_review',
        'under_review',
        'changes_requested',
        'approved',
        'rejected',
        'removed',
      ],
      default: 'pending_review',
    },
    reviewReason: { type: String, trim: true, maxlength: 1000, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    submittedAt: { type: Date, default: null },
    reviewedAt: { type: Date, default: null },
    duplicateKey: { type: String, required: true },
    statusHistory: { type: [statusHistorySchema], default: [] },
    publishedSong: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', default: null },
    communityArtist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommunityArtist',
      default: null,
    },
    communityAlbum: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommunityAlbum',
      default: null,
    },
  },
  { timestamps: true }
);

musicSubmissionSchema.statics.buildDuplicateKey = function buildDuplicateKey(
  userId,
  songTitle,
  artistName
) {
  const norm = (val) => String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${String(userId)}:${norm(songTitle)}:${norm(artistName)}`;
};

musicSubmissionSchema.index({ userId: 1, createdAt: -1 });
musicSubmissionSchema.index({ submissionStatus: 1, submittedAt: -1 });
musicSubmissionSchema.index(
  { duplicateKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      submissionStatus: { $in: ['pending_review', 'under_review', 'approved'] },
    },
  }
);
musicSubmissionSchema.index({ songTitle: 'text', artistName: 'text', genre: 'text' });

export default mongoose.model('MusicSubmission', musicSubmissionSchema);
