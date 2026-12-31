import path from 'node:path';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

export const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
export const ALLOWED_ARTWORK_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const ALLOWED_ARTWORK_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export const ALLOWED_AUDIO_MIME = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/flac',
  'audio/x-flac',
]);
export const ALLOWED_AUDIO_EXT = new Set(['.mp3', '.wav', '.flac']);

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ARTWORK_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      return cb(
        ApiError.badRequest(
          'Unsupported image type. Allowed formats: JPEG, PNG, WebP, GIF.',
          'INVALID_FILE_TYPE'
        )
      );
    }
    return cb(null, true);
  },
});

export function handleAvatarUpload(req, res, next) {
  avatarUpload.single('avatar')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(ApiError.badRequest('Avatar image must be 5 MB or smaller.', 'FILE_TOO_LARGE'));
      }
      return next(ApiError.badRequest(err.message, 'UPLOAD_ERROR'));
    }
    return next(err);
  });
}

const communityUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AUDIO_BYTES,
    files: 2,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();

    if (file.fieldname === 'audio') {
      if (!ALLOWED_AUDIO_MIME.has(file.mimetype) || !ALLOWED_AUDIO_EXT.has(ext)) {
        return cb(
          ApiError.badRequest(
            'Unsupported audio format. Please upload an MP3, WAV, or FLAC file.',
            'UNSUPPORTED_AUDIO_FORMAT'
          )
        );
      }
      return cb(null, true);
    }

    if (file.fieldname === 'artwork') {
      if (!ALLOWED_ARTWORK_MIME.has(file.mimetype) || !ALLOWED_ARTWORK_EXT.has(ext)) {
        return cb(
          ApiError.badRequest(
            'Unsupported artwork format. Please upload a JPG, JPEG, PNG, or WebP image.',
            'UNSUPPORTED_ARTWORK_FORMAT'
          )
        );
      }
      return cb(null, true);
    }

    return cb(ApiError.badRequest(`Unexpected upload field "${file.fieldname}".`, 'INVALID_FIELD'));
  },
});

export function handleCommunityUpload(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }

  communityUpload.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'artwork', maxCount: 1 },
  ])(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            ApiError.badRequest('Audio file must be 25 MB or smaller.', 'FILE_TOO_LARGE')
          );
        }
        return next(ApiError.badRequest(err.message, 'UPLOAD_ERROR'));
      }
      return next(err);
    }

    const artworkFile = req.files?.artwork?.[0];
    if (artworkFile && artworkFile.size > MAX_ARTWORK_BYTES) {
      return next(
        ApiError.badRequest('Cover artwork image must be 5 MB or smaller.', 'ARTWORK_TOO_LARGE')
      );
    }

    return next();
  });
}
