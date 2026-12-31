import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    userAgent: { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [24, 'Username must be at most 24 characters'],
      match: [/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores'],
    },
    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      minlength: [1, 'Display name cannot be empty'],
      maxlength: [50, 'Display name must be at most 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    avatarUrl: { type: String, default: '' },
    avatarPublicId: { type: String, default: '', select: false },
    bio: { type: String, default: '', maxlength: [280, 'Bio must be at most 280 characters'] },
    friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    favoriteSongs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Song' }],
    savedAlbums: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Album' }],
    followedArtists: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Artist' }],
    privacy: {
      showActivity: { type: Boolean, default: true },
      allowFriendRequests: { type: Boolean, default: true },
      showAnalytics: { type: Boolean, default: true },
    },
    presence: {
      isOnline: { type: Boolean, default: false },
      lastActiveAt: { type: Date, default: Date.now },
      currentSong: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', default: null },
      currentRoom: { type: mongoose.Schema.Types.ObjectId, ref: 'ListeningRoom', default: null },
      activityUpdatedAt: { type: Date, default: null },
    },
    refreshTokens: {
      type: [refreshTokenSchema],
      default: [],
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin', 'super_admin'],
      default: 'user',
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
    },
    suspensionReason: { type: String, default: '', maxlength: 500 },
    suspendedAt: { type: Date, default: null },
    suspendedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    permissions: { type: [String], default: [] },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String, default: '', select: false },
    passwordResetTokenHash: { type: String, default: '', select: false },
    passwordResetExpiresAt: { type: Date, default: null, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.refreshTokens;
        delete ret.avatarPublicId;
        delete ret.mfaSecret;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, accountStatus: 1 });

userSchema.index({ friends: 1 });
userSchema.index({ 'presence.isOnline': 1 });
userSchema.index({ username: 'text', displayName: 'text' });

export default mongoose.model('User', userSchema);
