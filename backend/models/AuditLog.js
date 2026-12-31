import mongoose from 'mongoose';

/**
 * Immutable administrative audit trail stored in MongoDB Atlas.
 * Never store passwords, raw tokens, MFA secrets, or sensitive credentials in metadata.
 */
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: {
      type: String,
      enum: ['user', 'admin', 'super_admin'],
      required: true,
    },
    action: { type: String, required: true, trim: true, maxlength: 100 },
    targetResource: { type: String, required: true, trim: true, maxlength: 60 },
    targetResourceId: { type: String, default: '' },
    status: { type: String, enum: ['success', 'failure'], default: 'success' },
    reason: { type: String, trim: true, maxlength: 1000, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ targetResource: 1, targetResourceId: 1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
