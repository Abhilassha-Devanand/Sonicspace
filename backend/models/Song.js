import mongoose from 'mongoose';

const songSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    artist: { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', required: true },
    featuredArtists: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Artist' }],
    album: { type: mongoose.Schema.Types.ObjectId, ref: 'Album', required: true },
    genre: { type: String, required: true, lowercase: true, trim: true },
    durationSec: { type: Number, required: true, min: 1 },
    coverImageUrl: { type: String, required: true },
    audioUrl: { type: String, required: true },
    releaseDate: { type: Date, required: true },
    trackNumber: { type: Number, default: 1, min: 1 },
    playCount: { type: Number, default: 0, min: 0 },
    likesCount: { type: Number, default: 0, min: 0 },
    license: { type: String, required: true, default: 'Royalty-Free / CC' },
    isCommunity: { type: Boolean, default: false },
    publicationStatus: {
      type: String,
      enum: ['published', 'removed'],
      default: 'published',
    },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    communityArtist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommunityArtist',
      default: null,
    },
    submissionRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicSubmission',
      default: null,
    },
    audioPublicId: { type: String, default: '', select: false },
    artworkPublicId: { type: String, default: '', select: false },
  },
  { timestamps: true }
);

songSchema.index({ isCommunity: 1, publicationStatus: 1, createdAt: -1 });
songSchema.index({ communityArtist: 1, publicationStatus: 1 });

songSchema.index({ artist: 1, playCount: -1 });
songSchema.index({ album: 1, trackNumber: 1 });
songSchema.index({ genre: 1, playCount: -1 });
songSchema.index({ playCount: -1, releaseDate: -1 });
songSchema.index({ title: 'text', genre: 'text' });

export default mongoose.model('Song', songSchema);
