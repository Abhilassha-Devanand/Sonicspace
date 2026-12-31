import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const userIdParamSchema = z.object({
  userId: objectIdSchema,
});

export const searchUsersQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1, 'Search query is required.').max(60),
});

export const updateProfileSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(24)
      .regex(/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores.')
      .optional(),
    displayName: z.string().trim().min(1).max(50).optional(),
    bio: z.string().trim().max(280).optional(),
    privacy: z
      .object({
        showActivity: z.boolean().optional(),
        allowFriendRequests: z.boolean().optional(),
        showAnalytics: z.boolean().optional(),
      })
      .optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one profile field to update.',
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .max(72, 'New password must be at most 72 characters.')
    .regex(/[A-Za-z]/, 'Password must include at least one letter.')
    .regex(/[0-9]/, 'Password must include at least one number.'),
});
