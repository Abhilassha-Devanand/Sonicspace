import mongoose from 'mongoose';

const artistSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    bio: { type: String, default: '', maxlength: 1500 },
    imageUrl: { type: String, required: true },
    genres: [{ type: String, lowercase: true, trim: true }],
    monthlyListeners: { type: Number, default: 0, min: 0 },
    followersCount: { type: Number, default: 0, min: 0 },
    verified: { type: Boolean, default: false },
    isCommunity: { type: Boolean, default: false },
    communityArtistRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommunityArtist',
      default: null,
    },
  },
  { timestamps: true }
);

artistSchema.index({ genres: 1 });
artistSchema.index({ name: 'text', genres: 'text' });

export default mongoose.model('Artist', artistSchema);
