import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: [
        'submission_received',
        'submission_under_review',
        'submission_approved',
        'submission_rejected',
        'changes_requested',
        'track_removed',
        'admin_new_submission',
        'track_reported',
        'staff_invitation',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 600 },
    link: { type: String, default: '' },
    relatedSubmission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicSubmission',
      default: null,
    },
    relatedSong: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', default: null },
    read: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
