import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as notificationService from '../services/notification.service.js';

export const list = asyncHandler(async (req, res) => {
  const data = await notificationService.listUserNotifications(req.user._id, req.query);
  return sendResponse(res, {
    message: 'Notifications retrieved',
    data: { notifications: data.notifications, unreadCount: data.unreadCount },
    meta: data.meta,
  });
});

export const unreadCount = asyncHandler(async (req, res) => {
  const data = await notificationService.getUnreadNotificationCount(req.user._id);
  return sendResponse(res, { message: 'Unread count retrieved', data });
});

export const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationRead(req.user._id, req.params.id);
  return sendResponse(res, { message: 'Notification marked read', data: { notification } });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await notificationService.markAllNotificationsRead(req.user._id);
  return sendResponse(res, { message: 'All notifications marked read' });
});
