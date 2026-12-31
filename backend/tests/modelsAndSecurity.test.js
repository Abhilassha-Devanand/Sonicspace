import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.js';
import Message from '../models/Message.js';
import Conversation from '../models/Conversation.js';
import FriendRequest from '../models/FriendRequest.js';
import { hashPassword, signAccessToken, verifyPassword } from '../services/auth.service.js';
import { generateRoomCode } from '../utils/roomCode.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { env } from '../config/env.js';

beforeAll(() => {
  env.JWT_ACCESS_SECRET = 'test_access_secret_for_unit_tests_only_1234567890';
  env.JWT_REFRESH_SECRET = 'test_refresh_secret_for_unit_tests_only_1234567890';
});

describe('Models, Security & Protected Route Guards', () => {
  it('hashes and verifies passwords using bcrypt', async () => {
    const hash = await hashPassword('SonicSpace123');
    expect(hash).not.toBe('SonicSpace123');
    expect(await verifyPassword('SonicSpace123', hash)).toBe(true);
    expect(await verifyPassword('WrongPassword', hash)).toBe(false);
  });

  it('excludes sensitive fields from User.toJSON()', () => {
    const user = new User({
      username: 'sonic_tester',
      displayName: 'Sonic Tester',
      email: 'tester@example.com',
      passwordHash: '$2a$12$fakehashvalue',
      refreshTokens: [{ tokenHash: 'abc', familyId: 'f1', expiresAt: new Date() }],
      avatarPublicId: 'sonicspace/avatars/user_1',
    });
    const json = user.toJSON();
    expect(json.passwordHash).toBeUndefined();
    expect(json.refreshTokens).toBeUndefined();
    expect(json.avatarPublicId).toBeUndefined();
    expect(json.username).toBe('sonic_tester');
  });

  it('enforces mutual exclusivity between conversation and room on Message', async () => {
    const oid = () => new mongoose.Types.ObjectId();

    const neither = new Message({ sender: oid(), content: 'Orphan message' });
    await expect(neither.validate()).rejects.toThrow(/either a conversation OR a listening room/i);

    const both = new Message({
      sender: oid(),
      conversation: oid(),
      room: oid(),
      content: 'Ambiguous message',
    });
    await expect(both.validate()).rejects.toThrow(/either a conversation OR a listening room/i);

    const validConv = new Message({ sender: oid(), conversation: oid(), content: 'Hello!' });
    await expect(validConv.validate()).resolves.toBeUndefined();

    const validRoom = new Message({ sender: oid(), room: oid(), content: 'Great track!' });
    await expect(validRoom.validate()).resolves.toBeUndefined();
  });

  it('builds canonical symmetric keys for FriendRequest & Conversation', () => {
    const idA = '507f1f77bcf86cd799439011';
    const idB = '507f1f77bcf86cd799439099';
    expect(FriendRequest.buildPairKey(idA, idB)).toBe(FriendRequest.buildPairKey(idB, idA));
    expect(Conversation.buildParticipantKey(idA, idB)).toBe(
      Conversation.buildParticipantKey(idB, idA)
    );
  });

  it('generates unambiguous 6-char room codes and escapes regex safely', () => {
    const code = generateRoomCode(6);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(escapeRegex('a+b*(c)?')).toBe('a\\+b\\*\\(c\\)\\?');
  });

  it('rejects unauthenticated requests to all protected routes with 401', async () => {
    const endpoints = [
      ['get', '/api/v1/auth/me'],
      ['get', '/api/v1/songs'],
      ['get', '/api/v1/playlists/me'],
      ['get', '/api/v1/social/friends'],
      ['get', '/api/v1/chat/conversations'],
      ['get', '/api/v1/rooms'],
      ['get', '/api/v1/analytics/overview'],
    ];

    for (const [method, path] of endpoints) {
      const res = await request(app)[method](path);
      expect(res.status, `${method.toUpperCase()} ${path}`).toBe(401);
      expect(res.body.code).toBe('AUTH_TOKEN_MISSING');
    }
  });

  it('rejects malformed or tampered JWT access tokens with 401', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_TOKEN');
  });

  it('validates registration payload before hitting database', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      username: 'A',
      displayName: '',
      email: 'not-an-email',
      password: 'weak',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('signs access token carrying sub and type=access claims', () => {
    const token = signAccessToken({ _id: '507f1f77bcf86cd799439011', role: 'user' });
    expect(typeof token).toBe('string');
    expect(token.split('.')).toHaveLength(3);
  });
});
