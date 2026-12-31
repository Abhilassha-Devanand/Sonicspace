import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const MEDIA_ROOT = path.resolve(__dirname, '..', 'media');

const MIME_TO_EXT = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/flac': '.flac',
  'audio/x-flac': '.flac',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

/**
 * Resolves the active storage adapter:
 * 1. Explicit STORAGE_PROVIDER=local (allowed in non-production)
 * 2. Cloudinary whenever CLOUDINARY_* credentials are present
 * 3. Automatic local dev adapter in development when Cloudinary credentials are blank
 * Production strictly requires configured cloud storage (Cloudinary).
 */
function resolveActiveProvider() {
  const requested = (process.env.STORAGE_PROVIDER || '').toLowerCase().trim();

  if (requested === 'local') {
    if (env.IS_PROD) {
      throw new ApiError(
        503,
        'Local file storage is disabled in production. Configure Cloudinary credentials.',
        'STORAGE_NOT_CONFIGURED'
      );
    }
    return 'local';
  }

  if (isCloudinaryConfigured()) {
    return 'cloudinary';
  }

  if (!env.IS_PROD) {
    return 'local';
  }

  throw new ApiError(
    503,
    'Cloud media storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
    'STORAGE_NOT_CONFIGURED'
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function buildStorageKey(prefix, customId) {
  const raw = customId || `${prefix}_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  return String(raw).replace(/[^a-zA-Z0-9_-]/g, '_');
}

function safeSubfolder(folder) {
  return String(folder || 'misc')
    .replace(/^sonicspace\/?/, '')
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .replace(/\.\./g, '')
    .replace(/^\/+|\/+$/g, '') || 'misc';
}

function resolveLocalBaseUrl() {
  if (process.env.MEDIA_BASE_URL) {
    return process.env.MEDIA_BASE_URL.replace(/\/+$/, '');
  }
  return `http://localhost:${env.PORT}`;
}

async function saveLocalFile(buffer, { folder, publicId, ext }) {
  const sub = safeSubfolder(folder);
  const key = buildStorageKey('media', publicId);
  const fileName = `${key}${ext}`;
  const targetDir = path.resolve(MEDIA_ROOT, sub);

  if (!targetDir.startsWith(MEDIA_ROOT)) {
    throw ApiError.badRequest('Invalid storage path.', 'INVALID_STORAGE_PATH');
  }

  await fs.mkdir(targetDir, { recursive: true });
  const filePath = path.join(targetDir, fileName);
  await fs.writeFile(filePath, buffer);

  const relativeId = `local:${sub}/${fileName}`;
  return {
    url: `${resolveLocalBaseUrl()}/media/${sub}/${fileName}`,
    publicId: relativeId,
    format: ext.replace('.', ''),
    bytes: buffer.length,
  };
}

async function deleteLocalFile(publicId) {
  if (!publicId || !publicId.startsWith('local:')) return;
  const rel = publicId.slice('local:'.length);
  const targetPath = path.resolve(MEDIA_ROOT, rel);
  if (!targetPath.startsWith(MEDIA_ROOT)) return;
  await fs.unlink(targetPath).catch(() => {});
}

/**
 * Uploads an in-memory image buffer (avatar or cover artwork).
 */
export async function uploadImageBuffer(
  buffer,
  { folder = 'sonicspace/avatars', publicId, cropMode = 'fill', size = 400, mimetype, originalname } = {}
) {
  const provider = resolveActiveProvider();

  if (provider === 'local') {
    const ext =
      MIME_TO_EXT[mimetype] ||
      path.extname(originalname || '').toLowerCase() ||
      '.jpg';
    return saveLocalFile(buffer, { folder, publicId, ext });
  }

  configureCloudinary();
  const transformation =
    cropMode === 'cover'
      ? [{ width: size, height: size, crop: 'fill', quality: 'auto' }]
      : [{ width: size, height: size, crop: 'fill', gravity: 'face', quality: 'auto' }];

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: buildStorageKey('img', publicId),
        overwrite: true,
        resource_type: 'image',
        transformation,
      },
      (error, result) => {
        if (error) {
          return reject(new ApiError(502, `Image upload failed: ${error.message}`, 'UPLOAD_FAILED'));
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format,
          bytes: result.bytes,
        });
      }
    );

    Readable.from(buffer).pipe(uploadStream);
  });
}

/**
 * Uploads an in-memory audio buffer (MP3 / WAV / FLAC).
 */
export async function uploadAudioBuffer(
  buffer,
  { folder = 'sonicspace/community/audio', publicId, mimetype, originalname } = {}
) {
  const provider = resolveActiveProvider();

  if (provider === 'local') {
    const ext =
      MIME_TO_EXT[mimetype] ||
      path.extname(originalname || '').toLowerCase() ||
      '.mp3';
    const saved = await saveLocalFile(buffer, { folder, publicId, ext });
    return { ...saved, duration: 0 };
  }

  configureCloudinary();
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: buildStorageKey('trk', publicId),
        overwrite: false,
        resource_type: 'video',
      },
      (error, result) => {
        if (error) {
          return reject(new ApiError(502, `Audio upload failed: ${error.message}`, 'UPLOAD_FAILED'));
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format || '',
          bytes: result.bytes || buffer.length,
          duration: Math.round(result.duration || 0),
        });
      }
    );

    Readable.from(buffer).pipe(uploadStream);
  });
}

export async function deleteStoredImage(publicId) {
  if (!publicId) return;
  if (publicId.startsWith('local:')) {
    await deleteLocalFile(publicId);
    return;
  }
  if (!isCloudinaryConfigured()) return;
  configureCloudinary();
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image' }).catch(() => {});
}

export async function deleteStoredAudio(publicId) {
  if (!publicId) return;
  if (publicId.startsWith('local:')) {
    await deleteLocalFile(publicId);
    return;
  }
  if (!isCloudinaryConfigured()) return;
  configureCloudinary();
  await cloudinary.uploader.destroy(publicId, { resource_type: 'video' }).catch(() => {});
}

export function getStorageStatus() {
  if (isCloudinaryConfigured()) {
    return { provider: 'cloudinary', configured: true, mode: 'cloud' };
  }
  if (!env.IS_PROD) {
    return { provider: 'local', configured: true, mode: 'development-local' };
  }
  return { provider: 'cloudinary', configured: false, mode: 'cloud' };
}
