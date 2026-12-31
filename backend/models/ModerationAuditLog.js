import mongoose from 'mongoose';

const moderationAuditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: {
      type: String,
      enum: [
        'submission_under_review',
        'submission_approved',
        'submission_rejected',
        'changes_requested',
        'track_removed',
        'report_updated',
        'takedown_executed',
      ],
      required: true,
    },
    submission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicSubmission',
      default: null,
    },
    song: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', default: null },
    report: { type: mongoose.Schema.Types.ObjectId, ref: 'ContentReport', default: null },
    previousStatus: { type: String, default: '' },
    nextStatus: { type: String, default: '' },
    reason: { type: String, trim: true, maxlength: 1000, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

moderationAuditLogSchema.index({ createdAt: -1 });
moderationAuditLogSchema.index({ submission: 1, createdAt: -1 });

export default mongoose.model('ModerationAuditLog', moderationAuditLogSchema);
