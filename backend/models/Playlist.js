import mongoose from 'mongoose';

const playlistTrackSchema = new mongoose.Schema(
  {
    song: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', required: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    addedAt: { type: Date, default: Date.now },
    position: { type: Number, default: 0 },
  },
  { _id: false }
);

const playlistSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    description: { type: String, default: '', maxlength: 400 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    coverImageUrl: { type: String, default: '' },
    isPublic: { type: Boolean, default: true },
    collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    tracks: { type: [playlistTrackSchema], default: [] },
    totalDurationSec: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

playlistSchema.index({ owner: 1, updatedAt: -1 });
playlistSchema.index({ isPublic: 1, updatedAt: -1 });
playlistSchema.index({ 'tracks.song': 1 });
playlistSchema.index({ name: 'text', description: 'text' });

export default mongoose.model('Playlist', playlistSchema);
