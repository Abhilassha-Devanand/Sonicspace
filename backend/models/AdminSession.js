import mongoose from 'mongoose';

const adminSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    tokenFamilyId: { type: String, required: true, index: true },
    roleAtIssue: {
      type: String,
      enum: ['admin', 'super_admin'],
      required: true,
    },
    mfaVerified: { type: Boolean, default: false },
    userAgent: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
    lastUsedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

adminSessionSchema.index({ user: 1, revokedAt: 1, expiresAt: -1 });

export default mongoose.model('AdminSession', adminSessionSchema);
