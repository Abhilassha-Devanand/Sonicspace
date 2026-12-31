import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as analyticsService from '../services/analytics.service.js';

export const overview = asyncHandler(async (req, res) => {
  const stats = await analyticsService.getOverview(req.user._id, req.query.range);
  return sendResponse(res, { message: 'Analytics overview retrieved', data: { overview: stats } });
});

export const topSongs = asyncHandler(async (req, res) => {
  const songs = await analyticsService.getTopSongs(
    req.user._id,
    req.query.range,
    req.query.limit
  );
  return sendResponse(res, { message: 'Top songs retrieved', data: { songs } });
});

export const topArtists = asyncHandler(async (req, res) => {
  const artists = await analyticsService.getTopArtists(
    req.user._id,
    req.query.range,
    req.query.limit
  );
  return sendResponse(res, { message: 'Top artists retrieved', data: { artists } });
});

export const genres = asyncHandler(async (req, res) => {
  const breakdown = await analyticsService.getGenreBreakdown(req.user._id, req.query.range);
  return sendResponse(res, { message: 'Genre breakdown retrieved', data: { genres: breakdown } });
});

export const trends = asyncHandler(async (req, res) => {
  const series = await analyticsService.getListeningTrends(
    req.user._id,
    req.query.range,
    req.query.granularity
  );
  return sendResponse(res, { message: 'Listening trends retrieved', data: { trends: series } });
});
