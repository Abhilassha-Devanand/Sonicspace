import mongoose from 'mongoose';

const friendRequestSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pairKey: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled'],
      default: 'pending',
    },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

friendRequestSchema.statics.buildPairKey = function buildPairKey(userA, userB) {
  return [String(userA), String(userB)].sort().join(':');
};

friendRequestSchema.index(
  { pairKey: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);
friendRequestSchema.index({ receiver: 1, status: 1, createdAt: -1 });
friendRequestSchema.index({ sender: 1, status: 1, createdAt: -1 });

export default mongoose.model('FriendRequest', friendRequestSchema);
