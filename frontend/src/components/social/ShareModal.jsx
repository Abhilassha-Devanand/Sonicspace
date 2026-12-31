import { useEffect, useState } from 'react';
import { X, Send, ListMusic, Disc3, MessageCircle, Copy, Check } from 'lucide-react';
import { chatService, playlistService } from '../../services/domain.services.js';
import { useSocialStore } from '../../store/useSocialStore.js';
import { useChatStore } from '../../store/useChatStore.js';
import Avatar from '../common/Avatar.jsx';

export default function ShareModal({ type = 'song', item, onClose }) {
  const friends = useSocialStore((s) => s.friends);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const [sendingTo, setSendingTo] = useState(null);
  const [sentIds, setSentIds] = useState(new Set());
  const [note, setNote] = useState('');
  const [playlists, setPlaylists] = useState([]);
  const [addingPl, setAddingPl] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const shareUrl =
    typeof window !== 'undefined'
      ? type === 'playlist'
        ? `${window.location.origin}/playlists/${item._id}`
        : `${window.location.origin}/discover`
      : '';

  const trackCount = item.tracks?.length || 0;
  const trackLabel = `${trackCount} ${trackCount === 1 ? 'track' : 'tracks'}`;

  const shareMessage = [
    note.trim(),
    type === 'playlist'
      ? `Check out the playlist "${item.name}" (${trackLabel}) on SonicSpace:`
      : `Listen to "${item.title}" by ${item.artist?.name || 'SonicSpace Artist'} on SonicSpace:`,
    shareUrl,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy link automatically.');
    }
  };

  useEffect(() => {
    if (type === 'song') {
      playlistService.getMine().then(setPlaylists).catch(() => {});
    }
  }, [type]);

  const handleShareToFriend = async (friend) => {
    setSendingTo(friend._id);
    setError('');
    try {
      const conv = await chatService.createConversation(friend._id);
      await sendMessage({
        conversationId: conv._id,
        type,
        content: note || (type === 'song' ? `Check out "${item.title}"` : `Playlist: "${item.name}"`),
        sharedSongId: type === 'song' ? item._id : null,
        sharedPlaylistId: type === 'playlist' ? item._id : null,
      });
      setSentIds((prev) => new Set([...prev, friend._id]));
    } catch (err) {
      setError(err.message || 'Unable to share right now.');
    } finally {
      setSendingTo(null);
    }
  };

  const handleAddToPlaylist = async (playlistId) => {
    setAddingPl(playlistId);
    setError('');
    try {
      await playlistService.addTrack(playlistId, item._id);
      setSentIds((prev) => new Set([...prev, `pl:${playlistId}`]));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add track.');
    } finally {
      setAddingPl(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-md rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            {type === 'song' ? 'Share or Save Track' : 'Share Playlist'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-violet-400/20 bg-elevated/80 p-3">
          {type === 'song' ? (
            <Disc3 className="h-8 w-8 text-violet-300" />
          ) : (
            <ListMusic className="h-8 w-8 text-violet-300" />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {type === 'song' ? item.title : item.name}
            </p>
            <p className="truncate text-xs text-slate-400">
              {type === 'song' ? item.artist?.name : trackLabel}
            </p>
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add an optional message…"
          className="mt-4 w-full rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
        />

        {/* WhatsApp & Copy Link */}
        <div className="mt-4 flex gap-2.5">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
          >
            <MessageCircle className="h-4 w-4" />
            Share on WhatsApp
          </a>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-white/5 px-3.5 py-2.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        </div>

        {type === 'song' && playlists.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Add to Playlist
            </p>
            <div className="max-h-32 space-y-1.5 overflow-y-auto">
              {playlists.map((pl) => {
                const done = sentIds.has(`pl:${pl._id}`);
                return (
                  <button
                    key={pl._id}
                    type="button"
                    disabled={done || addingPl === pl._id}
                    onClick={() => handleAddToPlaylist(pl._id)}
                    className="flex w-full items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2 text-xs text-slate-200 transition hover:bg-white/[0.07] disabled:opacity-60"
                  >
                    <span className="truncate">{pl.name}</span>
                    <span className="text-violet-300">{done ? 'Added' : 'Add'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Send to a Friend
          </p>
          {friends.length === 0 ? (
            <p className="text-xs text-slate-500">Add friends from Search or Profile to share directly.</p>
          ) : (
            <div className="max-h-44 space-y-2 overflow-y-auto">
              {friends.map((friend) => {
                const sent = sentIds.has(friend._id);
                return (
                  <div
                    key={friend._id}
                    className="flex items-center justify-between rounded-xl bg-white/[0.03] px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar user={friend} size="xs" showStatus />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">
                          {friend.displayName}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">@{friend.username}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={sent || sendingTo === friend._id}
                      onClick={() => handleShareToFriend(friend)}
                      className="inline-flex items-center gap-1 rounded-lg bg-violet-500/20 px-2.5 py-1 text-xs font-medium text-violet-200 transition hover:bg-violet-500/35 disabled:opacity-60"
                    >
                      <Send className="h-3 w-3" />
                      {sent ? 'Sent' : 'Send'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
