import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import { REFRESH_COOKIE_NAME, getRefreshCookieOptions } from '../services/auth.service.js';
import {
  changePassword,
  getUserProfile,
  searchUsers,
  updateAvatar,
  updateProfile,
} from '../services/user.service.js';

export const search = asyncHandler(async (req, res) => {
  const { items, meta } = await searchUsers(req.user._id, req.query);
  return sendResponse(res, {
    message: 'Users retrieved',
    data: { users: items },
    meta,
  });
});

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await getUserProfile(req.user._id, req.params.userId);
  return sendResponse(res, {
    message: 'Profile retrieved',
    data: { user: profile },
  });
});

export const patchMe = asyncHandler(async (req, res) => {
  const user = await updateProfile(req.user._id, req.body);
  return sendResponse(res, {
    message: 'Profile updated',
    data: { user },
  });
});

export const patchAvatar = asyncHandler(async (req, res) => {
  const user = await updateAvatar(req.user._id, req.file);
  return sendResponse(res, {
    message: 'Avatar updated',
    data: { user },
  });
});

export const patchPassword = asyncHandler(async (req, res) => {
  await changePassword(req.user._id, req.body);
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
  return sendResponse(res, {
    message: 'Password updated. Please sign in again on all devices.',
  });
});
