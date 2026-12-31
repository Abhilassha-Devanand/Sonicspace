import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as adminService from '../services/admin.service.js';

export const dashboard = asyncHandler(async (_req, res) => {
  const data = await adminService.getAdminDashboard();
  return sendResponse(res, { message: 'Admin dashboard retrieved', data });
});

export const overview = dashboard;

export const listSubmissions = asyncHandler(async (req, res) => {
  const { submissions, meta } = await adminService.listAllSubmissions(req.query);
  return sendResponse(res, {
    message: 'Submissions retrieved',
    data: { submissions },
    meta,
  });
});

export const getSubmission = asyncHandler(async (req, res) => {
  const data = await adminService.getAdminSubmissionDetail(req.params.id);
  return sendResponse(res, { message: 'Submission detail retrieved', data });
});

export const reviewSubmission = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const data = await adminService.reviewSubmission(req.user, req.params.id, req.body, io);
  return sendResponse(res, {
    message: `Submission updated (${req.body.action.replace(/_/g, ' ')})`,
    data,
  });
});

export const listReports = asyncHandler(async (req, res) => {
  const { reports, meta } = await adminService.listReports(req.query);
  return sendResponse(res, { message: 'Reports retrieved', data: { reports }, meta });
});

export const updateReport = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const report = await adminService.updateReport(req.user, req.params.reportId, req.body, io);
  return sendResponse(res, { message: 'Report updated', data: { report } });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { users, meta } = await adminService.listUsers(req.query);
  return sendResponse(res, { message: 'Users retrieved', data: { users }, meta });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserStatus(req.user, req.params.id, req.body);
  return sendResponse(res, {
    message: `User account ${req.body.accountStatus}`,
    data: { user },
  });
});

export const listAdministrators = asyncHandler(async (_req, res) => {
  const data = await adminService.listAdministrators();
  return sendResponse(res, { message: 'Administrators retrieved', data });
});

export const inviteAdministrator = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const data = await adminService.inviteAdministrator(req.user, req.body, io);
  return sendResponse(res, {
    statusCode: 201,
    message: data.existingUserNotified
      ? `Administrator invitation sent in-app to @${data.existingUsername}`
      : 'Administrator invitation created',
    data,
  });
});

export const updateAdministratorRole = asyncHandler(async (req, res) => {
  const user = await adminService.updateStaffRole(req.user, req.params.id, req.body);
  return sendResponse(res, { message: 'Staff role updated', data: { user } });
});

export const updateAdministratorStatus = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserStatus(req.user, req.params.id, req.body);
  return sendResponse(res, { message: 'Administrator status updated', data: { user } });
});

export const revokeInvitation = asyncHandler(async (req, res) => {
  await adminService.revokeInvitation(req.user, req.params.id);
  return sendResponse(res, { message: 'Invitation revoked' });
});

export const listMusic = asyncHandler(async (req, res) => {
  const { songs, meta } = await adminService.listAllMusic(req.query);
  return sendResponse(res, { message: 'Music catalogue retrieved', data: { songs }, meta });
});

export const updateSongStatus = asyncHandler(async (req, res) => {
  const song = await adminService.updateSongPublication(req.user, req.params.id, req.body);
  return sendResponse(res, { message: 'Song publication status updated', data: { song } });
});

export const listAlbums = asyncHandler(async (_req, res) => {
  const albums = await adminService.listAllAlbums();
  return sendResponse(res, { message: 'Albums retrieved', data: { albums } });
});

export const listArtists = asyncHandler(async (_req, res) => {
  const artists = await adminService.listAllArtists();
  return sendResponse(res, { message: 'Artists retrieved', data: { artists } });
});

export const verifyArtist = asyncHandler(async (req, res) => {
  const artist = await adminService.toggleArtistVerification(
    req.user,
    req.params.id,
    req.body.verified
  );
  return sendResponse(res, { message: 'Artist verification updated', data: { artist } });
});

export const auditLogs = asyncHandler(async (req, res) => {
  const { logs, meta } = await adminService.listAuditLogs(req.query);
  return sendResponse(res, { message: 'Audit logs retrieved', data: { logs }, meta });
});

export const analytics = asyncHandler(async (_req, res) => {
  const data = await adminService.getPlatformAnalytics();
  return sendResponse(res, { message: 'Platform analytics retrieved', data });
});

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await adminService.getPlatformSettings();
  return sendResponse(res, { message: 'Platform settings retrieved', data: { settings } });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await adminService.updatePlatformSettings(req.user, req.body);
  return sendResponse(res, { message: 'Platform settings updated', data: { settings } });
});
