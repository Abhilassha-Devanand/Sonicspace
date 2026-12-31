import mongoose from 'mongoose';

const albumSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    artist: { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', required: true },
    coverImageUrl: { type: String, required: true },
    releaseDate: { type: Date, required: true },
    genre: { type: String, required: true, lowercase: true, trim: true },
    type: { type: String, enum: ['album', 'ep', 'single'], default: 'album' },
    totalTracks: { type: Number, default: 0, min: 0 },
    totalDurationSec: { type: Number, default: 0, min: 0 },
    isCommunity: { type: Boolean, default: false },
    communityAlbumRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommunityAlbum',
      default: null,
    },
  },
  { timestamps: true }
);

albumSchema.index({ artist: 1, releaseDate: -1 });
albumSchema.index({ genre: 1 });
albumSchema.index({ title: 'text' });

export default mongoose.model('Album', albumSchema);
