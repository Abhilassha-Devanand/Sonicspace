import crypto from 'node:crypto';
import MusicSubmission from '../models/MusicSubmission.js';
import CommunityArtist from '../models/CommunityArtist.js';
import CommunityAlbum from '../models/CommunityAlbum.js';
import Artist from '../models/Artist.js';
import Album from '../models/Album.js';
import Song from '../models/Song.js';
import User from '../models/User.js';
import ListeningHistory from '../models/ListeningHistory.js';
import ContentReport from '../models/ContentReport.js';
import ModerationAuditLog from '../models/ModerationAuditLog.js';
import AuditLog from '../models/AuditLog.js';
import AdminInvitation from '../models/AdminInvitation.js';
import AdminSession from '../models/AdminSession.js';
import PlatformSetting from '../models/PlatformSetting.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { deleteStoredAudio, deleteStoredImage } from '../config/storage.js';
import { createNotification } from './notification.service.js';
import { recordAuditLog } from './audit.service.js';
import { hashToken } from './auth.service.js';

function slugify(value, fallback = 'community') {
  const clean = String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${clean || fallback}-${crypto.randomBytes(3).toString('hex')}`;
}

const DEFAULT_SETTINGS = [
  { key: 'allowCommunitySubmissions', value: true, description: 'Allow users to submit new tracks in Community Studio' },
  { key: 'dailySubmissionLimit', value: 10, description: 'Maximum track submissions per user per 24h' },
  { key: 'requireMfaForStaff', value: false, description: 'Prompt staff accounts to enable TOTP MFA' },
  { key: 'maxRoomParticipants', value: 25, description: 'Default max listeners per room' },
  { key: 'maintenanceMode', value: false, description: 'Display maintenance banner to non-staff users' },
];

export async function getAdminDashboard() {
  const [
    userStats,
    totalSongs,
    totalAlbums,
    totalArtists,
    statusAgg,
    openReports,
    publishedCommunityTracks,
    recentSubmissions,
    recentAuditLogs,
  ] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          activeUsers: {
            $sum: { $cond: [{ $ne: ['$accountStatus', 'suspended'] }, 1, 0] },
          },
          suspendedUsers: {
            $sum: { $cond: [{ $eq: ['$accountStatus', 'suspended'] }, 1, 0] },
          },
          moderatorsCount: {
            $sum: { $cond: [{ $eq: ['$role', 'moderator'] }, 1, 0] },
          },
          adminsCount: {
            $sum: { $cond: [{ $in: ['$role', ['admin', 'super_admin']] }, 1, 0] },
          },
        },
      },
    ]),
    Song.countDocuments({ publicationStatus: { $ne: 'removed' } }),
    Album.countDocuments(),
    Artist.countDocuments(),
    MusicSubmission.aggregate([
      { $group: { _id: '$submissionStatus', count: { $sum: 1 } } },
    ]),
    ContentReport.countDocuments({ status: { $in: ['open', 'reviewing'] } }),
    Song.countDocuments({ isCommunity: true, publicationStatus: 'published' }),
    MusicSubmission.find()
      .populate('userId', '_id username displayName avatarUrl')
      .sort({ submittedAt: -1, createdAt: -1 })
      .limit(8)
      .lean(),
    AuditLog.find()
      .populate('actor', '_id username displayName role')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const counts = statusAgg.reduce((acc, row) => {
    acc[row._id] = row.count;
    return acc;
  }, {});
  const u = userStats[0] || {
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
    moderatorsCount: 0,
    adminsCount: 0,
  };

  return {
    totalUsers: u.totalUsers,
    activeUsers: u.activeUsers,
    suspendedUsers: u.suspendedUsers,
    moderatorsCount: u.moderatorsCount,
    adminsCount: u.adminsCount,
    totalSongs,
    totalAlbums,
    totalArtists,
    totalSubmissions: Object.values(counts).reduce((sum, n) => sum + n, 0),
    pendingSubmissions: (counts.pending_review || 0) + (counts.under_review || 0),
    pendingReviewCount: counts.pending_review || 0,
    underReviewCount: counts.under_review || 0,
    changesRequestedCount: counts.changes_requested || 0,
    approvedSubmissions: counts.approved || 0,
    rejectedSubmissions: counts.rejected || 0,
    removedSubmissions: counts.removed || 0,
    publishedCommunityTracks,
    openReports,
    recentSubmissions,
    recentAuditLogs,
  };
}

// Keep backward-compatible alias used by earlier /overview route
export const getAdminOverview = getAdminDashboard;

export async function listAllSubmissions(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 20, maxLimit: 100 });
  const filter = {};
  if (query.status && query.status !== 'all') {
    filter.submissionStatus = query.status;
  }
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ songTitle: pattern }, { artistName: pattern }, { genre: pattern }];
  }

  const [submissions, total] = await Promise.all([
    MusicSubmission.find(filter)
      .populate('userId', '_id username displayName email avatarUrl')
      .populate('reviewedBy', '_id username displayName role')
      .populate('publishedSong', '_id title playCount publicationStatus')
      .sort({ submittedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MusicSubmission.countDocuments(filter),
  ]);

  return { submissions, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function getAdminSubmissionDetail(submissionId) {
  const submission = await MusicSubmission.findById(submissionId)
    .populate('userId', '_id username displayName email avatarUrl createdAt')
    .populate('reviewedBy', '_id username displayName role')
    .populate('statusHistory.changedBy', '_id username displayName role')
    .populate('publishedSong', '_id title playCount likesCount publicationStatus')
    .lean();

  if (!submission) {
    throw ApiError.notFound('Submission not found.', 'SUBMISSION_NOT_FOUND');
  }

  const [auditLogs, reports] = await Promise.all([
    ModerationAuditLog.find({ submission: submission._id })
      .populate('actor', '_id username displayName')
      .sort({ createdAt: -1 })
      .lean(),
    ContentReport.find({
      $or: [
        { submission: submission._id },
        ...(submission.publishedSong ? [{ song: submission.publishedSong._id }] : []),
      ],
    })
      .populate('reporter', '_id username displayName')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return { submission, auditLogs, reports };
}

async function publishApprovedSubmission(
  submission,
  { featuredArtist = false, verifyArtist = false } = {}
) {
  const submitter = await User.findById(submission.userId).select('avatarUrl').lean();

  let communityArtist = await CommunityArtist.findOne({ userId: submission.userId });
  if (!communityArtist) {
    const artistSlug = slugify(submission.artistName, 'artist');
    const coreArtist = await Artist.create({
      name: submission.artistName,
      slug: artistSlug,
      bio: submission.artistBio || '',
      imageUrl:
        submission.artworkUrl ||
        submitter?.avatarUrl ||
        'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
      genres: [submission.genre],
      verified: Boolean(verifyArtist),
      isCommunity: true,
    });

    communityArtist = await CommunityArtist.create({
      userId: submission.userId,
      artistRef: coreArtist._id,
      artistName: submission.artistName,
      slug: artistSlug,
      biography: submission.artistBio || '',
      profileImage: coreArtist.imageUrl,
      genres: [submission.genre],
      isFeatured: Boolean(featuredArtist),
      isVerified: Boolean(verifyArtist),
      publishedTracks: [],
    });

    await Artist.updateOne(
      { _id: coreArtist._id },
      { $set: { communityArtistRef: communityArtist._id } }
    );
  } else {
    if (submission.artistBio) communityArtist.biography = submission.artistBio;
    if (!communityArtist.genres.includes(submission.genre)) {
      communityArtist.genres.push(submission.genre);
    }
    if (featuredArtist) communityArtist.isFeatured = true;
    if (verifyArtist) {
      communityArtist.isVerified = true;
      await Artist.updateOne({ _id: communityArtist.artistRef }, { $set: { verified: true } });
    }
    await communityArtist.save();
  }

  const albumTitle = submission.albumName?.trim() || `${submission.songTitle} (Single)`;
  const albumType = submission.albumName?.trim() ? 'album' : 'single';
  let communityAlbum = await CommunityAlbum.findOne({
    artistId: communityArtist._id,
    albumTitle,
  });

  if (!communityAlbum) {
    const albumSlug = slugify(albumTitle, 'album');
    const coreAlbum = await Album.create({
      title: albumTitle,
      slug: albumSlug,
      artist: communityArtist.artistRef,
      coverImageUrl: submission.artworkUrl,
      releaseDate: submission.releaseDate || new Date(),
      genre: submission.genre,
      type: albumType,
      totalTracks: 0,
      totalDurationSec: 0,
      isCommunity: true,
    });

    communityAlbum = await CommunityAlbum.create({
      artistId: communityArtist._id,
      albumRef: coreAlbum._id,
      albumTitle,
      slug: albumSlug,
      artworkUrl: submission.artworkUrl,
      releaseDate: submission.releaseDate || new Date(),
      description: submission.description || '',
      genre: submission.genre,
      tracks: [],
    });

    await Album.updateOne(
      { _id: coreAlbum._id },
      { $set: { communityAlbumRef: communityAlbum._id } }
    );
  }

  let song;
  if (submission.publishedSong) {
    song = await Song.findByIdAndUpdate(
      submission.publishedSong,
      {
        $set: {
          title: submission.songTitle,
          genre: submission.genre,
          durationSec: Math.max(1, submission.duration || 180),
          coverImageUrl: submission.artworkUrl,
          audioUrl: submission.audioUrl,
          publicationStatus: 'published',
        },
      },
      { new: true }
    );
  } else {
    const trackNumber = (communityAlbum.tracks || []).length + 1;
    song = await Song.create({
      title: submission.songTitle,
      artist: communityArtist.artistRef,
      album: communityAlbum.albumRef,
      genre: submission.genre,
      durationSec: Math.max(1, submission.duration || 180),
      coverImageUrl: submission.artworkUrl,
      audioUrl: submission.audioUrl,
      releaseDate: submission.releaseDate || new Date(),
      trackNumber,
      license: submission.licensingDeclaration?.licenseType || 'community_licensed',
      isCommunity: true,
      publicationStatus: 'published',
      submittedBy: submission.userId,
      communityArtist: communityArtist._id,
      submissionRef: submission._id,
      audioPublicId: submission.audioPublicId || '',
      artworkPublicId: submission.artworkPublicId || '',
    });
  }

  await Promise.all([
    CommunityArtist.updateOne(
      { _id: communityArtist._id },
      { $addToSet: { publishedTracks: song._id } }
    ),
    CommunityAlbum.updateOne(
      { _id: communityAlbum._id },
      { $addToSet: { tracks: song._id } }
    ),
    Album.updateOne(
      { _id: communityAlbum.albumRef },
      {
        $inc: {
          totalTracks: submission.publishedSong ? 0 : 1,
          totalDurationSec: submission.publishedSong ? 0 : Math.max(1, submission.duration || 180),
        },
      }
    ),
  ]);

  return { song, communityArtist, communityAlbum };
}

export async function reviewSubmission(staffUser, submissionId, payload, io) {
  const { action, reason = '', featuredArtist = false, verifyArtist = false } = payload;

  const submission = await MusicSubmission.findById(submissionId).select(
    '+audioPublicId +artworkPublicId'
  );
  if (!submission) {
    throw ApiError.notFound('Submission not found.', 'SUBMISSION_NOT_FOUND');
  }

  if (['reject', 'changes_requested', 'remove'].includes(action) && !reason.trim()) {
    throw ApiError.badRequest(
      'Please provide a clear moderation reason for this decision.',
      'REASON_REQUIRED'
    );
  }

  const previousStatus = submission.submissionStatus;
  let nextStatus = previousStatus;
  let auditAction = 'submission_under_review';
  let notificationType = 'submission_under_review';
  let notificationTitle = 'Submission Update';
  let notificationMessage = '';
  let link = `/studio/submissions/${submission._id}`;

  if (action === 'under_review') {
    nextStatus = 'under_review';
    auditAction = 'submission_under_review';
    notificationType = 'submission_under_review';
    notificationTitle = 'Submission Under Review';
    notificationMessage = `"${submission.songTitle}" is now being reviewed by a SonicSpace administrator.`;
  } else if (action === 'approve') {
    if (!submission.audioUrl || !submission.artworkUrl) {
      throw ApiError.badRequest(
        'Cannot approve submission without valid audio and artwork URLs.',
        'INCOMPLETE_MEDIA'
      );
    }
    const { song, communityArtist, communityAlbum } = await publishApprovedSubmission(submission, {
      featuredArtist,
      verifyArtist,
    });
    submission.publishedSong = song._id;
    submission.communityArtist = communityArtist._id;
    submission.communityAlbum = communityAlbum._id;
    nextStatus = 'approved';
    auditAction = 'submission_approved';
    notificationType = 'submission_approved';
    notificationTitle = 'Track Approved & Published!';
    notificationMessage = `Congratulations! "${submission.songTitle}" is now live in Community Discover.`;
    link = `/community/artists/${communityArtist._id}`;
  } else if (action === 'reject') {
    nextStatus = 'rejected';
    auditAction = 'submission_rejected';
    notificationType = 'submission_rejected';
    notificationTitle = 'Submission Rejected';
    notificationMessage = `"${submission.songTitle}" was not approved. Reason: ${reason}`;
    if (!submission.publishedSong) {
      if (submission.audioPublicId) await deleteStoredAudio(submission.audioPublicId);
      if (submission.artworkPublicId) await deleteStoredImage(submission.artworkPublicId);
    }
  } else if (action === 'changes_requested') {
    nextStatus = 'changes_requested';
    auditAction = 'changes_requested';
    notificationType = 'changes_requested';
    notificationTitle = 'Corrections Requested';
    notificationMessage = `Please update "${submission.songTitle}" and resubmit. Note: ${reason}`;
  } else if (action === 'remove') {
    nextStatus = 'removed';
    auditAction = 'track_removed';
    notificationType = 'track_removed';
    notificationTitle = 'Published Track Removed';
    notificationMessage = `"${submission.songTitle}" has been removed from the public catalogue. Reason: ${reason}`;
    if (submission.publishedSong) {
      await Song.updateOne(
        { _id: submission.publishedSong },
        { $set: { publicationStatus: 'removed' } }
      );
      if (submission.communityArtist) {
        await CommunityArtist.updateOne(
          { _id: submission.communityArtist },
          { $pull: { publishedTracks: submission.publishedSong } }
        );
      }
      if (submission.audioPublicId) await deleteStoredAudio(submission.audioPublicId);
      if (submission.artworkPublicId) await deleteStoredImage(submission.artworkPublicId);
    }
  }

  const now = new Date();
  submission.submissionStatus = nextStatus;
  submission.reviewReason = reason;
  submission.reviewedBy = staffUser._id;
  submission.reviewedAt = now;
  submission.statusHistory.push({
    status: nextStatus,
    reason,
    changedBy: staffUser._id,
    changedAt: now,
  });
  await submission.save();

  await Promise.all([
    ModerationAuditLog.create({
      actor: staffUser._id,
      action: auditAction,
      submission: submission._id,
      song: submission.publishedSong || null,
      previousStatus,
      nextStatus,
      reason,
    }),
    recordAuditLog({
      actor: staffUser._id,
      actorRole: staffUser.role,
      action: auditAction,
      targetResource: 'MusicSubmission',
      targetResourceId: String(submission._id),
      reason,
      metadata: {
        songTitle: submission.songTitle,
        previousStatus,
        nextStatus,
        publishedSongId: submission.publishedSong ? String(submission.publishedSong) : null,
      },
    }),
    createNotification(io, {
      recipient: submission.userId,
      type: notificationType,
      title: notificationTitle,
      message: notificationMessage,
      link,
      relatedSubmission: submission._id,
      relatedSong: submission.publishedSong || null,
    }),
  ]);

  return getAdminSubmissionDetail(submission._id);
}

/* ---------------- Users Management ---------------- */
export async function listUsers(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 20, maxLimit: 100 });
  const filter = {};
  if (query.role && query.role !== 'all') filter.role = query.role;
  if (query.status && query.status !== 'all') filter.accountStatus = query.status;
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ username: pattern }, { displayName: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('_id username displayName email avatarUrl role accountStatus suspensionReason mfaEnabled presence createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return { users, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function updateUserStatus(actor, targetUserId, { accountStatus, reason = '' }) {
  if (String(actor._id) === String(targetUserId)) {
    throw ApiError.badRequest('You cannot suspend or modify your own account status.', 'SELF_ACTION_FORBIDDEN');
  }

  const target = await User.findById(targetUserId);
  if (!target) throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');

  if (target.role === 'super_admin' && actor.role !== 'super_admin') {
    throw ApiError.forbidden('Only a super administrator can modify a super administrator.', 'ROLE_FORBIDDEN');
  }
  if (target.role === 'admin' && actor.role !== 'super_admin') {
    throw ApiError.forbidden('Only a super administrator can suspend an administrator.', 'ROLE_FORBIDDEN');
  }

  target.accountStatus = accountStatus;
  if (accountStatus === 'suspended') {
    target.suspensionReason = reason || 'Suspended by administrator.';
    target.suspendedAt = new Date();
    target.suspendedBy = actor._id;
    // Immediately revoke all refresh tokens & active staff sessions
    target.refreshTokens = [];
    await AdminSession.updateMany(
      { user: target._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  } else {
    target.suspensionReason = '';
    target.suspendedAt = null;
    target.suspendedBy = null;
  }

  await target.save();

  await recordAuditLog({
    actor: actor._id,
    actorRole: actor.role,
    action: accountStatus === 'suspended' ? 'user_suspended' : 'user_reactivated',
    targetResource: 'User',
    targetResourceId: String(target._id),
    reason,
    metadata: { username: target.username, targetRole: target.role },
  });

  return target.toJSON();
}

/* ---------------- Staff Invitations (Moderators & Administrators) ---------------- */
async function createStaffInvitation(actor, { email, role }, io = null) {
  const normalizedEmail = email.toLowerCase().trim();
  const existingPending = await AdminInvitation.findOne({
    email: normalizedEmail,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  }).lean();

  if (existingPending) {
    throw ApiError.conflict('A pending invitation already exists for this email.', 'INVITE_EXISTS');
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours single-use

  const invite = await AdminInvitation.create({
    email: normalizedEmail,
    role,
    tokenHash,
    invitedBy: actor._id,
    expiresAt,
  });

  const inviteUrl = `${env.CLIENT_URL}/accept-invite/${rawToken}`;

  // If the invited email already belongs to a SonicSpace user, notify them live in-app
  const existingUser = await User.findOne({ email: normalizedEmail })
    .select('_id username displayName role')
    .lean();

  if (existingUser) {
    const roleLabel = role.replace(/_/g, ' ');
    await createNotification(io, {
      recipient: existingUser._id,
      type: 'staff_invitation',
      title: `Staff Invitation: ${roleLabel.replace(/\b\w/g, (c) => c.toUpperCase())}`,
      message: `${actor.displayName || 'An administrator'} invited you to become a ${roleLabel} on SonicSpace. Click to review and accept or decline.`,
      link: `/accept-invite/${rawToken}`,
    });
  }

  await recordAuditLog({
    actor: actor._id,
    actorRole: actor.role,
    action: role === 'moderator' ? 'moderator_invited' : 'administrator_invited',
    targetResource: 'AdminInvitation',
    targetResourceId: String(invite._id),
    metadata: {
      email: normalizedEmail,
      role,
      expiresAt,
      existingUserNotified: Boolean(existingUser),
    },
  });

  return {
    invitation: {
      _id: invite._id,
      email: invite.email,
      role: invite.role,
      status: invite.status,
      expiresAt: invite.expiresAt,
    },
    inviteUrl,
    existingUserNotified: Boolean(existingUser),
    existingUsername: existingUser?.username || null,
    ...(env.IS_TEST ? { testToken: rawToken } : {}),
  };
}

export async function listAdministrators() {
  const [administrators, invitations] = await Promise.all([
    User.find({ role: { $in: ['admin', 'super_admin'] } })
      .select('_id username displayName email avatarUrl role accountStatus mfaEnabled createdAt')
      .sort({ role: -1, createdAt: -1 })
      .lean(),
    AdminInvitation.find({ role: { $in: ['admin', 'super_admin'] } })
      .populate('invitedBy', 'username displayName')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
  ]);
  return { administrators, invitations };
}

export async function inviteAdministrator(actor, { email, role = 'admin' }, io = null) {
  if (!['admin', 'super_admin'].includes(role)) {
    throw ApiError.badRequest('Role must be admin or super_admin.', 'INVALID_ROLE');
  }
  return createStaffInvitation(actor, { email, role }, io);
}

export async function updateStaffRole(actor, targetUserId, { role, reason = '' }) {
  if (String(actor._id) === String(targetUserId)) {
    throw ApiError.badRequest('You cannot change your own role.', 'SELF_ROLE_CHANGE_FORBIDDEN');
  }
  const target = await User.findById(targetUserId);
  if (!target) throw ApiError.notFound('User not found.', 'USER_NOT_FOUND');

  const previousRole = target.role;
  target.role = role;
  await target.save();

  await recordAuditLog({
    actor: actor._id,
    actorRole: actor.role,
    action: 'role_assigned',
    targetResource: 'User',
    targetResourceId: String(target._id),
    reason,
    metadata: { username: target.username, previousRole, newRole: role },
  });

  return target.toJSON();
}

export async function revokeInvitation(actor, invitationId) {
  const invite = await AdminInvitation.findById(invitationId);
  if (!invite) throw ApiError.notFound('Invitation not found.', 'INVITE_NOT_FOUND');
  invite.status = 'revoked';
  await invite.save();

  await recordAuditLog({
    actor: actor._id,
    actorRole: actor.role,
    action: 'invitation_revoked',
    targetResource: 'AdminInvitation',
    targetResourceId: String(invite._id),
    metadata: { email: invite.email, role: invite.role },
  });
}

/* ---------------- Music / Albums / Artists Management ---------------- */
export async function listAllMusic(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 25, maxLimit: 100 });
  const filter = {};
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ title: pattern }, { genre: pattern }];
  }
  const [songs, total] = await Promise.all([
    Song.find(filter)
      .populate('artist', 'name slug')
      .populate('album', 'title slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Song.countDocuments(filter),
  ]);
  return { songs, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function updateSongPublication(actor, songId, { publicationStatus, reason = '' }) {
  const song = await Song.findByIdAndUpdate(
    songId,
    { $set: { publicationStatus } },
    { new: true }
  ).lean();
  if (!song) throw ApiError.notFound('Song not found.', 'SONG_NOT_FOUND');

  await recordAuditLog({
    actor: actor._id,
    actorRole: actor.role,
    action: publicationStatus === 'removed' ? 'song_removed' : 'song_restored',
    targetResource: 'Song',
    targetResourceId: String(song._id),
    reason,
    metadata: { title: song.title },
  });
  return song;
}

export async function listAllAlbums() {
  return Album.find().populate('artist', 'name slug').sort({ createdAt: -1 }).lean();
}

export async function listAllArtists() {
  return Artist.find().sort({ createdAt: -1 }).lean();
}

export async function toggleArtistVerification(actor, artistId, verified) {
  const artist = await Artist.findByIdAndUpdate(
    artistId,
    { $set: { verified: Boolean(verified) } },
    { new: true }
  ).lean();
  if (!artist) throw ApiError.notFound('Artist not found.', 'ARTIST_NOT_FOUND');

  if (artist.communityArtistRef) {
    await CommunityArtist.updateOne(
      { _id: artist.communityArtistRef },
      { $set: { isVerified: Boolean(verified) } }
    );
  }
  await recordAuditLog({
    actor: actor._id,
    actorRole: actor.role,
    action: verified ? 'artist_verified' : 'artist_unverified',
    targetResource: 'Artist',
    targetResourceId: String(artist._id),
    metadata: { name: artist.name },
  });
  return artist;
}

/* ---------------- Reports, Audit Logs, Analytics & Platform Settings ---------------- */
export async function listReports(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 20, maxLimit: 100 });
  const filter = {};
  if (query.status && query.status !== 'all') filter.status = query.status;

  const [reports, total] = await Promise.all([
    ContentReport.find(filter)
      .populate('reporter', '_id username displayName avatarUrl')
      .populate({
        path: 'song',
        select: '_id title genre publicationStatus artist submittedBy',
        populate: { path: 'artist', select: 'name' },
      })
      .populate('resolvedBy', '_id username displayName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ContentReport.countDocuments(filter),
  ]);

  return { reports, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function updateReport(
  actor,
  reportId,
  { status, resolutionNote, takedownSong },
  io
) {
  const report = await ContentReport.findById(reportId);
  if (!report) throw ApiError.notFound('Report not found.', 'REPORT_NOT_FOUND');

  report.status = status;
  report.resolutionNote = resolutionNote || '';
  report.resolvedBy = actor._id;
  report.resolvedAt = ['resolved', 'dismissed'].includes(status) ? new Date() : null;
  await report.save();

  if (takedownSong && report.song) {
    const song = await Song.findById(report.song).select('submissionRef submittedBy title').lean();
    if (song?.submissionRef) {
      await reviewSubmission(
        actor,
        song.submissionRef,
        {
          action: 'remove',
          reason: resolutionNote || 'Removed following copyright/content report review.',
        },
        io
      );
    } else if (song) {
      await Song.updateOne({ _id: song._id }, { $set: { publicationStatus: 'removed' } });
    }
    await recordAuditLog({
      actor: actor._id,
      actorRole: actor.role,
      action: 'takedown_executed',
      targetResource: 'ContentReport',
      targetResourceId: String(report._id),
      reason: resolutionNote || '',
    });
  } else {
    await recordAuditLog({
      actor: actor._id,
      actorRole: actor.role,
      action: 'report_updated',
      targetResource: 'ContentReport',
      targetResourceId: String(report._id),
      reason: resolutionNote || '',
      metadata: { status },
    });
  }

  return report;
}

export async function listAuditLogs(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 30, maxLimit: 100 });
  const filter = {};
  if (query.action) filter.action = new RegExp(escapeRegex(query.action), 'i');

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actor', '_id username displayName role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);
  return { logs, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function getPlatformAnalytics() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
  const [userSignups, playsByGenre, submissionBreakdown, topPlayedSongs] = await Promise.all([
    User.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', users: '$count' } },
    ]),
    ListeningHistory.aggregate([
      { $match: { playedAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: '$genre', plays: { $sum: 1 }, seconds: { $sum: '$durationListenedSec' } } },
      { $sort: { plays: -1 } },
      { $limit: 8 },
      {
        $project: {
          _id: 0,
          genre: '$_id',
          plays: 1,
          minutes: { $round: [{ $divide: ['$seconds', 60] }, 1] },
        },
      },
    ]),
    MusicSubmission.aggregate([
      { $group: { _id: '$submissionStatus', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
    ]),
    Song.find({ publicationStatus: { $ne: 'removed' } })
      .populate('artist', 'name')
      .sort({ playCount: -1 })
      .limit(6)
      .select('title playCount likesCount genre isCommunity')
      .lean(),
  ]);

  return { userSignups, playsByGenre, submissionBreakdown, topPlayedSongs };
}

export async function getPlatformSettings() {
  const stored = await PlatformSetting.find().lean();
  const map = new Map(stored.map((s) => [s.key, s]));
  return DEFAULT_SETTINGS.map((def) => ({
    key: def.key,
    description: def.description,
    value: map.has(def.key) ? map.get(def.key).value : def.value,
    updatedAt: map.get(def.key)?.updatedAt || null,
  }));
}

export async function updatePlatformSettings(actor, updates) {
  const entries = Object.entries(updates || {});
  for (const [key, value] of entries) {
    const def = DEFAULT_SETTINGS.find((s) => s.key === key);
    if (!def) continue;
    await PlatformSetting.findOneAndUpdate(
      { key },
      { $set: { value, description: def.description, updatedBy: actor._id } },
      { upsert: true, new: true }
    );
  }

  await recordAuditLog({
    actor: actor._id,
    actorRole: actor.role,
    action: 'platform_settings_updated',
    targetResource: 'PlatformSetting',
    targetResourceId: 'global',
    metadata: { keys: entries.map(([k]) => k) },
  });

  return getPlatformSettings();
}
