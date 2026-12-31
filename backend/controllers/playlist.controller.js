import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as playlistService from '../services/playlist.service.js';

export const myPlaylists = asyncHandler(async (req, res) => {
  const playlists = await playlistService.getMyPlaylists(req.user._id);
  return sendResponse(res, { message: 'Playlists retrieved', data: { playlists } });
});

export const discover = asyncHandler(async (req, res) => {
  const { playlists, meta } = await playlistService.discoverPlaylists(req.query);
  return sendResponse(res, { message: 'Public playlists retrieved', data: { playlists }, meta });
});

export const create = asyncHandler(async (req, res) => {
  const playlist = await playlistService.createPlaylist(req.user._id, req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Playlist created',
    data: { playlist },
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const playlist = await playlistService.getPlaylistById(req.user._id, req.params.playlistId);
  return sendResponse(res, { message: 'Playlist retrieved', data: { playlist } });
});

export const update = asyncHandler(async (req, res) => {
  const playlist = await playlistService.updatePlaylist(
    req.user._id,
    req.params.playlistId,
    req.body
  );
  return sendResponse(res, { message: 'Playlist updated', data: { playlist } });
});

export const remove = asyncHandler(async (req, res) => {
  await playlistService.deletePlaylist(req.user._id, req.params.playlistId);
  return sendResponse(res, { message: 'Playlist deleted' });
});

export const addTrack = asyncHandler(async (req, res) => {
  const playlist = await playlistService.addTrackToPlaylist(
    req.user._id,
    req.params.playlistId,
    req.body.songId
  );
  return sendResponse(res, { message: 'Track added to playlist', data: { playlist } });
});

export const removeTrack = asyncHandler(async (req, res) => {
  const playlist = await playlistService.removeTrackFromPlaylist(
    req.user._id,
    req.params.playlistId,
    req.params.songId
  );
  return sendResponse(res, { message: 'Track removed from playlist', data: { playlist } });
});

export const reorder = asyncHandler(async (req, res) => {
  const playlist = await playlistService.reorderPlaylistTracks(
    req.user._id,
    req.params.playlistId,
    req.body.songIds
  );
  return sendResponse(res, { message: 'Playlist reordered', data: { playlist } });
});
