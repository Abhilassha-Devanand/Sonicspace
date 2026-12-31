import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: {
      type: String,
      enum: ['host', 'cohost', 'listener'],
      default: 'listener',
    },
    joinedVia: {
      type: String,
      enum: ['host', 'code', 'lobby', 'direct'],
      default: 'lobby',
    },
    joinedAt: { type: Date, default: Date.now },
    isConnected: { type: Boolean, default: true },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const queueItemSchema = new mongoose.Schema(
  {
    song: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', required: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['approved', 'suggested'],
      default: 'approved',
    },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const playbackStateSchema = new mongoose.Schema(
  {
    currentSong: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', default: null },
    status: {
      type: String,
      enum: ['playing', 'paused', 'stopped'],
      default: 'stopped',
    },
    positionMs: { type: Number, default: 0, min: 0 },
    lastSyncAt: { type: Date, default: Date.now },
    version: { type: Number, default: 0, min: 0 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: false }
);

const listeningRoomSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    description: { type: String, default: '', maxlength: 280 },
    roomCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isPrivate: { type: Boolean, default: false },
    inviteOnly: { type: Boolean, default: false },
    maxParticipants: { type: Number, default: 25, min: 2, max: 100 },
    status: { type: String, enum: ['active', 'ended'], default: 'active' },
    settings: {
      allowParticipantQueueAdd: { type: Boolean, default: true },
      requireApprovalForQueue: { type: Boolean, default: false },
      allowCoHostControl: { type: Boolean, default: true },
      repeatMode: { type: String, enum: ['off', 'all', 'one'], default: 'off' },
    },
    participants: { type: [participantSchema], default: [] },
    playbackState: {
      type: playbackStateSchema,
      default: () => ({
        currentSong: null,
        status: 'stopped',
        positionMs: 0,
        lastSyncAt: new Date(),
        version: 0,
        updatedBy: null,
      }),
    },
    queue: { type: [queueItemSchema], default: [] },
    history: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Song' }],
    emptySince: { type: Date, default: null },
  },
  { timestamps: true }
);

listeningRoomSchema.index({ status: 1, isPrivate: 1, updatedAt: -1 });
listeningRoomSchema.index({ host: 1, status: 1 });
listeningRoomSchema.index({ 'participants.user': 1, status: 1 });

export default mongoose.model('ListeningRoom', listeningRoomSchema);
