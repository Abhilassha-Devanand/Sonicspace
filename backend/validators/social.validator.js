import { z } from 'zod';
import { objectIdSchema } from './common.validator.js';

export const sendFriendRequestSchema = z.object({
  receiverId: objectIdSchema,
});

export const requestIdParamSchema = z.object({
  requestId: objectIdSchema,
});

export const friendIdParamSchema = z.object({
  friendId: objectIdSchema,
});
