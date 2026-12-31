import mongoose from 'mongoose';

const communityAlbumSchema = new mongoose.Schema(
  {
    artistId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommunityArtist',
      required: true,
    },
    albumRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Album', required: true },
    albumTitle: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    artworkUrl: { type: String, default: '' },
    releaseDate: { type: Date, default: Date.now },
    description: { type: String, default: '', maxlength: 1000 },
    genre: { type: String, lowercase: true, trim: true, default: 'independent' },
    tracks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Song' }],
  },
  { timestamps: true }
);

communityAlbumSchema.index({ artistId: 1, releaseDate: -1 });
communityAlbumSchema.index({ albumTitle: 'text', description: 'text' });

export default mongoose.model('CommunityAlbum', communityAlbumSchema);
