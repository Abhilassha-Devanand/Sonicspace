import { z } from 'zod';
import { objectIdSchema } from './common.validator.js';

export const roomIdParamSchema = z.object({
  roomId: objectIdSchema,
});

export const roomCodeParamSchema = z.object({
  roomCode: z.string().trim().toUpperCase().min(4).max(10),
});

export const queueItemParamSchema = z.object({
  roomId: objectIdSchema,
  queueItemId: objectIdSchema,
});

export const participantRoleParamSchema = z.object({
  roomId: objectIdSchema,
  userId: objectIdSchema,
});

export const createRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters.').max(60),
  description: z.string().trim().max(280).optional().default(''),
  isPrivate: z.boolean().optional().default(false),
  inviteOnly: z.boolean().optional().default(false),
  maxParticipants: z.coerce.number().int().min(2).max(100).optional().default(25),
  settings: z
    .object({
      allowParticipantQueueAdd: z.boolean().optional(),
      requireApprovalForQueue: z.boolean().optional(),
      allowCoHostControl: z.boolean().optional(),
      repeatMode: z.enum(['off', 'all', 'one']).optional(),
    })
    .optional(),
  initialSongId: objectIdSchema.optional(),
});

export const joinRoomSchema = z
  .object({
    roomId: objectIdSchema.optional(),
    roomCode: z.string().trim().toUpperCase().min(4).max(10).optional(),
  })
  .refine((data) => Boolean(data.roomId || data.roomCode), {
    message: 'Provide either a roomId or a roomCode.',
  });

export const updateRoomSettingsSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(280).optional(),
  isPrivate: z.boolean().optional(),
  inviteOnly: z.boolean().optional(),
  maxParticipants: z.coerce.number().int().min(2).max(100).optional(),
  settings: z
    .object({
      allowParticipantQueueAdd: z.boolean().optional(),
      requireApprovalForQueue: z.boolean().optional(),
      allowCoHostControl: z.boolean().optional(),
      repeatMode: z.enum(['off', 'all', 'one']).optional(),
    })
    .optional(),
});

export const addQueueItemSchema = z.object({
  songId: objectIdSchema,
});

export const updateParticipantRoleSchema = z.object({
  role: z.enum(['cohost', 'listener']),
});
