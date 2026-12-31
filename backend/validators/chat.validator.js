import { z } from 'zod';
import { objectIdSchema } from './common.validator.js';

export const createConversationSchema = z.object({
  participantId: objectIdSchema,
});

export const conversationIdParamSchema = z.object({
  conversationId: objectIdSchema,
});

export const messagesQuerySchema = z.object({
  cursor: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(60).default(30),
});
