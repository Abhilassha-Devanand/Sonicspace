/**
 * End-to-end integration tests against a live MongoDB Atlas test cluster.
 *
 * Strictly Atlas-only: NEVER falls back to local MongoDB or an in-memory DB.
 * Automatically runs when MONGODB_TEST_URI is set in backend/.env.
 */
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Server as SocketIOServer } from 'socket.io';
import { io as createClient } from 'socket.io-client';
import dotenv from 'dotenv';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { initializeSocketIO } from '../sockets/index.js';
import User from '../models/User.js';
import Artist from '../models/Artist.js';
import Album from '../models/Album.js';
import Song from '../models/Song.js';
import Playlist from '../models/Playlist.js';
import FriendRequest from '../models/FriendRequest.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import ListeningRoom from '../models/ListeningRoom.js';
import ListeningHistory from '../models/ListeningHistory.js';
import MusicSubmission from '../models/MusicSubmission.js';
import CommunityArtist from '../models/CommunityArtist.js';
import CommunityAlbum from '../models/CommunityAlbum.js';
import Notification from '../models/Notification.js';
import ContentReport from '../models/ContentReport.js';
import ModerationAuditLog from '../models/ModerationAuditLog.js';
import AuditLog from '../models/AuditLog.js';
import AdminInvitation from '../models/AdminInvitation.js';
import AdminSession from '../models/AdminSession.js';
import { generateTotpCode } from '../utils/totp.js';

dotenv.config();

const testUri = process.env.MONGODB_TEST_URI;
const hasRealAtlasTestUri =
  Boolean(testUri) &&
  !testUri.includes('<username>') &&
  !testUri.includes('localhost') &&
  !testUri.includes('127.0.0.1');

const suite = hasRealAtlasTestUri ? describe : describe.skip;

suite('MongoDB Atlas Full Integration Suite (REST + Socket.IO)', () => {
  let server;
  let io;
  let baseUrl;
  let userAToken;
  let userBToken;
  let userAId;
  let userBId;
  let songId;
  let roomId;

  beforeAll(async () => {
    await connectDB(testUri);
    await Promise.all([
      User.deleteMany({}),
      Artist.deleteMany({}),
      Album.deleteMany({}),
      Song.deleteMany({}),
      Playlist.deleteMany({}),
      FriendRequest.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      ListeningRoom.deleteMany({}),
      ListeningHistory.deleteMany({}),
      MusicSubmission.deleteMany({}),
      CommunityArtist.deleteMany({}),
      CommunityAlbum.deleteMany({}),
      Notification.deleteMany({}),
      ContentReport.deleteMany({}),
      ModerationAuditLog.deleteMany({}),
      AuditLog.deleteMany({}),
      AdminInvitation.deleteMany({}),
      AdminSession.deleteMany({}),
    ]);

    server = http.createServer(app);
    io = new SocketIOServer(server);
    app.set('io', io);
    initializeSocketIO(io);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => io?.close(resolve) ?? resolve());
    await new Promise((resolve) => server?.close(resolve) ?? resolve());
    await disconnectDB();
  });

  it('registers users, rotates refresh tokens, and creates seed song', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      username: 'alice_sonic',
      displayName: 'Alice',
      email: 'alice@sonicspace.test',
      password: 'Password123',
    });
    expect(regA.status).toBe(201);
    userAToken = regA.body.data.accessToken;
    userAId = regA.body.data.user._id;

    const regB = await request(app).post('/api/v1/auth/register').send({
      username: 'bob_sonic',
      displayName: 'Bob',
      email: 'bob@sonicspace.test',
      password: 'Password123',
    });
    expect(regB.status).toBe(201);
    userBToken = regB.body.data.accessToken;
    userBId = regB.body.data.user._id;

    const artist = await Artist.create({
      name: 'Test Synth',
      slug: 'test-synth',
      imageUrl: 'https://example.com/artist.jpg',
      genres: ['electronic'],
    });
    const album = await Album.create({
      title: 'Test Album',
      slug: 'test-album',
      artist: artist._id,
      coverImageUrl: 'https://example.com/album.jpg',
      releaseDate: new Date(),
      genre: 'electronic',
    });
    const song = await Song.create({
      title: 'Sync Pulse',
      artist: artist._id,
      album: album._id,
      genre: 'electronic',
      durationSec: 180,
      coverImageUrl: 'https://example.com/album.jpg',
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
      releaseDate: new Date(),
      license: 'Test CC',
    });
    songId = String(song._id);

    // Invalid login fails with 401
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'alice@sonicspace.test',
      password: 'WrongPassword99',
    });
    expect(badLogin.status).toBe(401);

    // Refresh cookie rotates cleanly
    const refreshCookie = regA.headers['set-cookie'];
    expect(refreshCookie).toBeTruthy();
    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshed.status).toBe(200);
    userAToken = refreshed.body.data.accessToken;
  }, 30000);

  it('supports music catalogue, playlists, play recording, and analytics aggregations', async () => {
    const songsRes = await request(app)
      .get('/api/v1/songs')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(songsRes.status).toBe(200);
    expect(songsRes.body.data.songs).toHaveLength(1);

    const searchRes = await request(app)
      .get('/api/v1/search?q=Sync')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.songs).toHaveLength(1);

    const plRes = await request(app)
      .post('/api/v1/playlists')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Integration Mix', isPublic: true });
    expect(plRes.status).toBe(201);
    const playlistId = plRes.body.data.playlist._id;

    const addRes = await request(app)
      .post(`/api/v1/playlists/${playlistId}/tracks`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ songId });
    expect(addRes.status).toBe(200);
    expect(addRes.body.data.playlist.tracks).toHaveLength(1);

    const playRes = await request(app)
      .post(`/api/v1/songs/${songId}/play`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ durationListenedSec: 150, source: 'room' });
    expect(playRes.status).toBe(201);

    const overviewRes = await request(app)
      .get('/api/v1/analytics/overview?range=30d')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.overview.totalPlays).toBe(1);
    expect(overviewRes.body.data.overview.roomPlays).toBe(1);
    expect(overviewRes.body.data.overview.totalListeningSeconds).toBe(150);
  });

  it('completes friend request lifecycle and prevents duplicates', async () => {
    const sent = await request(app)
      .post('/api/v1/social/requests')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ receiverId: userBId });
    expect(sent.status).toBe(201);

    const dup = await request(app)
      .post('/api/v1/social/requests')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ receiverId: userBId });
    expect(dup.status).toBe(409);

    const accepted = await request(app)
      .post(`/api/v1/social/requests/${sent.body.data.friendRequest._id}/accept`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(accepted.status).toBe(200);
  });

  it('persists 1:1 chat messages and enforces room playback synchronization', async () => {
    const convRes = await request(app)
      .post('/api/v1/chat/conversations')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ participantId: userBId });
    expect(convRes.status).toBe(201);
    const conversationId = convRes.body.data.conversation._id;

    const roomRes = await request(app)
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Atlas Sync Lab', initialSongId: songId });
    expect(roomRes.status).toBe(201);
    roomId = roomRes.body.data.room._id;

    const hostSocket = createClient(baseUrl, { auth: { token: userAToken } });
    const guestSocket = createClient(baseUrl, { auth: { token: userBToken } });

    try {
      await Promise.all([
        new Promise((resolve) => hostSocket.on('connect', resolve)),
        new Promise((resolve) => guestSocket.on('connect', resolve)),
      ]);

      // 1:1 Chat delivery + deduplication + MongoDB persistence
      const hostConvJoin = await new Promise((resolve) =>
        hostSocket.emit('chat:join_conversation', { conversationId }, resolve)
      );
      const guestConvJoin = await new Promise((resolve) =>
        guestSocket.emit('chat:join_conversation', { conversationId }, resolve)
      );
      expect(hostConvJoin.ok).toBe(true);
      expect(guestConvJoin.ok).toBe(true);

      const receivedMsg = new Promise((resolve) =>
        guestSocket.once('chat:new_message', resolve)
      );
      const msgAck = await new Promise((resolve) =>
        hostSocket.emit(
          'chat:send_message',
          { conversationId, clientMessageId: 'msg-dedup-1', content: 'Hey Bob!' },
          resolve
        )
      );
      expect(msgAck.ok).toBe(true);
      const delivered = await receivedMsg;
      expect(delivered.message.content).toBe('Hey Bob!');

      // Duplicate clientMessageId should deduplicate cleanly
      const dupAck = await new Promise((resolve) =>
        hostSocket.emit(
          'chat:send_message',
          { conversationId, clientMessageId: 'msg-dedup-1', content: 'Hey Bob!' },
          resolve
        )
      );
      expect(dupAck.ok).toBe(true);
      expect(dupAck.deduplicated).toBe(true);

      const historyRes = await request(app)
        .get(`/api/v1/chat/conversations/${conversationId}/messages`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.messages).toHaveLength(1);

      // Listening room join + NTP clock ping + host-controlled sync
      const hostJoin = await new Promise((resolve) =>
        hostSocket.emit('room:join', { roomId }, resolve)
      );
      const guestJoin = await new Promise((resolve) =>
        guestSocket.emit('room:join', { roomId }, resolve)
      );
      expect(hostJoin.ok).toBe(true);
      expect(guestJoin.ok).toBe(true);

      const pong = await new Promise((resolve) =>
        guestSocket.emit('room:ping', { t0: Date.now() }, resolve)
      );
      expect(typeof pong.serverTime).toBe('number');

      // Guest cannot control playback
      const denied = await new Promise((resolve) =>
        guestSocket.emit('room:playback_command', { roomId, action: 'play' }, resolve)
      );
      expect(denied.ok).toBe(false);
      expect(denied.code).toBe('PLAYBACK_FORBIDDEN');

      // Host starts playback and guest receives room:sync
      const syncPromise = new Promise((resolve) => guestSocket.once('room:sync', resolve));
      const allowed = await new Promise((resolve) =>
        hostSocket.emit('room:playback_command', { roomId, action: 'play' }, resolve)
      );
      expect(allowed.ok).toBe(true);
      const synced = await syncPromise;
      expect(synced.playbackState.status).toBe('playing');
      expect(typeof synced.serverTime).toBe('number');

      // Host seeks to 42s and guest receives authoritative position
      const seekPromise = new Promise((resolve) => guestSocket.once('room:sync', resolve));
      const seekAck = await new Promise((resolve) =>
        hostSocket.emit(
          'room:playback_command',
          { roomId, action: 'seek', positionMs: 42000 },
          resolve
        )
      );
      expect(seekAck.ok).toBe(true);
      const seeked = await seekPromise;
      expect(seeked.playbackState.positionMs).toBe(42000);
    } finally {
      hostSocket.close();
      guestSocket.close();
    }
  });

  it('runs full Community Studio submission, admin moderation, notifications, and takedown lifecycle', async () => {
    // Promote Alice to admin ONLY in DB (never via API/frontend)
    await User.updateOne({ _id: userAId }, { $set: { role: 'admin' } });

    // Bob submits without licensing confirmation -> 400
    const missingLicense = await request(app)
      .post('/api/v1/community/submissions')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({
        songTitle: 'Indie Echoes',
        artistName: 'Bob Indie',
        genre: 'indie',
        duration: 210,
        audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
        artworkUrl: 'https://images.unsplash.com/photo-1614149162883-504ce4d13909?w=600',
        confirmedOriginalOrLicensed: false,
      });
    expect(missingLicense.status).toBe(400);
    expect(missingLicense.body.code).toBe('LICENSING_CONFIRMATION_REQUIRED');

    // Bob submits valid original track -> 201 pending_review
    const created = await request(app)
      .post('/api/v1/community/submissions')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({
        songTitle: 'Indie Echoes',
        artistName: 'Bob Indie',
        albumName: 'Night Sketches',
        genre: 'indie',
        description: 'Original home studio recording.',
        duration: 210,
        audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
        artworkUrl: 'https://images.unsplash.com/photo-1614149162883-504ce4d13909?w=600',
        confirmedOriginalOrLicensed: true,
        licenseType: 'original_copyright',
      });
    expect(created.status).toBe(201);
    const submissionId = created.body.data.submission._id;
    expect(created.body.data.submission.submissionStatus).toBe('pending_review');

    // Duplicate active submission blocked -> 409
    const dup = await request(app)
      .post('/api/v1/community/submissions')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({
        songTitle: 'indie   echoes',
        artistName: 'bob indie',
        genre: 'indie',
        duration: 210,
        audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
        artworkUrl: 'https://images.unsplash.com/photo-1614149162883-504ce4d13909?w=600',
        confirmedOriginalOrLicensed: true,
      });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_SUBMISSION');

    // Pending submission MUST NOT be visible in public community catalogue
    const hiddenTracks = await request(app)
      .get('/api/v1/community/tracks')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(hiddenTracks.status).toBe(200);
    expect(hiddenTracks.body.data.tracks).toHaveLength(0);

    // Non-admin Bob MUST receive 403 on admin routes
    const bobAdminDenied = await request(app)
      .get('/api/v1/admin/submissions')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(bobAdminDenied.status).toBe(403);
    expect(bobAdminDenied.body.code).toBe('PERMISSION_DENIED');

    const bobApproveDenied = await request(app)
      .patch(`/api/v1/admin/submissions/${submissionId}/review`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ action: 'approve' });
    expect(bobApproveDenied.status).toBe(403);

    // Admin Alice received notification for new submission
    const adminNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(adminNotifs.status).toBe(200);
    expect(adminNotifs.body.data.notifications.some((n) => n.type === 'admin_new_submission')).toBe(true);

    // Admin approves & publishes submission (without auto-verifying artist)
    const approved = await request(app)
      .patch(`/api/v1/admin/submissions/${submissionId}/review`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ action: 'approve', reason: 'Clean audio and verified original license.' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.submission.submissionStatus).toBe('approved');
    const publishedSongId = approved.body.data.submission.publishedSong._id;
    const communityArtistId = approved.body.data.submission.communityArtist;

    // Community artist is NOT auto-verified
    const artistDetail = await request(app)
      .get(`/api/v1/community/artists/${communityArtistId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(artistDetail.status).toBe(200);
    expect(artistDetail.body.data.artist.isVerified).toBe(false);

    // Approved track IS now publicly visible in Community Discover & main catalogue
    const publicTracks = await request(app)
      .get('/api/v1/community/tracks')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(publicTracks.status).toBe(200);
    expect(publicTracks.body.data.tracks).toHaveLength(1);
    expect(publicTracks.body.data.tracks[0]._id).toBe(publishedSongId);

    // Submitter Bob received approval notification
    const bobNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(bobNotifs.body.data.notifications.some((n) => n.type === 'submission_approved')).toBe(true);

    // Report track & admin executes takedown
    const reportRes = await request(app)
      .post(`/api/v1/community/tracks/${publishedSongId}/report`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ reason: 'copyright', details: 'Testing takedown flow.' });
    expect(reportRes.status).toBe(201);

    const takedown = await request(app)
      .patch(`/api/v1/admin/reports/${reportRes.body.data.report._id}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ status: 'resolved', takedownSong: true, resolutionNote: 'Removed in test.' });
    expect(takedown.status).toBe(200);

    // Removed track MUST immediately disappear from public community catalogue
    const afterRemoval = await request(app)
      .get('/api/v1/community/tracks')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(afterRemoval.body.data.tracks).toHaveLength(0);

    // Audit log recorded moderation actions
    const logsRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.logs.length).toBeGreaterThanOrEqual(2);
  }, 30000);

  it('enforces 4-role RBAC, staff invitations, suspension, MFA, and room join announcements', async () => {
    // Public registration ignores injected role field (always "user")
    const escalationReg = await request(app).post('/api/v1/auth/register').send({
      username: 'sneaky_user',
      displayName: 'Sneaky',
      email: 'sneaky@sonicspace.test',
      password: 'Password123',
      role: 'super_admin',
    });
    expect(escalationReg.status).toBe(201);
    expect(escalationReg.body.data.user.role).toBe('user');
    const sneakyToken = escalationReg.body.data.accessToken;
    const sneakyId = escalationReg.body.data.user._id;

    // Regular user denied on adminPortal login
    const userPortalDenied = await request(app).post('/api/v1/auth/login').send({
      identifier: 'sneaky@sonicspace.test',
      password: 'Password123',
      adminPortal: true,
    });
    expect(userPortalDenied.status).toBe(403);

    // Admin (Alice) cannot invite administrators or manage settings (super_admin only)
    const adminInviteDenied = await request(app)
      .post('/api/v1/admin/administrators/invite')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ email: 'otheradmin@sonicspace.test', role: 'admin' });
    expect(adminInviteDenied.status).toBe(403);

    // Admin (Alice) CAN suspend sneaky user -> login blocked immediately
    const suspendRes = await request(app)
      .patch(`/api/v1/admin/users/${sneakyId}/status`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ accountStatus: 'suspended', reason: 'Policy violation test' });
    expect(suspendRes.status).toBe(200);

    const suspendedLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'sneaky@sonicspace.test',
      password: 'Password123',
    });
    expect(suspendedLogin.status).toBe(403);
    expect(suspendedLogin.body.code).toBe('ACCOUNT_SUSPENDED');

    // Suspended user token rejected by requireAuth
    const suspendedApi = await request(app)
      .get('/api/v1/songs')
      .set('Authorization', `Bearer ${sneakyToken}`);
    expect(suspendedApi.status).toBe(403);

    // Promote Alice to super_admin in DB -> invite new admin & accept single-use token
    await User.updateOne({ _id: userAId }, { $set: { role: 'super_admin' } });
    const inviteRes = await request(app)
      .post('/api/v1/admin/administrators/invite')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ email: 'newadmin@sonicspace.test', role: 'admin' });
    expect(inviteRes.status).toBe(201);
    const inviteToken = inviteRes.body.data.testToken;
    expect(inviteToken).toBeTruthy();

    const acceptRes = await request(app).post('/api/v1/auth/invitations/accept').send({
      token: inviteToken,
      username: 'admin_sonic',
      displayName: 'Admin Sonic',
      password: 'StrongPassword123',
    });
    expect(acceptRes.status).toBe(201);
    expect(acceptRes.body.data.user.role).toBe('admin');
    const secondAdminToken = acceptRes.body.data.accessToken;

    // Reusing single-use invite token fails
    const reuseRes = await request(app).post('/api/v1/auth/invitations/accept').send({
      token: inviteToken,
      username: 'admin_sonic_2',
      displayName: 'Admin 2',
      password: 'StrongPassword123',
    });
    expect(reuseRes.status).toBe(400);
    expect(reuseRes.body.code).toBe('INVITE_USED');

    // Admin CAN view submissions & manage users, but CANNOT invite other admins (super_admin only)
    const adminSubs = await request(app)
      .get('/api/v1/admin/submissions')
      .set('Authorization', `Bearer ${secondAdminToken}`);
    expect(adminSubs.status).toBe(200);

    const adminEscalateDenied = await request(app)
      .post('/api/v1/admin/administrators/invite')
      .set('Authorization', `Bearer ${secondAdminToken}`)
      .send({ email: 'blocked@sonicspace.test', role: 'super_admin' });
    expect(adminEscalateDenied.status).toBe(403);

    // TOTP MFA setup -> enable -> challenge on login
    const mfaSetup = await request(app)
      .post('/api/v1/auth/mfa/setup')
      .set('Authorization', `Bearer ${secondAdminToken}`);
    expect(mfaSetup.status).toBe(200);
    const totpCode = generateTotpCode(mfaSetup.body.data.secret);

    const mfaEnable = await request(app)
      .post('/api/v1/auth/mfa/enable')
      .set('Authorization', `Bearer ${secondAdminToken}`)
      .send({ code: totpCode });
    expect(mfaEnable.status).toBe(200);

    const mfaChallenge = await request(app).post('/api/v1/auth/login').send({
      identifier: 'newadmin@sonicspace.test',
      password: 'StrongPassword123',
      adminPortal: true,
    });
    expect(mfaChallenge.status).toBe(200);
    expect(mfaChallenge.body.data.mfaRequired).toBe(true);

    const mfaVerified = await request(app).post('/api/v1/auth/mfa/verify').send({
      mfaToken: mfaChallenge.body.data.mfaToken,
      code: generateTotpCode(mfaSetup.body.data.secret),
    });
    expect(mfaVerified.status).toBe(200);
    expect(mfaVerified.body.data.accessToken).toBeTruthy();

    // Joining a room via roomCode records joinedVia: 'code' & persists system chat message
    const codeRoom = await request(app)
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Code Join Verify' });
    expect(codeRoom.status).toBe(201);
    const roomCode = codeRoom.body.data.room.roomCode;
    const newRoomId = codeRoom.body.data.room._id;

    // Fresh user joins via code
    const freshReg = await request(app).post('/api/v1/auth/register').send({
      username: 'listener_join',
      displayName: 'Listener Join',
      email: 'listenerjoin@sonicspace.test',
      password: 'Password123',
    });
    const listenerToken = freshReg.body.data.accessToken;

    const joined = await request(app)
      .post('/api/v1/rooms/join')
      .set('Authorization', `Bearer ${listenerToken}`)
      .send({ roomCode });
    expect(joined.status).toBe(200);
    expect(joined.body.data.joinedVia).toBe('code');

    const msgsRes = await request(app)
      .get(`/api/v1/rooms/${newRoomId}/messages`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(msgsRes.status).toBe(200);
    expect(
      msgsRes.body.data.messages.some(
        (m) => m.type === 'system' && m.content.includes('via room code')
      )
    ).toBe(true);
  }, 30000);
});
