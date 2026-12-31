import mongoose from 'mongoose';
import ListeningHistory from '../models/ListeningHistory.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

function getStartDateForRange(range) {
  const now = new Date();
  if (range === '7d') return new Date(now.getTime() - 7 * 86400000);
  if (range === '30d') return new Date(now.getTime() - 30 * 86400000);
  if (range === '90d') return new Date(now.getTime() - 90 * 86400000);
  return null;
}

function buildMatch(userId, range) {
  const match = { user: new mongoose.Types.ObjectId(userId) };
  const startDate = getStartDateForRange(range);
  if (startDate) match.playedAt = { $gte: startDate };
  return match;
}

export async function assertAnalyticsAccess(viewerId, targetUserId) {
  if (String(viewerId) === String(targetUserId)) return;
  const target = await User.findById(targetUserId).select('privacy.showAnalytics').lean();
  if (!target) throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');
  if (target.privacy?.showAnalytics === false) {
    throw ApiError.forbidden('This user keeps their listening analytics private.', 'FORBIDDEN');
  }
}

export async function getOverview(userId, range = '30d') {
  const match = buildMatch(userId, range);

  const [stats] = await ListeningHistory.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalSeconds: { $sum: '$durationListenedSec' },
        totalPlays: { $sum: 1 },
        completedPlays: { $sum: { $cond: ['$completed', 1, 0] } },
        uniqueSongs: { $addToSet: '$song' },
        uniqueArtists: { $addToSet: '$artist' },
        uniqueGenres: { $addToSet: '$genre' },
        roomPlays: { $sum: { $cond: [{ $eq: ['$source', 'room'] }, 1, 0] } },
        activeDays: {
          $addToSet: { $dateToString: { format: '%Y-%m-%d', date: '$playedAt' } },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalListeningSeconds: '$totalSeconds',
        totalListeningMinutes: { $round: [{ $divide: ['$totalSeconds', 60] }, 1] },
        totalPlays: 1,
        completedPlays: 1,
        uniqueSongsCount: { $size: '$uniqueSongs' },
        uniqueArtistsCount: { $size: '$uniqueArtists' },
        uniqueGenresCount: { $size: '$uniqueGenres' },
        roomPlays: 1,
        activeDaysCount: { $size: '$activeDays' },
      },
    },
  ]);

  return (
    stats || {
      totalListeningSeconds: 0,
      totalListeningMinutes: 0,
      totalPlays: 0,
      completedPlays: 0,
      uniqueSongsCount: 0,
      uniqueArtistsCount: 0,
      uniqueGenresCount: 0,
      roomPlays: 0,
      activeDaysCount: 0,
    }
  );
}

export async function getTopSongs(userId, range = '30d', limit = 10) {
  const match = buildMatch(userId, range);
  return ListeningHistory.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$song',
        playCount: { $sum: 1 },
        totalSeconds: { $sum: '$durationListenedSec' },
        lastPlayedAt: { $max: '$playedAt' },
      },
    },
    { $sort: { playCount: -1, totalSeconds: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'songs',
        localField: '_id',
        foreignField: '_id',
        as: 'song',
      },
    },
    { $unwind: '$song' },
    {
      $lookup: {
        from: 'artists',
        localField: 'song.artist',
        foreignField: '_id',
        as: 'artist',
      },
    },
    { $unwind: { path: '$artist', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        songId: '$_id',
        title: '$song.title',
        coverImageUrl: '$song.coverImageUrl',
        durationSec: '$song.durationSec',
        genre: '$song.genre',
        artistName: '$artist.name',
        artistId: '$artist._id',
        playCount: 1,
        totalMinutes: { $round: [{ $divide: ['$totalSeconds', 60] }, 1] },
        lastPlayedAt: 1,
      },
    },
  ]);
}

export async function getTopArtists(userId, range = '30d', limit = 10) {
  const match = buildMatch(userId, range);
  return ListeningHistory.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$artist',
        playCount: { $sum: 1 },
        totalSeconds: { $sum: '$durationListenedSec' },
      },
    },
    { $sort: { totalSeconds: -1, playCount: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'artists',
        localField: '_id',
        foreignField: '_id',
        as: 'artist',
      },
    },
    { $unwind: '$artist' },
    {
      $project: {
        _id: 0,
        artistId: '$_id',
        name: '$artist.name',
        imageUrl: '$artist.imageUrl',
        genres: '$artist.genres',
        verified: '$artist.verified',
        playCount: 1,
        totalMinutes: { $round: [{ $divide: ['$totalSeconds', 60] }, 1] },
      },
    },
  ]);
}

export async function getGenreBreakdown(userId, range = '30d') {
  const match = buildMatch(userId, range);
  const rows = await ListeningHistory.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$genre',
        playCount: { $sum: 1 },
        totalSeconds: { $sum: '$durationListenedSec' },
      },
    },
    { $sort: { totalSeconds: -1 } },
  ]);

  const totalSec = rows.reduce((sum, r) => sum + r.totalSeconds, 0) || 1;
  return rows.map((r) => ({
    genre: r._id,
    playCount: r.playCount,
    totalMinutes: Math.round((r.totalSeconds / 60) * 10) / 10,
    percentage: Math.round((r.totalSeconds / totalSec) * 1000) / 10,
  }));
}

export async function getListeningTrends(userId, range = '30d', granularity = 'day') {
  const match = buildMatch(userId, range);
  const formatMap = {
    day: '%Y-%m-%d',
    week: '%G-W%V',
    month: '%Y-%m',
  };
  const format = formatMap[granularity] || formatMap.day;

  return ListeningHistory.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format, date: '$playedAt' } },
        totalSeconds: { $sum: '$durationListenedSec' },
        plays: { $sum: 1 },
        roomPlays: { $sum: { $cond: [{ $eq: ['$source', 'room'] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        bucket: '$_id',
        minutes: { $round: [{ $divide: ['$totalSeconds', 60] }, 1] },
        plays: 1,
        roomPlays: 1,
      },
    },
  ]);
}
