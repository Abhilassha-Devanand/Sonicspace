import path from 'node:path';
import MusicSubmission from '../models/MusicSubmission.js';
import CommunityArtist from '../models/CommunityArtist.js';
import CommunityAlbum from '../models/CommunityAlbum.js';
import Song from '../models/Song.js';
import ContentReport from '../models/ContentReport.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import {
  deleteStoredAudio,
  deleteStoredImage,
  getStorageStatus,
  uploadAudioBuffer,
  uploadImageBuffer,
} from '../config/storage.js';
import { createNotification, notifyAllAdmins } from './notification.service.js';

const DAILY_SUBMISSION_LIMIT = 10;
const MIN_DURATION_SEC = 10;
const MAX_DURATION_SEC = 900; // 15 minutes

const COMMUNITY_SONG_POPULATE = [
  { path: 'artist', select: 'name slug imageUrl verified isCommunity communityArtistRef' },
  { path: 'album', select: 'title slug coverImageUrl isCommunity communityAlbumRef' },
  { path: 'submittedBy', select: '_id username displayName avatarUrl' },
  { path: 'communityArtist', select: '_id artistName slug profileImage isVerified isFeatured' },
];

export function validateAudioDuration(durationSec, { required = false } = {}) {
  const value = Number(durationSec) || 0;
  if (!required && value === 0) return 0;
  if (value < MIN_DURATION_SEC || value > MAX_DURATION_SEC) {
    throw ApiError.badRequest(
      `Audio duration must be between ${MIN_DURATION_SEC} seconds and ${MAX_DURATION_SEC / 60} minutes.`,
      'INVALID_AUDIO_DURATION'
    );
  }
  return Math.round(value);
}

async function enforceDailySubmissionLimit(userId) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const count = await MusicSubmission.countDocuments({
    userId,
    submittedAt: { $gte: since },
  });
  if (count >= DAILY_SUBMISSION_LIMIT) {
    throw ApiError.forbidden(
      `Daily submission limit reached (${DAILY_SUBMISSION_LIMIT} submissions per 24 hours).`,
      'SUBMISSION_LIMIT_REACHED'
    );
  }
}

export async function createMusicSubmission(user, body, files, io) {
  const isSubmit = body.action !== 'draft';
  const audioFile = files?.audio?.[0];
  const artworkFile = files?.artwork?.[0];

  if (isSubmit) {
    await enforceDailySubmissionLimit(user._id);

    if (!body.confirmedOriginalOrLicensed) {
      throw ApiError.badRequest(
        'You must confirm ownership or appropriate distribution licensing rights before submitting.',
        'LICENSING_CONFIRMATION_REQUIRED'
      );
    }
    if (!audioFile && !body.audioUrl) {
      throw ApiError.badRequest('An audio file (MP3, WAV, or FLAC) is required to submit.', 'AUDIO_REQUIRED');
    }
    if (!artworkFile && !body.artworkUrl) {
      throw ApiError.badRequest(
        'Cover artwork (JPG, JPEG, PNG, or WebP) is required to submit.',
        'ARTWORK_REQUIRED'
      );
    }
  }

  const duplicateKey = MusicSubmission.buildDuplicateKey(
    user._id,
    body.songTitle,
    body.artistName
  );

  if (isSubmit) {
    const duplicate = await MusicSubmission.findOne({
      duplicateKey,
      submissionStatus: { $in: ['pending_review', 'under_review', 'approved'] },
    }).lean();

    if (duplicate) {
      throw ApiError.conflict(
        'You already have an active or approved submission with this song title and artist name.',
        'DUPLICATE_SUBMISSION'
      );
    }
  }

  let audioMeta = {
    url: body.audioUrl || '',
    publicId: '',
    format: body.audioUrl ? path.extname(body.audioUrl.split('?')[0]).replace('.', '') : '',
    bytes: 0,
    duration: Number(body.duration) || 0,
  };
  let artworkMeta = { url: body.artworkUrl || '', publicId: '' };

  if (audioFile) {
    const uploadedAudio = await uploadAudioBuffer(audioFile.buffer, {
      mimetype: audioFile.mimetype,
      originalname: audioFile.originalname,
    });
    audioMeta = {
      url: uploadedAudio.url,
      publicId: uploadedAudio.publicId,
      format: uploadedAudio.format || path.extname(audioFile.originalname || '').replace('.', ''),
      bytes: uploadedAudio.bytes || audioFile.size,
      duration: uploadedAudio.duration || Number(body.duration) || 0,
    };
  }

  if (artworkFile) {
    try {
      const uploadedArt = await uploadImageBuffer(artworkFile.buffer, {
        folder: 'sonicspace/community/artwork',
        cropMode: 'cover',
        size: 800,
        mimetype: artworkFile.mimetype,
        originalname: artworkFile.originalname,
      });
      artworkMeta = { url: uploadedArt.url, publicId: uploadedArt.publicId };
    } catch (err) {
      // Cleanup already-uploaded audio if artwork upload fails
      if (audioMeta.publicId) await deleteStoredAudio(audioMeta.publicId);
      throw err;
    }
  }

  const finalDuration = validateAudioDuration(audioMeta.duration || body.duration, {
    required: isSubmit && Boolean(audioFile),
  });

  const status = isSubmit ? 'pending_review' : 'draft';
  const now = new Date();

  let submission;
  try {
    submission = await MusicSubmission.create({
      userId: user._id,
      songTitle: body.songTitle,
      artistName: body.artistName,
      albumName: body.albumName || '',
      genre: body.genre.toLowerCase(),
      releaseDate: body.releaseDate ? new Date(body.releaseDate) : null,
      description: body.description || '',
      artistBio: body.artistBio || '',
      audioUrl: audioMeta.url,
      audioPublicId: audioMeta.publicId,
      audioFormat: audioMeta.format,
      audioSizeBytes: audioMeta.bytes,
      artworkUrl: artworkMeta.url,
      artworkPublicId: artworkMeta.publicId,
      duration: finalDuration,
      licensingDeclaration: {
        confirmedOriginalOrLicensed: Boolean(body.confirmedOriginalOrLicensed),
        licenseType: body.licenseType || 'original_copyright',
        rightsHolder: body.rightsHolder || body.artistName,
        attribution: body.attribution || '',
        acceptedAt: body.confirmedOriginalOrLicensed ? now : null,
      },
      submissionStatus: status,
      submittedAt: isSubmit ? now : null,
      duplicateKey,
      statusHistory: [
        {
          status,
          reason: isSubmit ? 'Submitted for moderation review.' : 'Saved as draft.',
          changedBy: user._id,
          changedAt: now,
        },
      ],
    });
  } catch (err) {
    // Cleanup cloud files if DB insert fails (e.g., duplicate key race)
    if (audioMeta.publicId) await deleteStoredAudio(audioMeta.publicId);
    if (artworkMeta.publicId) await deleteStoredImage(artworkMeta.publicId);
    throw err;
  }

  if (isSubmit) {
    await Promise.all([
      createNotification(io, {
        recipient: user._id,
        type: 'submission_received',
        title: 'Submission Received',
        message: `"${submission.songTitle}" has been submitted and is pending administrator review.`,
        link: `/studio/submissions/${submission._id}`,
        relatedSubmission: submission._id,
      }),
      notifyAllAdmins(io, {
        type: 'admin_new_submission',
        title: 'New Community Submission',
        message: `${user.displayName} submitted "${submission.songTitle}" by ${submission.artistName} for review.`,
        link: `/admin/submissions/${submission._id}`,
        relatedSubmission: submission._id,
      }),
    ]);
  }

  return MusicSubmission.findById(submission._id)
    .populate('userId', '_id username displayName avatarUrl')
    .lean();
}

export async function listMySubmissions(userId, query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 20, maxLimit: 50 });
  const filter = { userId };
  if (query.status && query.status !== 'all') {
    filter.submissionStatus = query.status;
  }

  const [submissions, total, stats] = await Promise.all([
    MusicSubmission.find(filter)
      .populate('publishedSong', '_id title playCount likesCount publicationStatus')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MusicSubmission.countDocuments(filter),
    MusicSubmission.aggregate([
      { $match: { userId } },
      { $group: { _id: '$submissionStatus', count: { $sum: 1 } } },
    ]),
  ]);

  const counts = stats.reduce((acc, row) => {
    acc[row._id] = row.count;
    return acc;
  }, {});

  return {
    submissions,
    counts,
    storage: getStorageStatus(),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getSubmissionByIdForUser(user, submissionId) {
  const submission = await MusicSubmission.findById(submissionId)
    .populate('userId', '_id username displayName avatarUrl')
    .populate('reviewedBy', '_id username displayName')
    .populate('statusHistory.changedBy', '_id username displayName role')
    .populate('publishedSong', '_id title playCount likesCount publicationStatus')
    .lean();

  if (!submission) {
    throw ApiError.notFound('Submission not found.', 'SUBMISSION_NOT_FOUND');
  }

  const isOwner = String(submission.userId?._id || submission.userId) === String(user._id);
  const isStaff = ['admin', 'super_admin'].includes(user.role);
  if (!isOwner && !isStaff) {
    throw ApiError.forbidden('You do not have permission to view this submission.', 'FORBIDDEN');
  }

  return submission;
}

export async function updateMusicSubmission(user, submissionId, body, files, io) {
  const submission = await MusicSubmission.findById(submissionId).select(
    '+audioPublicId +artworkPublicId'
  );
  if (!submission) {
    throw ApiError.notFound('Submission not found.', 'SUBMISSION_NOT_FOUND');
  }
  if (String(submission.userId) !== String(user._id)) {
    throw ApiError.forbidden('You can only edit your own submissions.', 'FORBIDDEN');
  }
  if (!['draft', 'changes_requested'].includes(submission.submissionStatus)) {
    throw ApiError.forbidden(
      'Only drafts or submissions with requested corrections can be edited.',
      'SUBMISSION_LOCKED'
    );
  }

  const audioFile = files?.audio?.[0];
  const artworkFile = files?.artwork?.[0];

  if (audioFile) {
    const uploaded = await uploadAudioBuffer(audioFile.buffer, {
      mimetype: audioFile.mimetype,
      originalname: audioFile.originalname,
    });
    if (submission.audioPublicId) await deleteStoredAudio(submission.audioPublicId);
    submission.audioUrl = uploaded.url;
    submission.audioPublicId = uploaded.publicId;
    submission.audioFormat = uploaded.format;
    submission.audioSizeBytes = uploaded.bytes;
    if (uploaded.duration) submission.duration = uploaded.duration;
  }

  if (artworkFile) {
    const uploadedArt = await uploadImageBuffer(artworkFile.buffer, {
      folder: 'sonicspace/community/artwork',
      cropMode: 'cover',
      size: 800,
      mimetype: artworkFile.mimetype,
      originalname: artworkFile.originalname,
    });
    if (submission.artworkPublicId) await deleteStoredImage(submission.artworkPublicId);
    submission.artworkUrl = uploadedArt.url;
    submission.artworkPublicId = uploadedArt.publicId;
  }

  if (body.songTitle !== undefined) submission.songTitle = body.songTitle;
  if (body.artistName !== undefined) submission.artistName = body.artistName;
  if (body.albumName !== undefined) submission.albumName = body.albumName;
  if (body.genre !== undefined) submission.genre = body.genre.toLowerCase();
  if (body.releaseDate !== undefined) {
    submission.releaseDate = body.releaseDate ? new Date(body.releaseDate) : null;
  }
  if (body.description !== undefined) submission.description = body.description;
  if (body.artistBio !== undefined) submission.artistBio = body.artistBio;
  if (body.duration !== undefined && Number(body.duration) > 0) {
    submission.duration = Math.round(Number(body.duration));
  }

  if (
    body.confirmedOriginalOrLicensed !== undefined ||
    body.licenseType !== undefined ||
    body.rightsHolder !== undefined ||
    body.attribution !== undefined
  ) {
    submission.licensingDeclaration = {
      ...submission.licensingDeclaration.toObject(),
      ...(body.confirmedOriginalOrLicensed !== undefined
        ? {
            confirmedOriginalOrLicensed: body.confirmedOriginalOrLicensed,
            acceptedAt: body.confirmedOriginalOrLicensed ? new Date() : null,
          }
        : {}),
      ...(body.licenseType !== undefined ? { licenseType: body.licenseType } : {}),
      ...(body.rightsHolder !== undefined ? { rightsHolder: body.rightsHolder } : {}),
      ...(body.attribution !== undefined ? { attribution: body.attribution } : {}),
    };
  }

  submission.duplicateKey = MusicSubmission.buildDuplicateKey(
    user._id,
    submission.songTitle,
    submission.artistName
  );

  const shouldSubmit = body.action === 'submit';
  if (shouldSubmit) {
    await enforceDailySubmissionLimit(user._id);
    if (!submission.licensingDeclaration?.confirmedOriginalOrLicensed) {
      throw ApiError.badRequest(
        'Please confirm your ownership or licensing rights before submitting.',
        'LICENSING_CONFIRMATION_REQUIRED'
      );
    }
    if (!submission.audioUrl) {
      throw ApiError.badRequest('An audio file is required before submitting.', 'AUDIO_REQUIRED');
    }
    if (!submission.artworkUrl) {
      throw ApiError.badRequest('Cover artwork is required before submitting.', 'ARTWORK_REQUIRED');
    }
    submission.duration = validateAudioDuration(submission.duration, { required: false });
    submission.submissionStatus = 'pending_review';
    submission.submittedAt = new Date();
    submission.reviewReason = '';
    submission.statusHistory.push({
      status: 'pending_review',
      reason: 'Resubmitted for moderation review.',
      changedBy: user._id,
      changedAt: new Date(),
    });
  }

  await submission.save();

  if (shouldSubmit) {
    await Promise.all([
      createNotification(io, {
        recipient: user._id,
        type: 'submission_received',
        title: 'Submission Sent for Review',
        message: `"${submission.songTitle}" is now pending administrator review.`,
        link: `/studio/submissions/${submission._id}`,
        relatedSubmission: submission._id,
      }),
      notifyAllAdmins(io, {
        type: 'admin_new_submission',
        title: 'Submission Ready for Review',
        message: `${user.displayName} submitted "${submission.songTitle}" by ${submission.artistName}.`,
        link: `/admin/submissions/${submission._id}`,
        relatedSubmission: submission._id,
      }),
    ]);
  }

  return getSubmissionByIdForUser(user, submission._id);
}

export async function deleteDraftSubmission(user, submissionId) {
  const submission = await MusicSubmission.findById(submissionId).select(
    '+audioPublicId +artworkPublicId'
  );
  if (!submission) {
    throw ApiError.notFound('Submission not found.', 'SUBMISSION_NOT_FOUND');
  }
  if (String(submission.userId) !== String(user._id)) {
    throw ApiError.forbidden('You can only delete your own drafts.', 'FORBIDDEN');
  }
  if (submission.submissionStatus !== 'draft') {
    throw ApiError.forbidden('Only draft submissions can be deleted.', 'FORBIDDEN');
  }

  if (submission.audioPublicId) await deleteStoredAudio(submission.audioPublicId);
  if (submission.artworkPublicId) await deleteStoredImage(submission.artworkPublicId);
  await submission.deleteOne();
}

export async function listCommunityTracks(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 20, maxLimit: 50 });
  const filter = { isCommunity: true, publicationStatus: 'published' };

  if (query.genre) filter.genre = query.genre.toLowerCase();
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ title: pattern }, { genre: pattern }];
  }

  const sortMap = {
    recent: { createdAt: -1 },
    trending: { playCount: -1, likesCount: -1, createdAt: -1 },
    title: { title: 1 },
  };

  const [tracks, total, genres] = await Promise.all([
    Song.find(filter)
      .populate(COMMUNITY_SONG_POPULATE)
      .sort(sortMap[query.sort] || sortMap.recent)
      .skip(skip)
      .limit(limit)
      .lean(),
    Song.countDocuments(filter),
    Song.aggregate([
      { $match: { isCommunity: true, publicationStatus: 'published' } },
      { $group: { _id: '$genre', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $project: { _id: 0, genre: '$_id', count: 1 } },
    ]),
  ]);

  return {
    tracks,
    genres,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function listCommunityArtists(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 18, maxLimit: 50 });
  const filter = { 'publishedTracks.0': { $exists: true } };
  if (query.genre) filter.genres = query.genre.toLowerCase();

  const [artists, total] = await Promise.all([
    CommunityArtist.find(filter)
      .populate('userId', '_id username displayName avatarUrl createdAt')
      .populate({
        path: 'publishedTracks',
        match: { publicationStatus: 'published' },
        select: 'playCount title',
      })
      .sort({ isFeatured: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CommunityArtist.countDocuments(filter),
  ]);

  const enriched = artists.map((a) => ({
    ...a,
    totalTracks: (a.publishedTracks || []).length,
    totalPlays: (a.publishedTracks || []).reduce((sum, t) => sum + (t.playCount || 0), 0),
  }));

  return {
    artists: enriched,
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getCommunityArtistDetail(id) {
  const artist = await CommunityArtist.findById(id)
    .populate('userId', '_id username displayName avatarUrl createdAt')
    .lean();

  if (!artist) {
    throw ApiError.notFound('Community artist not found.', 'ARTIST_NOT_FOUND');
  }

  const [tracks, albums] = await Promise.all([
    Song.find({
      communityArtist: artist._id,
      isCommunity: true,
      publicationStatus: 'published',
    })
      .populate(COMMUNITY_SONG_POPULATE)
      .sort({ playCount: -1, createdAt: -1 })
      .lean(),
    CommunityAlbum.find({ artistId: artist._id }).sort({ releaseDate: -1 }).lean(),
  ]);

  const totalPlays = tracks.reduce((sum, t) => sum + (t.playCount || 0), 0);

  return {
    artist: {
      ...artist,
      totalPlays,
      totalTracks: tracks.length,
    },
    tracks,
    albums,
  };
}

export async function listCommunityAlbums(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 16, maxLimit: 50 });
  const [albums, total] = await Promise.all([
    CommunityAlbum.find()
      .populate('artistId', '_id artistName slug profileImage isVerified')
      .sort({ releaseDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CommunityAlbum.countDocuments(),
  ]);

  return { albums, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function getCommunityAlbumDetail(id) {
  const album = await CommunityAlbum.findById(id)
    .populate('artistId', '_id artistName slug profileImage biography isVerified genres')
    .lean();
  if (!album) {
    throw ApiError.notFound('Community album not found.', 'ALBUM_NOT_FOUND');
  }

  const tracks = await Song.find({
    _id: { $in: album.tracks || [] },
    publicationStatus: 'published',
  })
    .populate(COMMUNITY_SONG_POPULATE)
    .sort({ trackNumber: 1, createdAt: 1 })
    .lean();

  return { album, tracks };
}

export async function reportCommunityTrack(user, songId, { reason, details }, io) {
  const song = await Song.findById(songId).select('_id title isCommunity submissionRef').lean();
  if (!song) {
    throw ApiError.notFound('Track not found.', 'SONG_NOT_FOUND');
  }

  const existing = await ContentReport.findOne({
    reporter: user._id,
    song: song._id,
    status: { $in: ['open', 'reviewing'] },
  }).lean();

  if (existing) {
    throw ApiError.conflict(
      'You already have an open report for this track.',
      'REPORT_ALREADY_EXISTS'
    );
  }

  const report = await ContentReport.create({
    reporter: user._id,
    song: song._id,
    submission: song.submissionRef || null,
    reason,
    details,
  });

  await notifyAllAdmins(io, {
    type: 'track_reported',
    title: 'Track Reported for Review',
    message: `${user.displayName} reported "${song.title}" (${reason.replace(/_/g, ' ')}).`,
    link: '/admin?tab=reports',
    relatedSong: song._id,
    relatedSubmission: song.submissionRef || null,
  });

  return report;
}
