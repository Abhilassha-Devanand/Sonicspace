import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as socialService from '../services/social.service.js';

export const friends = asyncHandler(async (req, res) => {
  const list = await socialService.getFriendsList(req.user._id);
  return sendResponse(res, { message: 'Friends retrieved', data: { friends: list } });
});

export const requests = asyncHandler(async (req, res) => {
  const data = await socialService.getPendingRequests(req.user._id);
  return sendResponse(res, { message: 'Friend requests retrieved', data });
});

export const sendRequest = asyncHandler(async (req, res) => {
  const friendRequest = await socialService.sendFriendRequest(req.user._id, req.body.receiverId);
  const io = req.app.get('io');
  io?.to(`user:${req.body.receiverId}`).emit('social:friend_request', { friendRequest });
  return sendResponse(res, {
    statusCode: 201,
    message: 'Friend request sent',
    data: { friendRequest },
  });
});

export const acceptRequest = asyncHandler(async (req, res) => {
  const friendRequest = await socialService.acceptFriendRequest(req.user._id, req.params.requestId);
  const io = req.app.get('io');
  io?.to(`user:${friendRequest.sender._id}`).emit('social:request_accepted', { friendRequest });
  return sendResponse(res, {
    message: 'Friend request accepted',
    data: { friendRequest },
  });
});

export const rejectRequest = asyncHandler(async (req, res) => {
  await socialService.rejectFriendRequest(req.user._id, req.params.requestId);
  return sendResponse(res, { message: 'Friend request rejected' });
});

export const cancelRequest = asyncHandler(async (req, res) => {
  await socialService.cancelFriendRequest(req.user._id, req.params.requestId);
  return sendResponse(res, { message: 'Friend request cancelled' });
});

export const removeFriend = asyncHandler(async (req, res) => {
  await socialService.removeFriend(req.user._id, req.params.friendId);
  return sendResponse(res, { message: 'Friend removed' });
});
