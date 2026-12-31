import User from '../models/User.js';
import FriendRequest from '../models/FriendRequest.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { deleteStoredImage, uploadImageBuffer } from '../config/storage.js';
import { hashPassword, verifyPassword } from './auth.service.js';

export async function searchUsers(currentUserId, query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 20, maxLimit: 50 });
  const pattern = new RegExp(escapeRegex(query.q), 'i');

  const filter = {
    _id: { $ne: currentUserId },
    $or: [{ username: pattern }, { displayName: pattern }],
  };

  const [users, total, currentUser, pendingRequests] = await Promise.all([
    User.find(filter)
      .select('_id username displayName avatarUrl bio presence.isOnline presence.lastActiveAt privacy')
      .sort({ 'presence.isOnline': -1, displayName: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
    User.findById(currentUserId).select('friends').lean(),
    FriendRequest.find({
      status: 'pending',
      $or: [{ sender: currentUserId }, { receiver: currentUserId }],
    })
      .select('sender receiver _id')
      .lean(),
  ]);

  const friendSet = new Set((currentUser?.friends || []).map(String));
  const pendingMap = new Map();
  for (const req of pendingRequests) {
    const isOutgoing = String(req.sender) === String(currentUserId);
    const otherId = String(isOutgoing ? req.receiver : req.sender);
    pendingMap.set(otherId, { requestId: req._id, direction: isOutgoing ? 'outgoing' : 'incoming' });
  }

  const items = users.map((u) => {
    const uid = String(u._id);
    let relationship = 'none';
    let requestId = null;
    if (friendSet.has(uid)) {
      relationship = 'friend';
    } else if (pendingMap.has(uid)) {
      const pending = pendingMap.get(uid);
      relationship = pending.direction === 'outgoing' ? 'pending_outgoing' : 'pending_incoming';
      requestId = pending.requestId;
    }
    return {
      ...u,
      relationship,
      requestId,
    };
  });

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getUserProfile(viewerId, targetUserId) {
  const user = await User.findById(targetUserId)
    .select(
      '_id username displayName avatarUrl bio privacy presence friends favoriteSongs savedAlbums followedArtists createdAt'
    )
    .populate({
      path: 'presence.currentSong',
      select: 'title coverImageUrl artist durationSec',
      populate: { path: 'artist', select: 'name' },
    })
    .lean();

  if (!user) {
    throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');
  }

  const isSelf = String(viewerId) === String(targetUserId);
  const isFriend = (user.friends || []).some((id) => String(id) === String(viewerId));

  let pendingRequest = null;
  if (!isSelf && !isFriend) {
    const pairKey = FriendRequest.buildPairKey(viewerId, targetUserId);
    const req = await FriendRequest.findOne({ pairKey, status: 'pending' }).lean();
    if (req) {
      pendingRequest = {
        _id: req._id,
        direction: String(req.sender) === String(viewerId) ? 'outgoing' : 'incoming',
      };
    }
  }

  const presence =
    isSelf || user.privacy?.showActivity !== false
      ? user.presence
      : { isOnline: user.presence?.isOnline || false, lastActiveAt: user.presence?.lastActiveAt };

  return {
    _id: user._id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    createdAt: user.createdAt,
    friendsCount: (user.friends || []).length,
    favoritesCount: (user.favoriteSongs || []).length,
    followedArtistsCount: (user.followedArtists || []).length,
    privacy: isSelf ? user.privacy : { showAnalytics: user.privacy?.showAnalytics ?? true },
    presence,
    relationship: isSelf
      ? 'self'
      : isFriend
      ? 'friend'
      : pendingRequest
      ? pendingRequest.direction === 'outgoing'
        ? 'pending_outgoing'
        : 'pending_incoming'
      : 'none',
    requestId: pendingRequest?._id || null,
  };
}

export async function updateProfile(userId, updates) {
  if (updates.username) {
    const conflict = await User.findOne({
      username: updates.username.toLowerCase(),
      _id: { $ne: userId },
    }).lean();
    if (conflict) {
      throw ApiError.conflict('That username is already taken.', 'USERNAME_TAKEN');
    }
  }

  const setDoc = {};
  if (updates.username !== undefined) setDoc.username = updates.username.toLowerCase();
  if (updates.displayName !== undefined) setDoc.displayName = updates.displayName;
  if (updates.bio !== undefined) setDoc.bio = updates.bio;
  if (updates.privacy) {
    if (updates.privacy.showActivity !== undefined) {
      setDoc['privacy.showActivity'] = updates.privacy.showActivity;
    }
    if (updates.privacy.allowFriendRequests !== undefined) {
      setDoc['privacy.allowFriendRequests'] = updates.privacy.allowFriendRequests;
    }
    if (updates.privacy.showAnalytics !== undefined) {
      setDoc['privacy.showAnalytics'] = updates.privacy.showAnalytics;
    }
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: setDoc },
    { new: true, runValidators: true }
  )
    .select('_id username displayName email avatarUrl bio role privacy presence createdAt')
    .lean();

  if (!updated) {
    throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');
  }
  return updated;
}

export async function updateAvatar(userId, file) {
  if (!file || !file.buffer) {
    throw ApiError.badRequest('Please attach an image file in the "avatar" field.', 'FILE_REQUIRED');
  }

  const existing = await User.findById(userId).select('avatarPublicId').lean();
  if (!existing) {
    throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');
  }

  const uploaded = await uploadImageBuffer(file.buffer, {
    folder: 'sonicspace/avatars',
    publicId: `user_${userId}`,
    mimetype: file.mimetype,
    originalname: file.originalname,
  });

  if (existing.avatarPublicId && existing.avatarPublicId !== uploaded.publicId) {
    await deleteStoredImage(existing.avatarPublicId);
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: { avatarUrl: uploaded.url, avatarPublicId: uploaded.publicId } },
    { new: true }
  )
    .select('_id username displayName email avatarUrl bio role privacy presence')
    .lean();

  return updated;
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash +refreshTokens');
  if (!user) {
    throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw ApiError.unauthorized('Current password is incorrect.', 'INVALID_PASSWORD');
  }

  user.passwordHash = await hashPassword(newPassword);
  // Revoke all refresh tokens after password change
  user.refreshTokens = [];
  await user.save();
}
