import mongoose from 'mongoose';

const communityArtistSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    artistRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', required: true },
    artistName: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    biography: { type: String, default: '', maxlength: 1500 },
    profileImage: { type: String, default: '' },
    genres: [{ type: String, lowercase: true, trim: true }],
    publishedTracks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Song' }],
    isFeatured: { type: Boolean, default: false },
    // Explicit verification flag — community contributors are NOT automatically verified
    isVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

communityArtistSchema.index({ genres: 1 });
communityArtistSchema.index({ isFeatured: 1, updatedAt: -1 });
communityArtistSchema.index({ artistName: 'text', genres: 'text' });

export default mongoose.model('CommunityArtist', communityArtistSchema);
