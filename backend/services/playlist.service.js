import Playlist from '../models/Playlist.js';
import Song from '../models/Song.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const PLAYLIST_DETAIL_POPULATE = [
  { path: 'owner', select: 'username displayName avatarUrl' },
  {
    path: 'tracks.song',
    populate: [
      { path: 'artist', select: 'name slug imageUrl' },
      { path: 'album', select: 'title slug coverImageUrl' },
    ],
  },
];

function canEditPlaylist(playlist, userId) {
  const uid = String(userId);
  if (String(playlist.owner?._id || playlist.owner) === uid) return true;
  return (playlist.collaborators || []).some((id) => String(id) === uid);
}

function canViewPlaylist(playlist, userId) {
  if (playlist.isPublic) return true;
  return canEditPlaylist(playlist, userId);
}

export async function getMyPlaylists(userId) {
  return Playlist.find({
    $or: [{ owner: userId }, { collaborators: userId }],
  })
    .populate('owner', 'username displayName avatarUrl')
    .populate({
      path: 'tracks.song',
      select: 'coverImageUrl durationSec title',
    })
    .sort({ updatedAt: -1 })
    .lean();
}

export async function discoverPlaylists(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 12, maxLimit: 50 });
  const filter = { isPublic: true };
  const [playlists, total] = await Promise.all([
    Playlist.find(filter)
      .populate('owner', 'username displayName avatarUrl')
      .populate({ path: 'tracks.song', select: 'coverImageUrl durationSec' })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Playlist.countDocuments(filter),
  ]);
  return { playlists, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function createPlaylist(userId, payload) {
  const created = await Playlist.create({
    ...payload,
    owner: userId,
    tracks: [],
    totalDurationSec: 0,
  });
  return Playlist.findById(created._id).populate(PLAYLIST_DETAIL_POPULATE).lean();
}

export async function getPlaylistById(userId, playlistId) {
  const playlist = await Playlist.findById(playlistId)
    .populate(PLAYLIST_DETAIL_POPULATE)
    .lean();
  if (!playlist) {
    throw ApiError.notFound('Playlist not found.', 'PLAYLIST_NOT_FOUND');
  }
  if (!canViewPlaylist(playlist, userId)) {
    throw ApiError.forbidden('This playlist is private.', 'PLAYLIST_PRIVATE');
  }
  return playlist;
}

export async function updatePlaylist(userId, playlistId, updates) {
  const playlist = await Playlist.findById(playlistId);
  if (!playlist) {
    throw ApiError.notFound('Playlist not found.', 'PLAYLIST_NOT_FOUND');
  }
  if (String(playlist.owner) !== String(userId)) {
    throw ApiError.forbidden('Only the playlist owner can edit details.', 'FORBIDDEN');
  }

  Object.assign(playlist, updates);
  await playlist.save();
  return Playlist.findById(playlist._id).populate(PLAYLIST_DETAIL_POPULATE).lean();
}

export async function deletePlaylist(userId, playlistId) {
  const playlist = await Playlist.findById(playlistId);
  if (!playlist) {
    throw ApiError.notFound('Playlist not found.', 'PLAYLIST_NOT_FOUND');
  }
  if (String(playlist.owner) !== String(userId)) {
    throw ApiError.forbidden('Only the playlist owner can delete this playlist.', 'FORBIDDEN');
  }
  await playlist.deleteOne();
}

export async function addTrackToPlaylist(userId, playlistId, songId) {
  const [playlist, song] = await Promise.all([
    Playlist.findById(playlistId),
    Song.findById(songId).select('_id durationSec').lean(),
  ]);

  if (!playlist) throw ApiError.notFound('Playlist not found.', 'PLAYLIST_NOT_FOUND');
  if (!song) throw ApiError.notFound('Song not found.', 'SONG_NOT_FOUND');
  if (!canEditPlaylist(playlist, userId)) {
    throw ApiError.forbidden('You do not have permission to modify this playlist.', 'FORBIDDEN');
  }

  const exists = playlist.tracks.some((t) => String(t.song) === String(songId));
  if (exists) {
    throw ApiError.conflict('This song is already in the playlist.', 'TRACK_ALREADY_EXISTS');
  }

  playlist.tracks.push({
    song: song._id,
    addedBy: userId,
    addedAt: new Date(),
    position: playlist.tracks.length,
  });
  playlist.totalDurationSec = (playlist.totalDurationSec || 0) + song.durationSec;
  await playlist.save();

  return Playlist.findById(playlist._id).populate(PLAYLIST_DETAIL_POPULATE).lean();
}

export async function removeTrackFromPlaylist(userId, playlistId, songId) {
  const playlist = await Playlist.findById(playlistId);
  if (!playlist) throw ApiError.notFound('Playlist not found.', 'PLAYLIST_NOT_FOUND');
  if (!canEditPlaylist(playlist, userId)) {
    throw ApiError.forbidden('You do not have permission to modify this playlist.', 'FORBIDDEN');
  }

  const idx = playlist.tracks.findIndex((t) => String(t.song) === String(songId));
  if (idx === -1) {
    throw ApiError.notFound('Track not found in playlist.', 'TRACK_NOT_FOUND');
  }

  const song = await Song.findById(songId).select('durationSec').lean();
  playlist.tracks.splice(idx, 1);
  playlist.tracks.forEach((t, i) => {
    t.position = i;
  });
  playlist.totalDurationSec = Math.max(
    0,
    (playlist.totalDurationSec || 0) - (song?.durationSec || 0)
  );
  await playlist.save();

  return Playlist.findById(playlist._id).populate(PLAYLIST_DETAIL_POPULATE).lean();
}

export async function reorderPlaylistTracks(userId, playlistId, songIds) {
  const playlist = await Playlist.findById(playlistId);
  if (!playlist) throw ApiError.notFound('Playlist not found.', 'PLAYLIST_NOT_FOUND');
  if (!canEditPlaylist(playlist, userId)) {
    throw ApiError.forbidden('You do not have permission to reorder this playlist.', 'FORBIDDEN');
  }

  const trackMap = new Map(playlist.tracks.map((t) => [String(t.song), t]));
  const reordered = [];
  for (const id of songIds) {
    const entry = trackMap.get(String(id));
    if (entry) {
      reordered.push(entry);
      trackMap.delete(String(id));
    }
  }
  for (const remaining of trackMap.values()) {
    reordered.push(remaining);
  }

  reordered.forEach((t, i) => {
    t.position = i;
  });
  playlist.tracks = reordered;
  await playlist.save();

  return Playlist.findById(playlist._id).populate(PLAYLIST_DETAIL_POPULATE).lean();
}
