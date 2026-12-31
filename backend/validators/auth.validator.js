import { z } from 'zod';

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters.')
    .max(24, 'Username must be at most 24 characters.')
    .regex(/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores.'),
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name is required.')
    .max(50, 'Display name must be at most 50 characters.'),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be at most 72 characters.')
    .regex(/[A-Za-z]/, 'Password must include at least one letter.')
    .regex(/[0-9]/, 'Password must include at least one number.'),
});

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3, 'Email or username is required.').optional(),
    email: z.string().trim().toLowerCase().email().optional(),
    password: z.string().min(1, 'Password is required.'),
    adminPortal: z.boolean().optional().default(false),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: 'Email or username is required.',
    path: ['identifier'],
  });

export const mfaVerifyLoginSchema = z.object({
  mfaToken: z.string().min(10, 'MFA challenge token is required.'),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit authenticator code.'),
});

export const mfaCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit authenticator code.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Reset token is required.'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be at most 72 characters.')
    .regex(/[A-Za-z]/, 'Password must include at least one letter.')
    .regex(/[0-9]/, 'Password must include at least one number.'),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(16, 'Invitation token is required.'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(24)
    .regex(/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores.'),
  displayName: z.string().trim().min(1).max(50),
  password: z
    .string()
    .min(10, 'Staff password must be at least 10 characters.')
    .max(72)
    .regex(/[A-Za-z]/, 'Password must include at least one letter.')
    .regex(/[0-9]/, 'Password must include at least one number.'),
});
