import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const MESSAGE_POPULATE = [
  { path: 'sender', select: '_id username displayName avatarUrl' },
  {
    path: 'sharedSong',
    select: 'title coverImageUrl durationSec artist album audioUrl',
    populate: [
      { path: 'artist', select: 'name' },
      { path: 'album', select: 'title coverImageUrl' },
    ],
  },
  {
    path: 'sharedPlaylist',
    select: 'name description coverImageUrl tracks owner isPublic',
    populate: { path: 'owner', select: 'username displayName' },
  },
];

export async function assertConversationMember(conversationId, userId) {
  const conversation = await Conversation.findById(conversationId).lean();
  if (!conversation) {
    throw ApiError.notFound('Conversation not found.', 'CONVERSATION_NOT_FOUND');
  }
  const isMember = conversation.participants.some((id) => String(id) === String(userId));
  if (!isMember) {
    throw ApiError.forbidden('You are not a participant in this conversation.', 'FORBIDDEN');
  }
  return conversation;
}

export async function getOrCreateConversation(userId, participantId) {
  if (String(userId) === String(participantId)) {
    throw ApiError.badRequest('Cannot create a conversation with yourself.', 'SELF_CONVERSATION');
  }
  const target = await User.findById(participantId).select('_id').lean();
  if (!target) {
    throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');
  }

  const participantKey = Conversation.buildParticipantKey(userId, participantId);
  let conversation = await Conversation.findOne({ participantKey })
    .populate('participants', '_id username displayName avatarUrl presence.isOnline presence.lastActiveAt')
    .populate({ path: 'lastMessage', populate: MESSAGE_POPULATE });

  if (!conversation) {
    const created = await Conversation.create({
      participants: [userId, participantId],
      participantKey,
      unreadCounts: { [String(userId)]: 0, [String(participantId)]: 0 },
    });
    conversation = await Conversation.findById(created._id)
      .populate('participants', '_id username displayName avatarUrl presence.isOnline presence.lastActiveAt')
      .populate({ path: 'lastMessage', populate: MESSAGE_POPULATE });
  }

  return conversation.toObject({ flattenMaps: true });
}

export async function listUserConversations(userId) {
  const conversations = await Conversation.find({ participants: userId })
    .populate('participants', '_id username displayName avatarUrl presence.isOnline presence.lastActiveAt')
    .populate({
      path: 'lastMessage',
      select: 'type content sender createdAt sharedSong sharedPlaylist',
    })
    .sort({ lastMessageAt: -1 })
    .lean();

  return conversations.map((c) => ({
    ...c,
    unreadCount: Number(c.unreadCounts?.[String(userId)] || 0),
  }));
}

export async function getConversationMessages(userId, conversationId, { cursor, limit = 30 }) {
  await assertConversationMember(conversationId, userId);

  const filter = { conversation: conversationId };
  if (cursor) {
    filter.createdAt = { $lt: new Date(cursor) };
  }

  const docs = await Message.find(filter)
    .populate(MESSAGE_POPULATE)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const pageDocs = hasMore ? docs.slice(0, limit) : docs;
  const nextCursor = hasMore ? pageDocs[pageDocs.length - 1].createdAt.toISOString() : null;

  // Return chronologically ascending for chat view rendering
  return {
    messages: pageDocs.reverse(),
    nextCursor,
    hasMore,
  };
}

export async function createConversationMessage({
  conversationId,
  senderId,
  clientMessageId,
  type = 'text',
  content = '',
  sharedSongId = null,
  sharedPlaylistId = null,
}) {
  const conversation = await assertConversationMember(conversationId, senderId);

  // Deduplication check on clientMessageId
  if (clientMessageId) {
    const existing = await Message.findOne({ sender: senderId, clientMessageId })
      .populate(MESSAGE_POPULATE)
      .lean();
    if (existing) {
      return { message: existing, conversation, deduplicated: true };
    }
  }

  const created = await Message.create({
    conversation: conversationId,
    sender: senderId,
    clientMessageId: clientMessageId || undefined,
    type,
    content: content.trim(),
    sharedSong: type === 'song' ? sharedSongId : null,
    sharedPlaylist: type === 'playlist' ? sharedPlaylistId : null,
    readBy: [{ user: senderId, readAt: new Date() }],
  });

  const recipientId = conversation.participants.find((id) => String(id) !== String(senderId));
  const update = {
    $set: {
      lastMessage: created._id,
      lastMessageAt: created.createdAt,
    },
  };
  if (recipientId) {
    update.$inc = { [`unreadCounts.${String(recipientId)}`]: 1 };
  }

  const updatedConv = await Conversation.findByIdAndUpdate(conversationId, update, {
    new: true,
  }).lean();

  const message = await Message.findById(created._id).populate(MESSAGE_POPULATE).lean();
  return { message, conversation: updatedConv, deduplicated: false };
}

export async function markConversationRead(userId, conversationId) {
  await assertConversationMember(conversationId, userId);

  const now = new Date();
  await Promise.all([
    Message.updateMany(
      {
        conversation: conversationId,
        sender: { $ne: userId },
        'readBy.user': { $ne: userId },
      },
      {
        $push: { readBy: { user: userId, readAt: now } },
      }
    ),
    Conversation.updateOne(
      { _id: conversationId },
      { $set: { [`unreadCounts.${String(userId)}`]: 0 } }
    ),
  ]);

  return { readAt: now };
}

export async function getTotalUnreadCount(userId) {
  const uid = String(userId);
  const conversations = await Conversation.find({ participants: userId })
    .select('unreadCounts')
    .lean();

  const totalUnread = conversations.reduce(
    (sum, c) => sum + Number(c.unreadCounts?.[uid] || 0),
    0
  );
  return { totalUnread };
}

export { MESSAGE_POPULATE };
