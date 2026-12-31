import Song from '../models/Song.js';
import Artist from '../models/Artist.js';
import Album from '../models/Album.js';
import Playlist from '../models/Playlist.js';
import User from '../models/User.js';
import { escapeRegex } from '../utils/escapeRegex.js';

export async function unifiedSearch(currentUserId, { q, type = 'all', limit = 12 }) {
  const pattern = new RegExp(escapeRegex(q), 'i');
  const cap = Math.min(Math.max(1, Number(limit) || 12), 30);

  const include = (key) => type === 'all' || type === key;

  const [songs, artists, albums, playlists, users] = await Promise.all([
    include('songs')
      ? Song.find({
          publicationStatus: { $ne: 'removed' },
          $or: [{ title: pattern }, { genre: pattern }],
        })
          .populate('artist', 'name slug imageUrl isCommunity communityArtistRef')
          .populate('album', 'title slug coverImageUrl isCommunity communityAlbumRef')
          .sort({ playCount: -1 })
          .limit(cap)
          .lean()
      : Promise.resolve([]),
    include('artists')
      ? Artist.find({ $or: [{ name: pattern }, { genres: pattern }] })
          .sort({ monthlyListeners: -1 })
          .limit(cap)
          .lean()
      : Promise.resolve([]),
    include('albums')
      ? Album.find({ $or: [{ title: pattern }, { genre: pattern }] })
          .populate('artist', 'name slug')
          .sort({ releaseDate: -1 })
          .limit(cap)
          .lean()
      : Promise.resolve([]),
    include('playlists')
      ? Playlist.find({
          isPublic: true,
          $or: [{ name: pattern }, { description: pattern }],
        })
          .populate('owner', 'username displayName avatarUrl')
          .limit(cap)
          .lean()
      : Promise.resolve([]),
    include('users')
      ? User.find({
          _id: { $ne: currentUserId },
          $or: [{ username: pattern }, { displayName: pattern }],
        })
          .select('_id username displayName avatarUrl bio presence.isOnline')
          .limit(cap)
          .lean()
      : Promise.resolve([]),
  ]);

  return { songs, artists, albums, playlists, users };
}
