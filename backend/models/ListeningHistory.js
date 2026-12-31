import mongoose from 'mongoose';

const listeningHistorySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    song: { type: mongoose.Schema.Types.ObjectId, ref: 'Song', required: true },
    artist: { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', required: true },
    album: { type: mongoose.Schema.Types.ObjectId, ref: 'Album', required: true },
    genre: { type: String, required: true, lowercase: true, trim: true },
    playedAt: { type: Date, required: true, default: Date.now },
    durationListenedSec: { type: Number, required: true, min: 0 },
    completed: { type: Boolean, default: false },
    source: {
      type: String,
      enum: ['solo', 'playlist', 'album', 'room'],
      default: 'solo',
    },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'ListeningRoom', default: null },
  },
  { timestamps: true }
);

listeningHistorySchema.index({ user: 1, playedAt: -1 });
listeningHistorySchema.index({ user: 1, song: 1, playedAt: -1 });
listeningHistorySchema.index({ user: 1, genre: 1, playedAt: -1 });
listeningHistorySchema.index({ user: 1, artist: 1, playedAt: -1 });

export default mongoose.model('ListeningHistory', listeningHistorySchema);
