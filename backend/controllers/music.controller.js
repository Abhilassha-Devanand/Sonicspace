import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as musicService from '../services/music.service.js';
import { unifiedSearch } from '../services/search.service.js';

export const listSongs = asyncHandler(async (req, res) => {
  const { songs, meta } = await musicService.listSongs(req.query);
  return sendResponse(res, { message: 'Songs retrieved', data: { songs }, meta });
});

export const trending = asyncHandler(async (req, res) => {
  const songs = await musicService.getTrendingSongs(req.query.limit);
  return sendResponse(res, { message: 'Trending songs retrieved', data: { songs } });
});

export const genres = asyncHandler(async (_req, res) => {
  const items = await musicService.getGenresSummary();
  return sendResponse(res, { message: 'Genres retrieved', data: { genres: items } });
});

export const getSong = asyncHandler(async (req, res) => {
  const song = await musicService.getSongById(req.params.songId);
  return sendResponse(res, { message: 'Song retrieved', data: { song } });
});

export const toggleLike = asyncHandler(async (req, res) => {
  const result = await musicService.toggleFavoriteSong(req.user._id, req.params.songId);
  return sendResponse(res, {
    message: result.liked ? 'Added to favourites' : 'Removed from favourites',
    data: result,
  });
});

export const favorites = asyncHandler(async (req, res) => {
  const { songs, meta } = await musicService.getFavoriteSongs(req.user._id, req.query);
  return sendResponse(res, { message: 'Favourite songs retrieved', data: { songs }, meta });
});

export const recordPlay = asyncHandler(async (req, res) => {
  const entry = await musicService.recordSongPlay(req.user._id, req.params.songId, req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Play recorded',
    data: { entry },
  });
});

export const recentlyPlayed = asyncHandler(async (req, res) => {
  const { songs, meta } = await musicService.getRecentlyPlayed(req.user._id, req.query);
  return sendResponse(res, { message: 'Recently played retrieved', data: { songs }, meta });
});

export const library = asyncHandler(async (req, res) => {
  const data = await musicService.getUserLibrary(req.user._id);
  return sendResponse(res, { message: 'Library retrieved', data });
});

export const listArtists = asyncHandler(async (req, res) => {
  const { artists, meta } = await musicService.listArtists(req.query);
  return sendResponse(res, { message: 'Artists retrieved', data: { artists }, meta });
});

export const getArtist = asyncHandler(async (req, res) => {
  const data = await musicService.getArtistDetail(req.user._id, req.params.artistId);
  return sendResponse(res, { message: 'Artist retrieved', data });
});

export const toggleFollowArtist = asyncHandler(async (req, res) => {
  const result = await musicService.toggleFollowArtist(req.user._id, req.params.artistId);
  return sendResponse(res, {
    message: result.following ? 'Following artist' : 'Unfollowed artist',
    data: result,
  });
});

export const listAlbums = asyncHandler(async (req, res) => {
  const { albums, meta } = await musicService.listAlbums(req.query);
  return sendResponse(res, { message: 'Albums retrieved', data: { albums }, meta });
});

export const getAlbum = asyncHandler(async (req, res) => {
  const data = await musicService.getAlbumDetail(req.user._id, req.params.albumId);
  return sendResponse(res, { message: 'Album retrieved', data });
});

export const toggleSaveAlbum = asyncHandler(async (req, res) => {
  const result = await musicService.toggleSaveAlbum(req.user._id, req.params.albumId);
  return sendResponse(res, {
    message: result.saved ? 'Album saved to library' : 'Album removed from library',
    data: result,
  });
});

export const search = asyncHandler(async (req, res) => {
  const results = await unifiedSearch(req.user._id, req.query);
  return sendResponse(res, { message: 'Search completed', data: results });
});
