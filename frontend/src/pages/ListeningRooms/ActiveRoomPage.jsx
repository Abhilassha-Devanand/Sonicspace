import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Radio,
  Copy,
  Check,
  LogOut,
  Users,
  ListMusic,
  MessageSquare,
  Send,
  Shield,
  Plus,
  Trash2,
  CheckCircle2,
  Disc3,
  Power,
} from 'lucide-react';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import { musicService, roomService } from '../../services/domain.services.js';
import Avatar from '../../components/common/Avatar.jsx';
import { formatClockTime, formatDuration } from '../../utils/formatTime.js';

export default function ActiveRoomPage() {
  const { roomId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const joinedVia = location.state?.joinedVia || 'lobby';
  const user = useAuthStore((s) => s.user);
  const { currentTime, duration } = usePlayerStore();
  const {
    activeRoom,
    playbackState,
    queue,
    participants,
    messages,
    rttMs,
    driftMs,
    syncStatus,
    liveNotice,
    clearLiveNotice,
    loading,
    error,
    joinRoomSession,
    leaveRoomSession,
    sendPlaybackCommand,
    addTrackToQueue,
    removeQueueItem,
    approveQueueItem,
    sendRoomChat,
  } = useRoomStore();

  const [sideTab, setSideTab] = useState('queue'); // 'queue' | 'chat' | 'people'
  const [chatInput, setChatInput] = useState('');
  const [trackQuery, setTrackQuery] = useState('');
  const [searchTracks, setSearchTracks] = useState([]);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState('');
  const chatEndRef = useRef(null);

  useEffect(() => {
    joinRoomSession({ roomId, joinedVia }).catch(() => {});
    return () => {
      leaveRoomSession();
    };
  }, [roomId, joinedVia, joinRoomSession, leaveRoomSession]);

  useEffect(() => {
    if (!liveNotice) return undefined;
    const t = setTimeout(() => clearLiveNotice(), 5000);
    return () => clearTimeout(t);
  }, [liveNotice, clearLiveNotice]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!trackQuery.trim()) {
      setSearchTracks([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      musicService
        .search(trackQuery.trim(), 'songs')
        .then((res) => setSearchTracks(res.songs || []))
        .catch(() => {});
    }, 280);
    return () => clearTimeout(timer);
  }, [trackQuery]);

  if (loading && !activeRoom) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center text-sm text-slate-400">
        Connecting &amp; synchronizing room state…
      </div>
    );
  }

  if (error && !activeRoom) {
    return (
      <div className="glass-card mx-auto mt-10 max-w-md rounded-2xl p-8 text-center">
        <p className="font-display text-lg font-semibold text-white">Unable to Enter Room</p>
        <p className="mt-2 text-xs text-rose-300">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/rooms')}
          className="mt-5 rounded-xl bg-sonic-gradient px-5 py-2 text-xs font-semibold text-white"
        >
          Back to Lobby
        </button>
      </div>
    );
  }

  if (!activeRoom) return null;

  const isHost = String(activeRoom.host?._id || activeRoom.host) === String(user?._id);
  const myParticipant = participants.find(
    (p) => String(p.user?._id || p.user) === String(user?._id)
  );
  const canControl =
    isHost || (activeRoom.settings?.allowCoHostControl && myParticipant?.role === 'cohost');
  const currentSong = playbackState?.currentSong;
  const isPlaying = playbackState?.status === 'playing';
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const runCommand = async (action, extra = {}) => {
    setActionError('');
    try {
      await sendPlaybackCommand(action, extra);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(activeRoom.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    await sendRoomChat(chatInput.trim());
    setChatInput('');
  };

  const handleLeave = async () => {
    await leaveRoomSession();
    navigate('/rooms');
  };

  const handleCloseRoom = async () => {
    await roomService.close(activeRoom._id);
    await leaveRoomSession();
    navigate('/rooms');
  };

  const handleToggleRole = async (targetUserId, nextRole) => {
    await roomService.updateRole(activeRoom._id, targetUserId, nextRole);
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Room Header */}
      <header className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate font-display text-xl font-bold text-white sm:text-2xl">
              {activeRoom.name}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              <Radio className="h-3 w-3 animate-pulse" />
              {syncStatus.toUpperCase()}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="font-mono">RTT {rttMs}ms</span>
            <span className="font-mono">Drift {driftMs}ms</span>
            <span>{participants.filter((p) => p.isConnected).length} listening</span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 font-mono text-violet-200 hover:bg-white/10"
            >
              Code: {activeRoom.roomCode}
              {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isHost && (
            <button
              type="button"
              onClick={handleCloseRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <Power className="h-3.5 w-3.5" /> End Room
            </button>
          )}
          <button
            type="button"
            onClick={handleLeave}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            <LogOut className="h-3.5 w-3.5" /> Leave
          </button>
        </div>
      </header>

      {liveNotice && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-medium text-emerald-200">
          <span className="inline-flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-300" />
            {liveNotice.text}
          </span>
          <button type="button" onClick={clearLiveNotice} className="text-emerald-300 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {actionError && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          {actionError}
        </p>
      )}

      {/* Main Split Stage */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* Synchronized Playback Stage */}
        <section className="glass-panel flex flex-col justify-between rounded-3xl p-6">
          <div className="flex flex-col items-center text-center sm:flex-row sm:items-center sm:text-left sm:gap-6">
            {currentSong?.coverImageUrl ? (
              <img
                src={currentSong.coverImageUrl}
                alt={currentSong.title}
                className={`h-44 w-44 shrink-0 rounded-2xl object-cover shadow-2xl ring-2 ring-violet-400/30 ${
                  isPlaying ? 'shadow-glow' : ''
                }`}
              />
            ) : (
              <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-2xl bg-elevated">
                <Disc3 className="h-14 w-14 text-violet-300/60" />
              </div>
            )}

            <div className="mt-4 min-w-0 flex-1 sm:mt-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                {canControl ? 'You control room playback' : 'Synced to room host'}
              </span>
              <h2 className="mt-1 truncate font-display text-2xl font-bold text-white sm:text-3xl">
                {currentSong?.title || 'No track playing'}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {currentSong?.artist?.name || 'Add a track from the shared queue panel to begin.'}
              </p>
              {currentSong?.album?.title && (
                <p className="mt-0.5 text-xs text-slate-400">{currentSong.album.title}</p>
              )}
            </div>
          </div>

          {/* Authoritative Seek Bar */}
          <div className="mt-8 space-y-2">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              disabled={!canControl || !currentSong}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => runCommand('seek', { positionMs: Number(e.target.value) * 1000 })}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-violet-500 disabled:cursor-not-allowed"
              style={{
                background: `linear-gradient(to right, #8b5cf6 ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
              }}
            />
            <div className="flex justify-between text-xs tabular-nums text-slate-400">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="mt-6 flex items-center justify-center gap-5">
            <button
              type="button"
              disabled={!canControl}
              onClick={() => runCommand('previous')}
              className="rounded-xl p-2.5 text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <SkipBack className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={!canControl}
              onClick={() => runCommand(isPlaying ? 'pause' : 'play')}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-sonic-gradient text-white shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="ml-0.5 h-6 w-6" />}
            </button>
            <button
              type="button"
              disabled={!canControl}
              onClick={() => runCommand('next')}
              className="rounded-xl p-2.5 text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <SkipForward className="h-5 w-5" />
            </button>
          </div>
        </section>

        {/* Right Side Panel: Queue / Room Chat / Participants */}
        <section className="glass-card flex h-[480px] flex-col overflow-hidden rounded-3xl">
          <div className="grid grid-cols-3 border-b border-border p-1.5">
            {[
              { key: 'queue', label: `Queue (${queue.length})`, icon: ListMusic },
              { key: 'chat', label: 'Chat', icon: MessageSquare },
              { key: 'people', label: `People (${participants.length})`, icon: Users },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setSideTab(key)}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition ${
                  sideTab === key ? 'bg-violet-500/25 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {sideTab === 'queue' && (
            <div className="flex flex-1 flex-col overflow-hidden p-3">
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Search songs to add to room queue…"
                className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
              />
              {searchTracks.length > 0 && (
                <div className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-xl border border-violet-400/20 bg-void/80 p-2">
                  {searchTracks.map((song) => (
                    <div key={song._id} className="flex items-center justify-between gap-2 rounded-lg p-1.5 hover:bg-white/5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">{song.title}</p>
                        <p className="truncate text-[10px] text-slate-400">{song.artist?.name}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addTrackToQueue(song._id).catch((err) => setActionError(err.message));
                          setTrackQuery('');
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-violet-500/25 px-2 py-1 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/40"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto">
                {queue.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-500">
                    Shared queue is empty. Search above to add songs.
                  </p>
                ) : (
                  queue.map((item) => (
                    <div key={item._id} className="flex items-center gap-2.5 rounded-xl bg-white/[0.03] p-2">
                      <img
                        src={item.song?.coverImageUrl}
                        alt=""
                        className="h-9 w-9 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-white">{item.song?.title}</p>
                        <p className="truncate text-[10px] text-slate-400">
                          {item.song?.artist?.name} ·{' '}
                          {item.status === 'suggested' ? (
                            <span className="text-amber-300">Pending approval</span>
                          ) : (
                            `Added by ${item.addedBy?.displayName || 'guest'}`
                          )}
                        </p>
                      </div>
                      {item.status === 'suggested' && canControl && (
                        <button
                          type="button"
                          onClick={() => approveQueueItem(item._id)}
                          title="Approve suggestion"
                          className="rounded p-1 text-emerald-400 hover:bg-emerald-500/15"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      )}
                      {(canControl || String(item.addedBy?._id) === String(user?._id)) && (
                        <button
                          type="button"
                          onClick={() => removeQueueItem(item._id)}
                          title="Remove track"
                          className="rounded p-1 text-slate-500 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {sideTab === 'chat' && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                {messages.map((msg) =>
                  msg.type === 'system' ? (
                    <div key={msg._id} className="py-1 text-center">
                      <span className="inline-block rounded-full bg-violet-500/15 px-3 py-1 text-[10px] font-medium text-violet-200">
                        {msg.content}
                      </span>
                    </div>
                  ) : (
                    <div key={msg._id} className="flex items-start gap-2">
                      <Avatar user={msg.sender} size="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-violet-200">
                          {msg.sender?.displayName}{' '}
                          <span className="font-normal text-slate-500">{formatClockTime(msg.createdAt)}</span>
                        </p>
                        <p className="break-words text-xs text-slate-200">{msg.content}</p>
                      </div>
                    </div>
                  )
                )}
                <div ref={chatEndRef} />
              </div>
              <form onSubmit={handleSendChat} className="flex gap-2 border-t border-border p-3">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Chat with the room…"
                  className="flex-1 rounded-xl border border-border bg-elevated px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
                />
                <button
                  type="submit"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-sonic-gradient text-white"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}

          {sideTab === 'people' && (
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {participants.map((p) => {
                const pid = String(p.user?._id || p.user);
                return (
                  <div key={pid} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] p-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar user={{ ...p.user, presence: { isOnline: p.isConnected } }} size="sm" showStatus />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {p.user?.displayName || 'Listener'}
                        </p>
                        <p className="text-[10px] capitalize text-violet-300">
                          {p.role}
                          {p.role !== 'host' && p.joinedVia
                            ? ` · ${p.joinedVia === 'code' ? 'via room code' : 'from Live Rooms'}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    {isHost && pid !== String(user?._id) && (
                      <button
                        type="button"
                        onClick={() => handleToggleRole(pid, p.role === 'cohost' ? 'listener' : 'cohost')}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[10px] text-slate-300 hover:bg-white/10"
                      >
                        <Shield className="h-3 w-3" />
                        {p.role === 'cohost' ? 'Demote' : 'Make Co-host'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
