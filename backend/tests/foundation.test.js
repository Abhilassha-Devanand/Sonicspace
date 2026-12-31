import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { validateAtlasUri } from '../config/env.js';

describe('Phase 2 Foundation — Atlas URI Guard & Express Shell', () => {
  describe('validateAtlasUri()', () => {
    it('rejects empty or missing URI', () => {
      expect(() => validateAtlasUri('')).toThrow(/required/i);
      expect(() => validateAtlasUri(undefined)).toThrow(/required/i);
    });

    it('rejects template placeholder URI', () => {
      expect(() =>
        validateAtlasUri('mongodb+srv://<username>:<password>@<cluster-url>/sonicspace')
      ).toThrow(/placeholders/i);
    });

    it('rejects localhost and loopback MongoDB URIs', () => {
      expect(() => validateAtlasUri('mongodb://localhost:27017/sonicspace')).toThrow(
        /local database/i
      );
      expect(() => validateAtlasUri('mongodb://127.0.0.1:27017/sonicspace')).toThrow(
        /local database/i
      );
      expect(() => validateAtlasUri('mongodb://0.0.0.0:27017/sonicspace')).toThrow(
        /local database/i
      );
    });

    it('rejects non-Atlas remote mongodb:// URI', () => {
      expect(() => validateAtlasUri('mongodb://user:pass@my-vps.example.com:27017/sonicspace')).toThrow(
        /Atlas/i
      );
    });

    it('accepts valid mongodb+srv:// Atlas URI', () => {
      const valid = 'mongodb+srv://sonicuser:secret@cluster0.abcde.mongodb.net/sonicspace?retryWrites=true&w=majority';
      expect(validateAtlasUri(valid)).toBe(valid);
    });
  });

  describe('Express API Foundation', () => {
    it('GET / returns API metadata with security headers', async () => {
      const res = await request(app).get('/');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.health).toBe('/api/v1/health');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('GET /api/v1/health returns 503 when Atlas is disconnected', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.data.database.isConnected).toBe(false);
      expect(res.body.data.database.status).toBe('disconnected');
    });

    it('returns standardized 404 JSON for unknown routes', async () => {
      const res = await request(app).get('/api/v1/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        success: false,
        code: 'ROUTE_NOT_FOUND',
      });
    });

    it('returns 403 for disallowed CORS origins', async () => {
      const res = await request(app)
        .get('/api/v1/health')
        .set('Origin', 'https://evil.example.com');
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('CORS_FORBIDDEN');
    });
  });
});
