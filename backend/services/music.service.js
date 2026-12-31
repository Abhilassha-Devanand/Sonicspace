import Song from '../models/Song.js';
import Artist from '../models/Artist.js';
import Album from '../models/Album.js';
import User from '../models/User.js';
import ListeningHistory from '../models/ListeningHistory.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const SONG_POPULATE = [
  { path: 'artist', select: 'name slug imageUrl verified' },
  { path: 'album', select: 'title slug coverImageUrl releaseDate' },
];

export async function listSongs(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { publicationStatus: { $ne: 'removed' } };
  if (query.genre) filter.genre = query.genre.toLowerCase();
  if (query.artist) filter.artist = query.artist;
  if (query.album) filter.album = query.album;

  const sortMap = {
    popular: { playCount: -1, createdAt: -1 },
    newest: { releaseDate: -1, createdAt: -1 },
    title: { title: 1 },
  };
  const sort = sortMap[query.sort] || sortMap.popular;

  const [songs, total] = await Promise.all([
    Song.find(filter).populate(SONG_POPULATE).sort(sort).skip(skip).limit(limit).lean(),
    Song.countDocuments(filter),
  ]);

  return { songs, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function getTrendingSongs(limit = 12) {
  const capped = Math.min(Math.max(1, Number(limit) || 12), 50);
  return Song.find({ publicationStatus: { $ne: 'removed' } })
    .populate(SONG_POPULATE)
    .sort({ playCount: -1, likesCount: -1, releaseDate: -1 })
    .limit(capped)
    .lean();
}

export async function getGenresSummary() {
  return Song.aggregate([
    { $match: { publicationStatus: { $ne: 'removed' } } },
    {
      $group: {
        _id: '$genre',
        trackCount: { $sum: 1 },
        totalPlays: { $sum: '$playCount' },
        sampleCover: { $first: '$coverImageUrl' },
      },
    },
    { $sort: { totalPlays: -1, trackCount: -1 } },
    {
      $project: {
        _id: 0,
        genre: '$_id',
        trackCount: 1,
        totalPlays: 1,
        sampleCover: 1,
      },
    },
  ]);
}

export async function getSongById(songId) {
  const song = await Song.findOne({ _id: songId, publicationStatus: { $ne: 'removed' } })
    .populate(SONG_POPULATE)
    .populate('featuredArtists', 'name slug imageUrl')
    .lean();
  if (!song) {
    throw ApiError.notFound('Song not found.', 'SONG_NOT_FOUND');
  }
  return song;
}

export async function toggleFavoriteSong(userId, songId) {
  const song = await Song.findById(songId).select('_id').lean();
  if (!song) {
    throw ApiError.notFound('Song not found.', 'SONG_NOT_FOUND');
  }

  const user = await User.findById(userId).select('favoriteSongs').lean();
  const alreadyLiked = (user?.favoriteSongs || []).some((id) => String(id) === String(songId));

  if (alreadyLiked) {
    await Promise.all([
      User.updateOne({ _id: userId }, { $pull: { favoriteSongs: songId } }),
      Song.updateOne({ _id: songId, likesCount: { $gt: 0 } }, { $inc: { likesCount: -1 } }),
    ]);
    return { liked: false, songId };
  }

  await Promise.all([
    User.updateOne({ _id: userId }, { $addToSet: { favoriteSongs: songId } }),
    Song.updateOne({ _id: songId }, { $inc: { likesCount: 1 } }),
  ]);
  return { liked: true, songId };
}

export async function getFavoriteSongs(userId, query) {
  const { page, limit, skip } = parsePagination(query);
  const user = await User.findById(userId).select('favoriteSongs').lean();
  const allIds = [...(user?.favoriteSongs || [])].reverse();
  const total = allIds.length;
  const pageIds = allIds.slice(skip, skip + limit);

  const songs = pageIds.length
    ? await Song.find({ _id: { $in: pageIds }, publicationStatus: { $ne: 'removed' } })
        .populate(SONG_POPULATE)
        .lean()
    : [];

  const songMap = new Map(songs.map((s) => [String(s._id), s]));
  const ordered = pageIds.map((id) => songMap.get(String(id))).filter(Boolean);

  return { songs: ordered, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function recordSongPlay(userId, songId, { durationListenedSec, source, roomId }) {
  const song = await Song.findById(songId)
    .select('_id artist album genre durationSec')
    .lean();
  if (!song) {
    throw ApiError.notFound('Song not found.', 'SONG_NOT_FOUND');
  }

  const clampedDuration = Math.min(Math.max(0, durationListenedSec), song.durationSec);
  const completed = clampedDuration >= song.durationSec * 0.8;

  const entry = await ListeningHistory.create({
    user: userId,
    song: song._id,
    artist: song.artist,
    album: song.album,
    genre: song.genre,
    durationListenedSec: clampedDuration,
    completed,
    source: source || 'solo',
    room: roomId || null,
    playedAt: new Date(),
  });

  // Increment global play count when user listens for >= 10 seconds or completes track
  if (clampedDuration >= Math.min(10, song.durationSec * 0.5) || completed) {
    await Song.updateOne({ _id: song._id }, { $inc: { playCount: 1 } });
  }

  // Keep presence currentSong fresh
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        'presence.currentSong': song._id,
        'presence.activityUpdatedAt': new Date(),
      },
    }
  );

  return entry;
}

export async function getRecentlyPlayed(userId, query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 20, maxLimit: 50 });

  const pipeline = [
    { $match: { user: userId } },
    { $sort: { playedAt: -1 } },
    {
      $group: {
        _id: '$song',
        lastPlayedAt: { $first: '$playedAt' },
        source: { $first: '$source' },
      },
    },
    { $sort: { lastPlayedAt: -1 } },
    {
      $facet: {
        metadata: [{ $count: 'total' }],
        data: [{ $skip: skip }, { $limit: limit }],
      },
    },
  ];

  const [result] = await ListeningHistory.aggregate(pipeline);
  const total = result?.metadata?.[0]?.total || 0;
  const rows = result?.data || [];
  const songIds = rows.map((r) => r._id);

  const songs = songIds.length
    ? await Song.find({ _id: { $in: songIds } }).populate(SONG_POPULATE).lean()
    : [];
  const songMap = new Map(songs.map((s) => [String(s._id), s]));

  const items = rows
    .map((r) => {
      const song = songMap.get(String(r._id));
      if (!song) return null;
      return { ...song, lastPlayedAt: r.lastPlayedAt, source: r.source };
    })
    .filter(Boolean);

  return { songs: items, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function listArtists(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = query.genre ? { genres: query.genre.toLowerCase() } : {};
  const [artists, total] = await Promise.all([
    Artist.find(filter).sort({ monthlyListeners: -1, name: 1 }).skip(skip).limit(limit).lean(),
    Artist.countDocuments(filter),
  ]);
  return { artists, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function getArtistDetail(userId, artistId) {
  const artist = await Artist.findById(artistId).lean();
  if (!artist) {
    throw ApiError.notFound('Artist not found.', 'ARTIST_NOT_FOUND');
  }

  const [topSongs, albums, user] = await Promise.all([
    Song.find({ artist: artistId, publicationStatus: { $ne: 'removed' } })
      .populate(SONG_POPULATE)
      .sort({ playCount: -1 })
      .limit(10)
      .lean(),
    Album.find({ artist: artistId }).sort({ releaseDate: -1 }).lean(),
    User.findById(userId).select('followedArtists').lean(),
  ]);

  const isFollowing = (user?.followedArtists || []).some((id) => String(id) === String(artistId));
  return { artist, topSongs, albums, isFollowing };
}

export async function toggleFollowArtist(userId, artistId) {
  const artist = await Artist.findById(artistId).select('_id').lean();
  if (!artist) {
    throw ApiError.notFound('Artist not found.', 'ARTIST_NOT_FOUND');
  }
  const user = await User.findById(userId).select('followedArtists').lean();
  const following = (user?.followedArtists || []).some((id) => String(id) === String(artistId));

  if (following) {
    await Promise.all([
      User.updateOne({ _id: userId }, { $pull: { followedArtists: artistId } }),
      Artist.updateOne({ _id: artistId, followersCount: { $gt: 0 } }, { $inc: { followersCount: -1 } }),
    ]);
    return { following: false, artistId };
  }

  await Promise.all([
    User.updateOne({ _id: userId }, { $addToSet: { followedArtists: artistId } }),
    Artist.updateOne({ _id: artistId }, { $inc: { followersCount: 1 } }),
  ]);
  return { following: true, artistId };
}

export async function listAlbums(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = query.genre ? { genre: query.genre.toLowerCase() } : {};
  const [albums, total] = await Promise.all([
    Album.find(filter)
      .populate('artist', 'name slug imageUrl')
      .sort({ releaseDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Album.countDocuments(filter),
  ]);
  return { albums, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function getAlbumDetail(userId, albumId) {
  const album = await Album.findById(albumId)
    .populate('artist', 'name slug imageUrl verified')
    .lean();
  if (!album) {
    throw ApiError.notFound('Album not found.', 'ALBUM_NOT_FOUND');
  }

  const [tracks, user] = await Promise.all([
    Song.find({ album: albumId, publicationStatus: { $ne: 'removed' } })
      .populate(SONG_POPULATE)
      .sort({ trackNumber: 1 })
      .lean(),
    User.findById(userId).select('savedAlbums').lean(),
  ]);

  const isSaved = (user?.savedAlbums || []).some((id) => String(id) === String(albumId));
  return { album, tracks, isSaved };
}

export async function toggleSaveAlbum(userId, albumId) {
  const album = await Album.findById(albumId).select('_id').lean();
  if (!album) {
    throw ApiError.notFound('Album not found.', 'ALBUM_NOT_FOUND');
  }
  const user = await User.findById(userId).select('savedAlbums').lean();
  const saved = (user?.savedAlbums || []).some((id) => String(id) === String(albumId));

  if (saved) {
    await User.updateOne({ _id: userId }, { $pull: { savedAlbums: albumId } });
    return { saved: false, albumId };
  }
  await User.updateOne({ _id: userId }, { $addToSet: { savedAlbums: albumId } });
  return { saved: true, albumId };
}

export async function getUserLibrary(userId) {
  const user = await User.findById(userId)
    .select('favoriteSongs savedAlbums followedArtists')
    .populate({
      path: 'savedAlbums',
      populate: { path: 'artist', select: 'name slug' },
    })
    .populate('followedArtists', 'name slug imageUrl genres verified monthlyListeners')
    .lean();

  const [favoriteSongs, recent] = await Promise.all([
    user?.favoriteSongs?.length
      ? Song.find({ _id: { $in: user.favoriteSongs } }).populate(SONG_POPULATE).lean()
      : Promise.resolve([]),
    getRecentlyPlayed(userId, { page: 1, limit: 12 }),
  ]);

  return {
    favoriteSongs,
    savedAlbums: user?.savedAlbums || [],
    followedArtists: user?.followedArtists || [],
    recentlyPlayed: recent.songs,
  };
}
