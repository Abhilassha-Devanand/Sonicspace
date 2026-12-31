import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import MusicSubmission from '../models/MusicSubmission.js';
import { validateAudioDuration } from '../services/community.service.js';
import {
  ALLOWED_AUDIO_EXT,
  ALLOWED_AUDIO_MIME,
  ALLOWED_ARTWORK_EXT,
  ALLOWED_ARTWORK_MIME,
} from '../middleware/upload.middleware.js';
import { env } from '../config/env.js';

beforeAll(() => {
  env.JWT_ACCESS_SECRET = 'test_access_secret_for_unit_tests_only_1234567890';
  env.JWT_REFRESH_SECRET = 'test_refresh_secret_for_unit_tests_only_1234567890';
});

describe('Community Studio — Security, Validation & Rules', () => {
  it('builds case/whitespace-insensitive duplicate submission keys', () => {
    const k1 = MusicSubmission.buildDuplicateKey('u1', '  Starlight   Drive ', 'Nova Pulse');
    const k2 = MusicSubmission.buildDuplicateKey('u1', 'starlight drive', 'nova   pulse');
    expect(k1).toBe(k2);
  });

  it('validates allowed audio and artwork file formats strictly', () => {
    expect(ALLOWED_AUDIO_EXT.has('.mp3')).toBe(true);
    expect(ALLOWED_AUDIO_EXT.has('.wav')).toBe(true);
    expect(ALLOWED_AUDIO_EXT.has('.flac')).toBe(true);
    expect(ALLOWED_AUDIO_EXT.has('.exe')).toBe(false);
    expect(ALLOWED_AUDIO_MIME.has('audio/mpeg')).toBe(true);
    expect(ALLOWED_AUDIO_MIME.has('application/javascript')).toBe(false);

    expect(ALLOWED_ARTWORK_EXT.has('.jpg')).toBe(true);
    expect(ALLOWED_ARTWORK_EXT.has('.jpeg')).toBe(true);
    expect(ALLOWED_ARTWORK_EXT.has('.png')).toBe(true);
    expect(ALLOWED_ARTWORK_EXT.has('.webp')).toBe(true);
    expect(ALLOWED_ARTWORK_EXT.has('.svg')).toBe(false);
    expect(ALLOWED_ARTWORK_MIME.has('image/svg+xml')).toBe(false);
  });

  it('enforces audio duration bounds (10s to 15min)', () => {
    expect(validateAudioDuration(0, { required: false })).toBe(0);
    expect(validateAudioDuration(185, { required: true })).toBe(185);
    expect(() => validateAudioDuration(5, { required: true })).toThrow(/duration/i);
    expect(() => validateAudioDuration(1200, { required: true })).toThrow(/duration/i);
  });

  it('blocks unauthenticated access to all community, admin & notification endpoints', async () => {
    const protectedEndpoints = [
      ['get', '/api/v1/community/tracks'],
      ['get', '/api/v1/community/artists'],
      ['get', '/api/v1/community/albums'],
      ['get', '/api/v1/community/submissions/my'],
      ['post', '/api/v1/community/submissions'],
      ['get', '/api/v1/admin/overview'],
      ['get', '/api/v1/admin/submissions'],
      ['get', '/api/v1/admin/reports'],
      ['get', '/api/v1/admin/audit-logs'],
      ['get', '/api/v1/notifications'],
    ];

    for (const [method, path] of protectedEndpoints) {
      const res = await request(app)[method](path);
      expect(res.status, `${method.toUpperCase()} ${path}`).toBe(401);
    }
  });
});
