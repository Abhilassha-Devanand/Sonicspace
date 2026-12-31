import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const songIdParamSchema = z.object({ songId: objectIdSchema });
export const artistIdParamSchema = z.object({ artistId: objectIdSchema });
export const albumIdParamSchema = z.object({ albumId: objectIdSchema });

export const listSongsQuerySchema = paginationQuerySchema.extend({
  genre: z.string().trim().toLowerCase().optional(),
  sort: z.enum(['popular', 'newest', 'title']).default('popular'),
  artist: objectIdSchema.optional(),
  album: objectIdSchema.optional(),
});

export const recordPlaySchema = z.object({
  durationListenedSec: z.coerce.number().min(0).max(7200),
  source: z.enum(['solo', 'playlist', 'album', 'room']).default('solo'),
  roomId: objectIdSchema.optional(),
});

export const searchQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1, 'Search query is required.').max(80),
  type: z.enum(['all', 'songs', 'artists', 'albums', 'playlists', 'users']).default('all'),
});
