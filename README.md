# SonicSpace

> **Listen together. Connect through music.**

SonicSpace is a full-stack MERN social music streaming platform featuring **server-authoritative synchronized listening rooms**, real-time 1:1 Socket.IO messaging, friend presence & live listening activity, personal playlists, HTML5 audio streaming, and MongoDB Atlas aggregation analytics.

Built without Docker, local MongoDB, or in-memory database fallbacks — **MongoDB Atlas Cloud Cluster** is the sole persistent database.

---

## Core Features

- **Collaborative Listening Rooms (Core Differentiator)**
  - Create public or private rooms with collision-safe 6-character codes.
  - Join/leave rooms, live participant roster, host & co-host permission controls.
  - Shared music queue with optional host-approval workflow for participant track suggestions.
  - Server-authoritative timestamp playback state (`currentSong`, `status`, `positionMs`, `lastSyncAt`, monotonic `version`).
  - NTP-style RTT clock offset estimation (`room:ping` / `room:pong`) with sliding-window median and **tiered drift compensation** (`<150ms` ignore · `150–1000ms` gentle `playbackRate` nudge · `>1000ms` hard seek).
  - Automatic host handoff after a configurable grace period when the host disconnects.
  - Empty-room auto-pause and optimistic concurrency (`expectedVersion`) rejection against stale updates.
  - Persistent room chat stored in the unified `Message` collection.
- **Music Streaming & Catalogue**
  - Royalty-free seeded audio catalogue (SoundHelix sample MP3s), artists, albums, and genres.
  - Persistent HTML5 Audio API player across navigation with buffering indicator, error handling, seek bar, volume/mute, shuffle, repeat (`off` / `all` / `one`), and queue drawer.
  - Favourites, recently played history, saved albums, followed artists, and full playlist CRUD + reordering.
- **Social Graph & Live Presence**
  - User search, friend request lifecycle (send, accept, reject, cancel, remove).
  - Real-time online/offline status & live listening activity panel (with one-click jump into friends' public rooms).
  - Song & playlist sharing directly into 1:1 conversations.
- **Real-Time 1:1 Messaging**
  - Authenticated Socket.IO chat with MongoDB Atlas persistence, cursor pagination, typing indicators, read receipts, unread badges, and client-side `clientMessageId` deduplication.
- **Authentication & Security**
  - `bcryptjs` (cost 12), short-lived JWT access tokens (`15m`), rotating `HttpOnly` refresh token cookies (`7d`) with **token-family reuse detection** and multi-device session cap.
  - Helmet security headers, strict shared CORS allowlist, Zod input validation, rate limiting, regex escaping, and Multer memory uploads piped to Cloudinary.
- **Personal Listening Analytics**
  - Real-time MongoDB aggregation pipelines for total listening time, play counts, room plays, top songs, favourite artists, genre share, and daily/weekly/monthly trends rendered with Recharts.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, Zustand, Axios, Socket.IO Client, Lucide React, Recharts |
| **Backend** | Node.js, Express 4, Mongoose 8, Socket.IO 4, JWT, bcryptjs, Multer, Cloudinary, Zod, Helmet, express-rate-limit |
| **Database** | MongoDB Atlas Cloud Cluster (DB: `sonicspace`) |
| **Testing** | Vitest, Supertest, `socket.io-client` |
| **Deployment** | Vercel (Frontend), Railway (Backend — Nixpacks, no Docker), MongoDB Atlas |

---

## Architecture Overview

```mermaid
flowchart LR
  subgraph Client["React + Vite Client (Vercel)"]
    UI["Pages & Glassmorphic Shell"]
    Stores["Zustand Stores"]
    Audio["HTML5 Audio Engine + Drift Loop"]
    API["Axios + Silent Refresh"]
    WS["Socket.IO Client"]
    UI --> Stores
    Stores --> Audio
    Stores --> API
    Stores --> WS
  end

  subgraph Server["Node.js + Express + Socket.IO (Railway)"]
    REST["/api/v1 REST API"]
    SIO["Authenticated Socket.IO Server"]
    Sync["RoomSyncService (Authoritative State)"]
    Services["Domain Services"]
    REST --> Services
    SIO --> Sync --> Services
  end

  subgraph Cloud["Cloud Data & Media"]
    Atlas[("MongoDB Atlas (sonicspace)")]
    CloudMedia["Cloudinary (Avatars)"]
  end

  API -->|"HTTPS + HttpOnly Cookie"| REST
  WS <-->|"WSS (JWT Handshake)"| SIO
  Services <-->|"Mongoose TLS"| Atlas
  Services -->|"Memory Stream"| CloudMedia
```

### Collaborative Sync Sequence

1. Client connects over Socket.IO using its JWT access token and joins `room:<roomId>`.
2. Server validates room access, adds/reconnects participant, cancels any pending host handoff timer, and emits authoritative `room:state` containing `playbackState`, `queue`, `participants`, and `serverTime`.
3. Every 15s (and on join), the client runs `room:ping` → server replies with `serverTime`. Client calculates RTT and sliding-window median `clockOffset`.
4. Expected playback position:
   - `playing`: `positionMs + (Date.now() + clockOffset - lastSyncAt)`
   - `paused`/`stopped`: `positionMs`
5. Every 1s, the client compares `audio.currentTime` against expected position and applies tiered drift correction (`<150ms` ignore, `150–1000ms` `playbackRate` nudge `0.96`/`1.04`, `>1000ms` hard seek).

---

## Folder Structure

```text
sonicspace/
├── backend/
│   ├── config/          # env.js, db.js (Atlas-only), cors.js, storage.js
│   ├── controllers/     # REST controllers
│   ├── middleware/      # auth, validate, rateLimit, upload, error
│   ├── models/          # 10 Mongoose schemas
│   ├── routes/          # /api/v1 routers + /health
│   ├── seeds/           # seed.js (royalty-free Atlas catalogue)
│   ├── services/        # Domain business logic & roomSync.service.js
│   ├── sockets/         # index, presence, chat, room handlers
│   ├── tests/           # Vitest unit, security & Atlas integration tests
│   ├── utils/           # ApiError, ApiResponse, asyncHandler, roomCode, pagination
│   ├── validators/      # Zod request schemas
│   ├── app.js           # Pure Express app (exported for Supertest)
│   ├── server.js        # Fail-fast Atlas boot + HTTP + Socket.IO
│   ├── railway.json     # Railway Nixpacks deploy config
│   └── .env.example
├── frontend/
│   ├── public/          # favicon.svg
│   ├── src/
│   │   ├── components/  # common, layout, music, social
│   │   ├── context/     # SocketContext.jsx
│   │   ├── pages/       # Auth, Home, Discover, Search, Library, Playlists,
│   │   │                # Albums, Artists, Messages, ListeningRooms, Profile, Settings
│   │   ├── services/    # api.js, socket.js, audioEngine.js, domain.services.js
│   │   ├── store/       # Zustand stores (UI, Auth, Player, Social, Chat, Room)
│   │   ├── styles/      # Tailwind theme & glassmorphism utilities
│   │   └── utils/       # constants, formatTime, errors
│   ├── vercel.json      # SPA fallback rewrite
│   └── .env.example
└── package.json         # Root convenience scripts
```

---

## MongoDB Atlas Collections (10 Models)

1. `User` — identity, bcrypt hash (`select: false`), bounded refresh token sessions, privacy, live `presence`, friends, favourites, saved albums, followed artists.
2. `Artist` — name, slug, bio, genres, monthly listeners, followers count.
3. `Album` — title, slug, artist ref, cover image, type (`album`/`ep`/`single`), totals.
4. `Song` — title, artist/album refs, genre, duration, HTTPS royalty-free `audioUrl`, play/like counts, license.
5. `Playlist` — owner, collaborators, visibility, ordered `tracks[]`, cached duration.
6. `ListeningHistory` — denormalized `user`, `song`, `artist`, `album`, `genre`, `durationListenedSec`, `completed`, `source` (`solo`/`playlist`/`album`/`room`).
7. `FriendRequest` — canonical `pairKey` partial unique index preventing duplicate bidirectional pending requests.
8. `Conversation` — canonical `participantKey`, `lastMessage`, `unreadCounts` map.
9. `Message` — unified for 1:1 chat (`conversation`) and room chat (`room`) with strict mutual-exclusivity validation, `clientMessageId` deduplication, `readBy[]`, and shared song/playlist refs.
10. `ListeningRoom` — unique `roomCode`, host, roles (`host`/`cohost`/`listener`), settings, authoritative `playbackState`, shared `queue[]` (`approved`/`suggested`), bounded `history[]`.

---

## Local Setup & Environment Variables

### Prerequisites
- Node.js `>= 20`
- A free **MongoDB Atlas Cloud Cluster** (database `sonicspace`, and optionally `sonicspace_test` for integration tests)
- Optional: **Cloudinary** account for avatar uploads

### 1. Install Dependencies
```powershell
npm run install:all
```

### 2. Configure Environment Files
```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Generate strong JWT secrets locally:
```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Fill in `backend/.env`:
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
ALLOWED_ORIGINS=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/sonicspace?retryWrites=true&w=majority
MONGODB_TEST_URI=mongodb+srv://<username>:<password>@<cluster-url>/sonicspace_test?retryWrites=true&w=majority
JWT_ACCESS_SECRET=<generated-secret-1>
JWT_REFRESH_SECRET=<generated-secret-2>
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
CLOUDINARY_CLOUD_NAME=<optional>
CLOUDINARY_API_KEY=<optional>
CLOUDINARY_API_SECRET=<optional>
```

Fill in `frontend/.env`:
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000
VITE_APP_NAME=SonicSpace
```

> **Atlas Security:** Add your IP under **MongoDB Atlas → Network Access** and never commit `.env` files.

### 3. Seed Royalty-Free Music Catalogue
```powershell
npm --prefix backend run seed
```

### 4. Run Development Servers
```powershell
npm run dev:backend
npm run dev:frontend
```

Verify health check:
```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health | ConvertTo-Json -Depth 4
```

---

## REST API Summary (`/api/v1`)

| Module | Endpoints |
| :--- | :--- |
| **System** | `GET /health` |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, `GET /auth/me` |
| **Users** | `GET /users/search`, `GET /users/:userId`, `PATCH /users/me`, `PATCH /users/me/avatar`, `PATCH /users/me/password` |
| **Music** | `GET /songs`, `GET /songs/trending`, `GET /songs/genres`, `GET /songs/favorites`, `GET /songs/recently-played`, `GET /songs/library`, `GET /songs/:songId`, `POST /songs/:songId/like`, `POST /songs/:songId/play`, `GET /artists`, `GET /artists/:artistId`, `POST /artists/:artistId/follow`, `GET /albums`, `GET /albums/:albumId`, `POST /albums/:albumId/save`, `GET /search` |
| **Playlists** | `GET /playlists/me`, `GET /playlists/discover`, `POST /playlists`, `GET/PATCH/DELETE /playlists/:playlistId`, `POST /playlists/:playlistId/tracks`, `DELETE /playlists/:playlistId/tracks/:songId`, `PATCH /playlists/:playlistId/reorder` |
| **Social** | `GET /social/friends`, `GET /social/requests`, `POST /social/requests`, `POST /social/requests/:requestId/accept`, `POST /social/requests/:requestId/reject`, `DELETE /social/requests/:requestId`, `DELETE /social/friends/:friendId` |
| **Chat** | `GET /chat/conversations`, `POST /chat/conversations`, `GET /chat/conversations/:conversationId/messages`, `POST /chat/conversations/:conversationId/read`, `GET /chat/unread-count` |
| **Rooms** | `GET /rooms`, `POST /rooms`, `GET /rooms/code/:roomCode`, `POST /rooms/join`, `GET /rooms/:roomId`, `PATCH /rooms/:roomId/settings`, `POST /rooms/:roomId/leave`, `DELETE /rooms/:roomId`, `GET /rooms/:roomId/messages`, `POST /rooms/:roomId/queue`, `DELETE /rooms/:roomId/queue/:queueItemId`, `POST /rooms/:roomId/queue/:queueItemId/approve`, `POST /rooms/:roomId/participants/:userId/role` |
| **Analytics** | `GET /analytics/overview`, `GET /analytics/top-songs`, `GET /analytics/top-artists`, `GET /analytics/genres`, `GET /analytics/trends` |

---

## Socket.IO Events

- **Presence:** `presence:update_activity` → `presence:friend_status`
- **Social:** `social:friend_request`, `social:request_accepted`
- **1:1 Chat:** `chat:join_conversation`, `chat:leave_conversation`, `chat:send_message` → `chat:new_message` / `chat:inbox_updated`, `chat:typing_start`/`chat:typing_stop` → `chat:typing`, `chat:mark_read` → `chat:read_receipt`
- **Listening Rooms:** `room:ping` ↔ `room:pong`, `room:join` → `room:state` / `room:participant_joined`, `room:leave` → `room:participant_left` / `room:host_changed`, `room:playback_command` → `room:sync`, `room:track_ended`, `room:queue_add`/`remove`/`approve` → `room:queue_updated`, `room:chat_send` → `room:chat_message`, `room:closed`, `room:error`

---

## Testing

```powershell
npm run test:backend
npm run build:frontend
```

- Pure unit, schema validation, security, and server-authoritative sync tests always run without external credentials.
- Full end-to-end REST + Socket.IO integration tests (`backend/tests/atlas.integration.test.js`) automatically execute when `MONGODB_TEST_URI` points to a real MongoDB Atlas test database.

---

## Deployment (No Docker)

### Backend → Railway
1. Connect this repository in Railway and set **Root Directory** to `backend`.
2. Railway automatically uses `backend/railway.json` (Nixpacks, `npm start`, healthcheck `/api/v1/health`).
3. Set production environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI` (Atlas cluster URI)
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (strong 64-byte secrets)
   - `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`
   - `CLIENT_URL=https://<your-app>.vercel.app`
   - `ALLOWED_ORIGINS=https://<your-app>.vercel.app`
   - `CLOUDINARY_*` (for persistent avatar uploads)

### Frontend → Vercel
1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. Framework preset: **Vite** (`npm run build`, output `dist`). `frontend/vercel.json` handles SPA route rewrites.
3. Set production environment variables (zero secrets!):
   - `VITE_API_BASE_URL=https://<your-service>.up.railway.app/api/v1`
   - `VITE_SOCKET_URL=https://<your-service>.up.railway.app`

---

## Future Enhancements
- OAuth2 social login (Google / GitHub)
- Redis adapter for horizontally scaled Socket.IO multi-instance room broadcasting
- Collaborative real-time playlist editing & live track reactions in rooms
- Custom Web Audio API equalizer and waveform visualizer
