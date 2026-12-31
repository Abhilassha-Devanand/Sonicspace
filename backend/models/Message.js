import mongoose from 'mongoose';

const readReceiptSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    readAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      default: null,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ListeningRoom',
      default: null,
    },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    clientMessageId: { type: String, default: undefined },
    type: {
      type: String,
      enum: ['text', 'song', 'playlist', 'system'],
      default: 'text',
    },
    content: { type: String, default: '', maxlength: 2000, trim: true },
    sharedSong: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', default: null },
    sharedPlaylist: { type: mongoose.Schema.Types.ObjectId, ref: 'Playlist', default: null },
    readBy: { type: [readReceiptSchema], default: [] },
  },
  { timestamps: true }
);

messageSchema.pre('validate', function ensureSingleTarget(next) {
  const hasConv = Boolean(this.conversation);
  const hasRoom = Boolean(this.room);
  if (hasConv === hasRoom) {
    return next(
      new Error('Message must belong to either a conversation OR a listening room, not both or neither.')
    );
  }
  next();
});

messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.index({ room: 1, createdAt: -1 });
messageSchema.index({ sender: 1, clientMessageId: 1 }, { unique: true, sparse: true });

export default mongoose.model('Message', messageSchema);
