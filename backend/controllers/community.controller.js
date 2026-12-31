import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as communityService from '../services/community.service.js';
import { getStorageStatus } from '../config/storage.js';

export const storageStatus = asyncHandler(async (_req, res) => {
  return sendResponse(res, {
    message: 'Storage status retrieved',
    data: { storage: getStorageStatus() },
  });
});

export const createSubmission = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const submission = await communityService.createMusicSubmission(
    req.user,
    req.body,
    req.files,
    io
  );
  return sendResponse(res, {
    statusCode: 201,
    message:
      submission.submissionStatus === 'draft'
        ? 'Draft saved successfully'
        : 'Track submitted for administrator review',
    data: { submission },
  });
});

export const listMySubmissions = asyncHandler(async (req, res) => {
  const data = await communityService.listMySubmissions(req.user._id, req.query);
  return sendResponse(res, {
    message: 'Your submissions retrieved',
    data: { submissions: data.submissions, counts: data.counts, storage: data.storage },
    meta: data.meta,
  });
});

export const getSubmission = asyncHandler(async (req, res) => {
  const submission = await communityService.getSubmissionByIdForUser(req.user, req.params.id);
  return sendResponse(res, {
    message: 'Submission retrieved',
    data: { submission },
  });
});

export const updateSubmission = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const submission = await communityService.updateMusicSubmission(
    req.user,
    req.params.id,
    req.body,
    req.files,
    io
  );
  return sendResponse(res, {
    message:
      req.body.action === 'submit'
        ? 'Submission sent for review'
        : 'Submission updated',
    data: { submission },
  });
});

export const deleteSubmission = asyncHandler(async (req, res) => {
  await communityService.deleteDraftSubmission(req.user, req.params.id);
  return sendResponse(res, { message: 'Draft deleted' });
});

export const listTracks = asyncHandler(async (req, res) => {
  const { tracks, genres, meta } = await communityService.listCommunityTracks(req.query);
  return sendResponse(res, {
    message: 'Community tracks retrieved',
    data: { tracks, genres },
    meta,
  });
});

export const listArtists = asyncHandler(async (req, res) => {
  const { artists, meta } = await communityService.listCommunityArtists(req.query);
  return sendResponse(res, {
    message: 'Community artists retrieved',
    data: { artists },
    meta,
  });
});

export const getArtist = asyncHandler(async (req, res) => {
  const data = await communityService.getCommunityArtistDetail(req.params.id);
  return sendResponse(res, {
    message: 'Community artist retrieved',
    data,
  });
});

export const listAlbums = asyncHandler(async (req, res) => {
  const { albums, meta } = await communityService.listCommunityAlbums(req.query);
  return sendResponse(res, {
    message: 'Community albums retrieved',
    data: { albums },
    meta,
  });
});

export const getAlbum = asyncHandler(async (req, res) => {
  const data = await communityService.getCommunityAlbumDetail(req.params.id);
  return sendResponse(res, {
    message: 'Community album retrieved',
    data,
  });
});

export const reportTrack = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const report = await communityService.reportCommunityTrack(
    req.user,
    req.params.id,
    req.body,
    io
  );
  return sendResponse(res, {
    statusCode: 201,
    message: 'Report submitted for administrator review',
    data: { report },
  });
});
