import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export async function createNotification(
  io,
  {
    recipient,
    type,
    title,
    message,
    link = '',
    relatedSubmission = null,
    relatedSong = null,
  }
) {
  const notification = await Notification.create({
    recipient,
    type,
    title,
    message,
    link,
    relatedSubmission,
    relatedSong,
  });

  const payload = notification.toObject();
  io?.to(`user:${String(recipient)}`).emit('notification:new', { notification: payload });
  return payload;
}

export async function notifyAllAdmins(io, data) {
  const admins = await User.find({
    role: { $in: ['admin', 'super_admin'] },
    accountStatus: { $ne: 'suspended' },
  })
    .select('_id')
    .lean();
  if (!admins.length) return [];

  return Promise.all(
    admins.map((admin) =>
      createNotification(io, {
        recipient: admin._id,
        ...data,
      })
    )
  );
}

export async function listUserNotifications(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 20, maxLimit: 50 });
  const filter = { recipient: userId };

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: userId, read: false }),
  ]);

  return {
    notifications,
    unreadCount,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getUnreadNotificationCount(userId) {
  const unreadCount = await Notification.countDocuments({ recipient: userId, read: false });
  return { unreadCount };
}

export async function markNotificationRead(userId, notificationId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  ).lean();
  return updated;
}

export async function markAllNotificationsRead(userId) {
  await Notification.updateMany(
    { recipient: userId, read: false },
    { $set: { read: true, readAt: new Date() } }
  );
}
