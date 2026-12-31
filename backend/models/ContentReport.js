import mongoose from 'mongoose';

const contentReportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    song: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', required: true },
    submission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicSubmission',
      default: null,
    },
    reason: {
      type: String,
      enum: ['copyright', 'unauthorized_upload', 'inappropriate', 'spam', 'other'],
      required: true,
    },
    details: { type: String, trim: true, maxlength: 1000, default: '' },
    status: {
      type: String,
      enum: ['open', 'reviewing', 'resolved', 'dismissed'],
      default: 'open',
    },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolutionNote: { type: String, trim: true, maxlength: 1000, default: '' },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

contentReportSchema.index({ status: 1, createdAt: -1 });
contentReportSchema.index({ song: 1, reporter: 1, status: 1 });

export default mongoose.model('ContentReport', contentReportSchema);
