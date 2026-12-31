import { z } from 'zod';
import { objectIdSchema } from './common.validator.js';

export const playlistIdParamSchema = z.object({
  playlistId: objectIdSchema,
});

export const playlistTrackParamSchema = z.object({
  playlistId: objectIdSchema,
  songId: objectIdSchema,
});

export const createPlaylistSchema = z.object({
  name: z.string().trim().min(1, 'Playlist name is required.').max(80),
  description: z.string().trim().max(400).optional().default(''),
  isPublic: z.boolean().optional().default(true),
  coverImageUrl: z.string().url().or(z.literal('')).optional().default(''),
});

export const updatePlaylistSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(400).optional(),
    isPublic: z.boolean().optional(),
    coverImageUrl: z.string().url().or(z.literal('')).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const addTrackSchema = z.object({
  songId: objectIdSchema,
});

export const reorderTracksSchema = z.object({
  songIds: z.array(objectIdSchema).min(1),
});
