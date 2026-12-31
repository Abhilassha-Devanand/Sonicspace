import User from '../models/User.js';
import FriendRequest from '../models/FriendRequest.js';
import { ApiError } from '../utils/ApiError.js';

export async function getFriendsList(userId) {
  const user = await User.findById(userId)
    .select('friends')
    .populate({
      path: 'friends',
      select: '_id username displayName avatarUrl bio privacy presence',
      populate: [
        {
          path: 'presence.currentSong',
          select: 'title coverImageUrl artist durationSec',
          populate: { path: 'artist', select: 'name' },
        },
        {
          path: 'presence.currentRoom',
          select: 'name roomCode isPrivate status',
        },
      ],
    })
    .lean();

  const friends = (user?.friends || [])
    .map((f) => {
      const showActivity = f.privacy?.showActivity !== false;
      return {
        _id: f._id,
        username: f.username,
        displayName: f.displayName,
        avatarUrl: f.avatarUrl,
        bio: f.bio,
        presence: showActivity
          ? f.presence
          : {
              isOnline: f.presence?.isOnline || false,
              lastActiveAt: f.presence?.lastActiveAt,
              currentSong: null,
              currentRoom: null,
            },
      };
    })
    .sort((a, b) => Number(Boolean(b.presence?.isOnline)) - Number(Boolean(a.presence?.isOnline)));

  return friends;
}

export async function getPendingRequests(userId) {
  const [incoming, outgoing] = await Promise.all([
    FriendRequest.find({ receiver: userId, status: 'pending' })
      .populate('sender', '_id username displayName avatarUrl bio presence.isOnline')
      .sort({ createdAt: -1 })
      .lean(),
    FriendRequest.find({ sender: userId, status: 'pending' })
      .populate('receiver', '_id username displayName avatarUrl bio presence.isOnline')
      .sort({ createdAt: -1 })
      .lean(),
  ]);
  return { incoming, outgoing };
}

export async function sendFriendRequest(senderId, receiverId) {
  if (String(senderId) === String(receiverId)) {
    throw ApiError.badRequest('You cannot send a friend request to yourself.', 'SELF_REQUEST');
  }

  const [sender, receiver] = await Promise.all([
    User.findById(senderId).select('friends').lean(),
    User.findById(receiverId).select('_id friends privacy').lean(),
  ]);

  if (!receiver) {
    throw ApiError.notFound('Target user not found.', 'USER_NOT_FOUND');
  }
  if (receiver.privacy?.allowFriendRequests === false) {
    throw ApiError.forbidden(
      'This user is not accepting friend requests right now.',
      'REQUESTS_DISABLED'
    );
  }
  if ((sender?.friends || []).some((id) => String(id) === String(receiverId))) {
    throw ApiError.conflict('You are already friends with this user.', 'ALREADY_FRIENDS');
  }

  const pairKey = FriendRequest.buildPairKey(senderId, receiverId);
  const existing = await FriendRequest.findOne({ pairKey, status: 'pending' }).lean();
  if (existing) {
    throw ApiError.conflict(
      'A pending friend request already exists between you and this user.',
      'REQUEST_ALREADY_PENDING'
    );
  }

  const created = await FriendRequest.create({
    sender: senderId,
    receiver: receiverId,
    pairKey,
    status: 'pending',
  });

  return FriendRequest.findById(created._id)
    .populate('sender', '_id username displayName avatarUrl')
    .populate('receiver', '_id username displayName avatarUrl')
    .lean();
}

export async function acceptFriendRequest(userId, requestId) {
  const request = await FriendRequest.findById(requestId);
  if (!request) {
    throw ApiError.notFound('Friend request not found.', 'REQUEST_NOT_FOUND');
  }
  if (request.status !== 'pending') {
    throw ApiError.badRequest('This friend request is no longer pending.', 'REQUEST_CLOSED');
  }
  if (String(request.receiver) !== String(userId)) {
    throw ApiError.forbidden(
      'Only the recipient can accept this friend request.',
      'FORBIDDEN'
    );
  }

  request.status = 'accepted';
  request.respondedAt = new Date();
  await Promise.all([
    request.save(),
    User.updateOne({ _id: request.sender }, { $addToSet: { friends: request.receiver } }),
    User.updateOne({ _id: request.receiver }, { $addToSet: { friends: request.sender } }),
  ]);

  return FriendRequest.findById(request._id)
    .populate('sender', '_id username displayName avatarUrl presence')
    .populate('receiver', '_id username displayName avatarUrl presence')
    .lean();
}

export async function rejectFriendRequest(userId, requestId) {
  const request = await FriendRequest.findById(requestId);
  if (!request) throw ApiError.notFound('Friend request not found.', 'REQUEST_NOT_FOUND');
  if (request.status !== 'pending') {
    throw ApiError.badRequest('This friend request is no longer pending.', 'REQUEST_CLOSED');
  }
  if (String(request.receiver) !== String(userId)) {
    throw ApiError.forbidden('Only the recipient can reject this friend request.', 'FORBIDDEN');
  }
  request.status = 'rejected';
  request.respondedAt = new Date();
  await request.save();
  return request;
}

export async function cancelFriendRequest(userId, requestId) {
  const request = await FriendRequest.findById(requestId);
  if (!request) throw ApiError.notFound('Friend request not found.', 'REQUEST_NOT_FOUND');
  if (request.status !== 'pending') {
    throw ApiError.badRequest('Only pending requests can be cancelled.', 'REQUEST_CLOSED');
  }
  if (String(request.sender) !== String(userId)) {
    throw ApiError.forbidden('Only the sender can cancel this friend request.', 'FORBIDDEN');
  }
  request.status = 'cancelled';
  request.respondedAt = new Date();
  await request.save();
}

export async function removeFriend(userId, friendId) {
  await Promise.all([
    User.updateOne({ _id: userId }, { $pull: { friends: friendId } }),
    User.updateOne({ _id: friendId }, { $pull: { friends: userId } }),
  ]);
}
