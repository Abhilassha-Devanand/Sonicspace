import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Radio, Plus, Users, Lock, Hash, Disc3 } from 'lucide-react';
import { musicService, roomService } from '../../services/domain.services.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function ListeningRoomsLobby() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    isPrivate: false,
    allowParticipantQueueAdd: true,
    requireApprovalForQueue: false,
    initialSongId: '',
  });

  const load = () => {
    setLoading(true);
    roomService
      .list({ limit: 30 })
      .then((res) => setRooms(res.data.rooms || []))
      .catch(() => setRooms([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    musicService.getTrending(20).then(setSongs).catch(() => {});
  }, []);

  const handleJoinByCode = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const code = joinCode.trim().toUpperCase();
      const res = await roomService.join({ roomCode: code });
      navigate(`/rooms/${res.room._id}`, { state: { joinedVia: 'code' } });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not find room with that code.'));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const room = await roomService.create({
        name: form.name,
        description: form.description,
        isPrivate: form.isPrivate,
        initialSongId: form.initialSongId || undefined,
        settings: {
          allowParticipantQueueAdd: form.allowParticipantQueueAdd,
          requireApprovalForQueue: form.requireApprovalForQueue,
        },
      });
      navigate(`/rooms/${room._id}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create room.'));
    }
  };

  return (
    <div className="space-y-8 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 px-3 py-1 text-[11px] font-semibold text-violet-200">
            <Radio className="h-3.5 w-3.5" /> Core Experience
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-white">Listening Rooms</h1>
          <p className="mt-1 text-sm text-slate-400">
            Server-authoritative synchronized listening with shared queues and live chat.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          Create Room
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Join by room code */}
      <form onSubmit={handleJoinByCode} className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row">
        <div className="relative flex-1">
          <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Enter 6-character room code (e.g., K7P2QM)"
            maxLength={10}
            className="w-full rounded-xl border border-border bg-elevated py-2.5 pl-10 pr-4 font-mono text-sm uppercase tracking-widest text-white placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 outline-none focus:border-violet-400/60"
          />
        </div>
        <button
          type="submit"
          disabled={joinCode.trim().length < 4}
          className="rounded-xl border border-violet-400/40 bg-violet-500/20 px-6 py-2.5 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/35 disabled:opacity-40"
        >
          Join by Code
        </button>
      </form>

      {/* Create Room Form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="glass-panel space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-lg font-semibold text-white">Launch a Listening Room</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Room Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Midnight Synth Lounge"
                className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Starting Track (optional)</label>
              <select
                value={form.initialSongId}
                onChange={(e) => setForm((p) => ({ ...p, initialSongId: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
              >
                <option value="">Choose later inside room</option>
                {songs.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.title} — {s.artist?.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Describe the vibe (optional)…"
            className="w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
          />

          <div className="flex flex-wrap gap-5 text-xs text-slate-300">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isPrivate}
                onChange={(e) => setForm((p) => ({ ...p, isPrivate: e.target.checked }))}
                className="accent-violet-500"
              />
              Private room (code required)
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowParticipantQueueAdd}
                onChange={(e) => setForm((p) => ({ ...p, allowParticipantQueueAdd: e.target.checked }))}
                className="accent-violet-500"
              />
              Allow participants to add tracks
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.requireApprovalForQueue}
                onChange={(e) => setForm((p) => ({ ...p, requireApprovalForQueue: e.target.checked }))}
                className="accent-violet-500"
              />
              Require host approval for suggestions
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-border px-4 py-2 text-xs font-medium text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-sonic-gradient px-5 py-2 text-xs font-semibold text-white shadow-glow"
            >
              Start Room
            </button>
          </div>
        </form>
      )}

      {/* Active Public Rooms */}
      <section>
        <h2 className="mb-4 font-display text-lg font-semibold text-white">Live Public Rooms</h2>
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">Loading active rooms…</p>
        ) : rooms.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <Radio className="mx-auto h-10 w-10 text-violet-300/70" />
            <p className="mt-3 text-sm font-semibold text-white">No public rooms open yet</p>
            <p className="mt-1 text-xs text-slate-400">
              Be the first host — create a room and share your 6-character code.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <button
                key={room._id}
                type="button"
                onClick={() => navigate(`/rooms/${room._id}`, { state: { joinedVia: 'lobby' } })}
                className="glass-card flex flex-col justify-between rounded-2xl p-5 text-left"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      LIVE
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <Users className="h-3.5 w-3.5" /> {room.activeParticipantsCount || 0}/
                      {room.maxParticipants}
                    </span>
                  </div>
                  <h3 className="mt-3 truncate font-display text-lg font-semibold text-white">
                    {room.name}
                  </h3>
                  {room.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">{room.description}</p>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2.5 border-t border-white/5 pt-3">
                  {room.playbackState?.currentSong?.coverImageUrl ? (
                    <img
                      src={room.playbackState.currentSong.coverImageUrl}
                      alt=""
                      className="h-9 w-9 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-elevated">
                      <Disc3 className="h-4 w-4 text-violet-300" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">
                      {room.playbackState?.currentSong?.title || 'Queue idle'}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      Hosted by {room.host?.displayName}
                    </p>
                  </div>
                  {room.isPrivate && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
