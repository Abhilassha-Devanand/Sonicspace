import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AdminSession from '../models/AdminSession.js';
import AdminInvitation from '../models/AdminInvitation.js';
import { env } from '../config/env.js';
import { getEffectivePermissions, isStaffRole } from '../config/permissions.js';
import { ApiError } from '../utils/ApiError.js';
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from '../utils/totp.js';
import { recordAuditLog } from './audit.service.js';

const BCRYPT_ROUNDS = 12;
const MAX_ACTIVE_SESSIONS = 5;
export const REFRESH_COOKIE_NAME = 'sonicspace_refresh';

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getSecrets() {
  if (!env.JWT_ACCESS_SECRET || !env.JWT_REFRESH_SECRET) {
    throw new ApiError(
      500,
      'JWT secrets are not configured in environment variables.',
      'CONFIG_ERROR'
    );
  }
  return {
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
  };
}

export function signAccessToken(user) {
  const { accessSecret } = getSecrets();
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role || 'user',
      type: 'access',
    },
    accessSecret,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
}

export function signRefreshToken(user, familyId) {
  const { refreshSecret } = getSecrets();
  return jwt.sign(
    {
      sub: String(user._id),
      fid: familyId,
      jti: crypto.randomUUID(),
      type: 'refresh',
    },
    refreshSecret,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN }
  );
}

function signMfaChallengeToken(user) {
  const { accessSecret } = getSecrets();
  return jwt.sign(
    {
      sub: String(user._id),
      type: 'mfa_challenge',
    },
    accessSecret,
    { expiresIn: '5m' }
  );
}

function getRefreshExpiryDate(token) {
  const decoded = jwt.decode(token);
  return decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}

export function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.IS_PROD ? true : env.COOKIE_SECURE,
    sameSite: env.IS_PROD ? 'none' : env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function sanitizeUser(userDoc) {
  const user = typeof userDoc.toJSON === 'function' ? userDoc.toJSON() : { ...userDoc };
  delete user.passwordHash;
  delete user.refreshTokens;
  delete user.avatarPublicId;
  delete user.mfaSecret;
  delete user.passwordResetTokenHash;
  delete user.passwordResetExpiresAt;
  user.resolvedPermissions = getEffectivePermissions(user);
  return user;
}

export async function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

async function issueSession(
  user,
  { userAgent = '', ipAddress = '', existingFamilyId = null, mfaVerified = false } = {}
) {
  const familyId = existingFamilyId || crypto.randomUUID();
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, familyId);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = getRefreshExpiryDate(refreshToken);

  const now = new Date();
  const validExisting = (user.refreshTokens || []).filter((entry) => entry.expiresAt > now);
  validExisting.push({
    tokenHash,
    familyId,
    expiresAt,
    createdAt: now,
    userAgent: String(userAgent || '').slice(0, 200),
  });

  const cappedTokens = validExisting.slice(-MAX_ACTIVE_SESSIONS);
  if (user.isNew) {
    user.refreshTokens = cappedTokens;
    user.presence = {
      ...(user.presence?.toObject ? user.presence.toObject() : user.presence),
      lastActiveAt: now,
    };
    await user.save();
  } else {
    // Atomic update avoids Mongoose VersionError under concurrent multi-tab refreshes
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          refreshTokens: cappedTokens,
          'presence.lastActiveAt': now,
        },
      }
    );
    user.refreshTokens = cappedTokens;
  }

  if (isStaffRole(user.role)) {
    if (existingFamilyId) {
      await AdminSession.updateOne(
        { tokenFamilyId: existingFamilyId, revokedAt: null },
        { $set: { lastUsedAt: now, expiresAt } }
      ).catch(() => {});
    } else {
      await AdminSession.create({
        user: user._id,
        tokenFamilyId: familyId,
        roleAtIssue: user.role,
        mfaVerified,
        userAgent: String(userAgent || '').slice(0, 200),
        ipAddress: String(ipAddress || '').slice(0, 80),
        lastUsedAt: now,
        expiresAt,
      }).catch(() => {});
    }
  }

  return { accessToken, refreshToken, user: sanitizeUser(user) };
}

export async function registerUser({ username, displayName, email, password }, meta = {}) {
  const existing = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }],
  }).lean();

  if (existing) {
    if (existing.email === email.toLowerCase()) {
      throw ApiError.conflict('An account with that email already exists.', 'EMAIL_TAKEN');
    }
    throw ApiError.conflict('That username is already taken.', 'USERNAME_TAKEN');
  }

  const passwordHash = await hashPassword(password);
  // Public registration ALWAYS assigns role "user" regardless of any extra request fields
  const user = new User({
    username: username.toLowerCase(),
    displayName,
    email: email.toLowerCase(),
    passwordHash,
    role: 'user',
    accountStatus: 'active',
  });

  return issueSession(user, meta);
}

export async function loginUser({ identifier, email, password, adminPortal = false }, meta = {}) {
  const lookup = (identifier || email || '').toLowerCase().trim();
  const user = await User.findOne({
    $or: [{ email: lookup }, { username: lookup }],
  }).select('+passwordHash +refreshTokens +mfaSecret');

  if (!user) {
    throw ApiError.unauthorized('Invalid email/username or password.', 'INVALID_CREDENTIALS');
  }

  if (user.accountStatus === 'suspended') {
    throw ApiError.forbidden(
      user.suspensionReason
        ? `Account suspended: ${user.suspensionReason}`
        : 'Your account has been suspended by an administrator.',
      'ACCOUNT_SUSPENDED'
    );
  }

  const matches = await verifyPassword(password, user.passwordHash);
  if (!matches) {
    throw ApiError.unauthorized('Invalid email/username or password.', 'INVALID_CREDENTIALS');
  }

  if (adminPortal && !isStaffRole(user.role)) {
    throw ApiError.forbidden(
      'This login portal is restricted to SonicSpace staff accounts.',
      'ADMIN_ONLY'
    );
  }

  // Require TOTP verification when MFA is enabled on the account
  if (user.mfaEnabled && user.mfaSecret) {
    return {
      mfaRequired: true,
      mfaToken: signMfaChallengeToken(user),
      user: { _id: user._id, username: user.username, role: user.role },
    };
  }

  const session = await issueSession(user, { ...meta, mfaVerified: false });

  if (isStaffRole(user.role)) {
    recordAuditLog({
      actor: user._id,
      actorRole: user.role,
      action: 'staff_login',
      targetResource: 'AdminSession',
      targetResourceId: String(user._id),
      metadata: { adminPortal, mfaEnabled: Boolean(user.mfaEnabled) },
    });
  }

  return session;
}

export async function verifyMfaLogin({ mfaToken, code }, meta = {}) {
  const { accessSecret } = getSecrets();
  let payload;
  try {
    payload = jwt.verify(mfaToken, accessSecret);
  } catch {
    throw ApiError.unauthorized('MFA challenge expired. Please sign in again.', 'MFA_EXPIRED');
  }

  if (payload.type !== 'mfa_challenge' || !payload.sub) {
    throw ApiError.unauthorized('Invalid MFA challenge token.', 'INVALID_TOKEN');
  }

  const user = await User.findById(payload.sub).select('+refreshTokens +mfaSecret');
  if (!user || !user.mfaEnabled || !user.mfaSecret) {
    throw ApiError.unauthorized('MFA is not active for this account.', 'MFA_NOT_ENABLED');
  }
  if (user.accountStatus === 'suspended') {
    throw ApiError.forbidden('Account is suspended.', 'ACCOUNT_SUSPENDED');
  }

  if (!verifyTotpCode(user.mfaSecret, code)) {
    throw ApiError.unauthorized('Invalid 6-digit authenticator code.', 'INVALID_MFA_CODE');
  }

  return issueSession(user, { ...meta, mfaVerified: true });
}

export async function setupMfa(userId) {
  const user = await User.findById(userId).select('email username mfaEnabled');
  if (!user) throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');

  const secret = generateTotpSecret(20);
  await User.updateOne({ _id: userId }, { $set: { mfaSecret: secret } });

  return {
    secret,
    otpauthUri: buildOtpAuthUri({
      secret,
      accountName: user.email || user.username,
      issuer: 'SonicSpace',
    }),
  };
}

export async function enableMfa(userId, code) {
  const user = await User.findById(userId).select('+mfaSecret');
  if (!user || !user.mfaSecret) {
    throw ApiError.badRequest('Run MFA setup first to generate a secret.', 'MFA_SETUP_REQUIRED');
  }
  if (!verifyTotpCode(user.mfaSecret, code)) {
    throw ApiError.badRequest('Invalid 6-digit code. Check your authenticator app.', 'INVALID_MFA_CODE');
  }
  user.mfaEnabled = true;
  await user.save();

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'mfa_enabled',
    targetResource: 'User',
    targetResourceId: String(user._id),
  });
  return { mfaEnabled: true };
}

export async function disableMfa(userId, code) {
  const user = await User.findById(userId).select('+mfaSecret');
  if (!user || !user.mfaEnabled) {
    return { mfaEnabled: false };
  }
  if (!verifyTotpCode(user.mfaSecret, code)) {
    throw ApiError.badRequest('Invalid 6-digit authenticator code.', 'INVALID_MFA_CODE');
  }
  user.mfaEnabled = false;
  user.mfaSecret = '';
  await user.save();

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'mfa_disabled',
    targetResource: 'User',
    targetResourceId: String(user._id),
  });
  return { mfaEnabled: false };
}

export async function rotateRefreshToken(rawToken, meta = {}) {
  if (!rawToken) {
    throw ApiError.unauthorized('Refresh token missing.', 'REFRESH_TOKEN_MISSING');
  }

  const { refreshSecret } = getSecrets();
  let payload;
  try {
    payload = jwt.verify(rawToken, refreshSecret);
  } catch {
    throw ApiError.unauthorized('Refresh token is invalid or expired.', 'INVALID_REFRESH_TOKEN');
  }

  if (payload.type !== 'refresh' || !payload.sub || !payload.fid) {
    throw ApiError.unauthorized('Malformed refresh token.', 'INVALID_REFRESH_TOKEN');
  }

  const user = await User.findById(payload.sub).select('+refreshTokens');
  if (!user) {
    throw ApiError.unauthorized('Account no longer exists.', 'USER_NOT_FOUND');
  }

  if (user.accountStatus === 'suspended') {
    throw ApiError.forbidden('Account is suspended.', 'ACCOUNT_SUSPENDED');
  }

  const tokenHash = hashToken(rawToken);
  const idx = (user.refreshTokens || []).findIndex(
    (entry) => entry.tokenHash === tokenHash && entry.expiresAt > new Date()
  );

  if (idx === -1) {
    user.refreshTokens = (user.refreshTokens || []).filter(
      (entry) => entry.familyId !== payload.fid
    );
    await Promise.all([
      user.save(),
      AdminSession.updateMany({ tokenFamilyId: payload.fid }, { $set: { revokedAt: new Date() } }),
    ]);
    throw ApiError.unauthorized(
      'Session invalidated due to token reuse. Please sign in again.',
      'REFRESH_TOKEN_REUSED'
    );
  }

  user.refreshTokens.splice(idx, 1);
  return issueSession(user, { ...meta, existingFamilyId: payload.fid });
}

export async function logoutSession(rawToken) {
  if (!rawToken) return;
  try {
    const { refreshSecret } = getSecrets();
    const payload = jwt.verify(rawToken, refreshSecret, { ignoreExpiration: true });
    if (!payload?.sub) return;
    const tokenHash = hashToken(rawToken);
    await Promise.all([
      User.updateOne({ _id: payload.sub }, { $pull: { refreshTokens: { tokenHash } } }),
      payload.fid
        ? AdminSession.updateMany(
            { tokenFamilyId: payload.fid, revokedAt: null },
            { $set: { revokedAt: new Date() } }
          )
        : Promise.resolve(),
    ]);
  } catch {
    // Best-effort revocation; cookie will still be cleared
  }
}

export async function logoutAllSessions(userId) {
  await Promise.all([
    User.updateOne({ _id: userId }, { $set: { refreshTokens: [] } }),
    AdminSession.updateMany(
      { user: userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    ),
  ]);
}

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '_id email username passwordResetTokenHash passwordResetExpiresAt'
  );
  // Always return generic message to avoid user enumeration
  if (!user) return { resetIssued: false };

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30m
  await user.save();

  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;
  if (!env.IS_PROD && !env.IS_TEST) {
    console.log(`[PasswordReset] Recovery link prepared for @${user.username}: ${resetUrl}`);
  }
  return { resetIssued: true, ...(env.IS_TEST ? { testToken: rawToken } : {}) };
}

export async function resetPassword({ token, newPassword }) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +refreshTokens +passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw ApiError.badRequest('Reset link is invalid or has expired.', 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordResetTokenHash = '';
  user.passwordResetExpiresAt = null;
  user.refreshTokens = [];
  await Promise.all([
    user.save(),
    AdminSession.updateMany(
      { user: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    ),
  ]);
}

export async function getInvitationPreview(rawToken) {
  const tokenHash = hashToken(rawToken);
  const invite = await AdminInvitation.findOne({ tokenHash })
    .populate('invitedBy', 'displayName username')
    .lean();

  if (!invite) {
    throw ApiError.notFound('Invitation not found.', 'INVITE_NOT_FOUND');
  }
  if (invite.status !== 'pending') {
    throw ApiError.badRequest(`This invitation has already been ${invite.status}.`, 'INVITE_USED');
  }
  if (invite.expiresAt < new Date()) {
    await AdminInvitation.updateOne({ _id: invite._id }, { $set: { status: 'expired' } });
    throw ApiError.badRequest('This invitation has expired.', 'INVITE_EXPIRED');
  }

  return {
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expiresAt,
    invitedBy: invite.invitedBy,
  };
}

export async function acceptInvitation({ token, username, displayName, password }, meta = {}) {
  const tokenHash = hashToken(token);
  const invite = await AdminInvitation.findOne({ tokenHash }).select('+tokenHash');

  if (!invite) {
    throw ApiError.notFound('Invitation token is invalid.', 'INVITE_NOT_FOUND');
  }
  if (invite.status !== 'pending') {
    throw ApiError.badRequest(`This invitation has already been ${invite.status}.`, 'INVITE_USED');
  }
  if (invite.expiresAt < new Date()) {
    invite.status = 'expired';
    await invite.save();
    throw ApiError.badRequest('This invitation has expired.', 'INVITE_EXPIRED');
  }

  const existing = await User.findOne({
    $or: [{ email: invite.email }, { username: username.toLowerCase() }],
  });

  if (existing && existing.email !== invite.email) {
    throw ApiError.conflict('That username is already taken.', 'USERNAME_TAKEN');
  }

  const passwordHash = await hashPassword(password);
  let user;
  if (existing) {
    existing.role = invite.role;
    existing.passwordHash = passwordHash;
    existing.displayName = displayName;
    existing.accountStatus = 'active';
    user = existing;
  } else {
    user = new User({
      email: invite.email,
      username: username.toLowerCase(),
      displayName,
      passwordHash,
      role: invite.role,
      accountStatus: 'active',
    });
  }

  const session = await issueSession(user, meta);

  invite.status = 'accepted';
  invite.acceptedAt = new Date();
  invite.acceptedBy = user._id;
  await invite.save();

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'staff_invitation_accepted',
    targetResource: 'AdminInvitation',
    targetResourceId: String(invite._id),
    metadata: { role: invite.role, email: invite.email },
  });

  return session;
}

/**
 * Allows an already-registered, signed-in SonicSpace user whose email matches the
 * invitation to accept the moderator/admin role with one click (without creating a new password).
 */
export async function acceptInvitationAsExistingUser(currentUser, rawToken, meta = {}) {
  const tokenHash = hashToken(rawToken);
  const invite = await AdminInvitation.findOne({ tokenHash }).select('+tokenHash');

  if (!invite) {
    throw ApiError.notFound('Invitation token is invalid.', 'INVITE_NOT_FOUND');
  }
  if (invite.status !== 'pending') {
    throw ApiError.badRequest(`This invitation has already been ${invite.status}.`, 'INVITE_USED');
  }
  if (invite.expiresAt < new Date()) {
    invite.status = 'expired';
    await invite.save();
    throw ApiError.badRequest('This invitation has expired.', 'INVITE_EXPIRED');
  }

  const user = await User.findById(currentUser._id).select('+refreshTokens');
  if (!user) throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');

  if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
    throw ApiError.forbidden(
      'This invitation belongs to a different email address.',
      'INVITE_EMAIL_MISMATCH'
    );
  }

  user.role = invite.role;
  const session = await issueSession(user, meta);

  invite.status = 'accepted';
  invite.acceptedAt = new Date();
  invite.acceptedBy = user._id;
  await invite.save();

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'staff_invitation_accepted',
    targetResource: 'AdminInvitation',
    targetResourceId: String(invite._id),
    metadata: { role: invite.role, email: invite.email, existingAccount: true },
  });

  return session;
}

export async function declineInvitation(currentUser, rawToken) {
  const tokenHash = hashToken(rawToken);
  const invite = await AdminInvitation.findOne({ tokenHash }).select('+tokenHash');
  if (!invite) throw ApiError.notFound('Invitation not found.', 'INVITE_NOT_FOUND');
  if (invite.status !== 'pending') {
    throw ApiError.badRequest(`This invitation has already been ${invite.status}.`, 'INVITE_USED');
  }
  if (currentUser.email.toLowerCase() !== invite.email.toLowerCase()) {
    throw ApiError.forbidden(
      'This invitation belongs to a different email address.',
      'INVITE_EMAIL_MISMATCH'
    );
  }

  invite.status = 'revoked';
  await invite.save();

  await recordAuditLog({
    actor: currentUser._id,
    actorRole: currentUser.role,
    action: 'staff_invitation_declined',
    targetResource: 'AdminInvitation',
    targetResourceId: String(invite._id),
    metadata: { role: invite.role, email: invite.email },
  });
}

export async function getAuthenticatedUser(userId) {
  const user = await User.findById(userId)
    .select(
      '_id username displayName email avatarUrl bio role accountStatus permissions mfaEnabled privacy presence friends favoriteSongs savedAlbums followedArtists createdAt'
    )
    .populate({
      path: 'presence.currentSong',
      select: 'title coverImageUrl artist durationSec',
      populate: { path: 'artist', select: 'name' },
    })
    .lean();

  if (!user) {
    throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');
  }
  return {
    ...user,
    resolvedPermissions: getEffectivePermissions(user),
  };
}
