import { useEffect, useRef, useState } from 'react';
import { Send, MessageSquare, CheckCheck, ListMusic, Play } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useChatStore } from '../../store/useChatStore.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useSocialStore } from '../../store/useSocialStore.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import { chatService } from '../../services/domain.services.js';
import { getSocket } from '../../services/socket.js';
import Avatar from '../../components/common/Avatar.jsx';
import { formatClockTime } from '../../utils/formatTime.js';

export default function MessagesPage() {
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const friends = useSocialStore((s) => s.friends);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const {
    conversations,
    activeConversationId,
    messages,
    hasMore,
    typingUsers,
    loadingMessages,
    fetchConversations,
    openConversation,
    loadOlderMessages,
    sendMessage,
  } = useChatStore();

  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const typingTimerRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    fetchConversations().catch(() => {});
    const targetUserId = searchParams.get('userId');
    if (targetUserId) {
      chatService
        .createConversation(targetUserId)
        .then((conv) => openConversation(conv._id))
        .catch(() => {});
    }
  }, [fetchConversations, openConversation, searchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeConv = conversations.find((c) => c._id === activeConversationId);
  const peer = activeConv?.participants?.find((p) => String(p._id) !== String(user?._id));
  const isPeerTyping = activeConversationId ? typingUsers[activeConversationId] : false;

  const handleTyping = (value) => {
    setDraft(value);
    const socket = getSocket();
    if (!activeConversationId || !socket) return;
    socket.emit('chat:typing_start', { conversationId: activeConversationId });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit('chat:typing_stop', { conversationId: activeConversationId });
    }, 1500);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !activeConversationId) return;
    setError('');
    try {
      await sendMessage({ conversationId: activeConversationId, content: draft.trim() });
      setDraft('');
      getSocket()?.emit('chat:typing_stop', { conversationId: activeConversationId });
    } catch (err) {
      setError(err.message);
    }
  };

  const startChatWithFriend = async (friendId) => {
    const conv = await chatService.createConversation(friendId);
    await fetchConversations();
    await openConversation(conv._id);
  };

  return (
    <div className="grid h-[calc(100vh-190px)] min-h-[500px] grid-cols-1 gap-4 pb-2 md:grid-cols-[290px_1fr]">
      {/* Conversations list */}
      <aside className="glass-card flex flex-col overflow-hidden rounded-2xl">
        <div className="border-b border-border p-4">
          <h1 className="font-display text-lg font-bold text-white">Messages</h1>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map((conv) => {
            const other = conv.participants?.find((p) => String(p._id) !== String(user?._id));
            const selected = conv._id === activeConversationId;
            return (
              <button
                key={conv._id}
                type="button"
                onClick={() => openConversation(conv._id)}
                className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${
                  selected ? 'bg-violet-500/20 ring-1 ring-violet-400/30' : 'hover:bg-white/[0.04]'
                }`}
              >
                <Avatar user={other} size="sm" showStatus />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-white">
                      {other?.displayName || 'Unknown'}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-fuchsia-500 px-1.5 text-[10px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-400">
                    {conv.lastMessage?.content || 'No messages yet'}
                  </p>
                </div>
              </button>
            );
          })}

          {friends.length > 0 && (
            <div className="pt-4">
              <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Start New Chat
              </p>
              {friends.map((friend) => (
                <button
                  key={friend._id}
                  type="button"
                  onClick={() => startChatWithFriend(friend._id)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-slate-300 hover:bg-white/[0.04]"
                >
                  <Avatar user={friend} size="xs" showStatus />
                  <span className="truncate">{friend.displayName}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Active thread */}
      <section className="glass-card flex flex-col overflow-hidden rounded-2xl">
        {!activeConversationId ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <MessageSquare className="h-10 w-10 text-violet-300/70" />
            <h2 className="mt-3 font-display text-lg font-semibold text-white">Your Conversations</h2>
            <p className="mt-1 max-w-xs text-xs text-slate-400">
              Select a conversation or start chatting with a friend to share tracks and playlists in real time.
            </p>
          </div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-border px-5 py-3.5">
              <Avatar user={peer} size="sm" showStatus />
              <div>
                <p className="text-sm font-semibold text-white">{peer?.displayName || 'Chat'}</p>
                <p className="text-[11px] text-slate-400">
                  {isPeerTyping ? (
                    <span className="text-violet-300">typing…</span>
                  ) : peer?.presence?.isOnline ? (
                    'Online'
                  ) : (
                    'Offline'
                  )}
                </p>
              </div>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {hasMore && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={loadOlderMessages}
                    disabled={loadingMessages}
                    className="rounded-full border border-border px-3 py-1 text-xs text-slate-300 hover:bg-white/5"
                  >
                    Load older messages
                  </button>
                </div>
              )}

              {messages.map((msg) => {
                const mine = String(msg.sender?._id || msg.sender) === String(user?._id);
                const readByPeer =
                  mine &&
                  (msg.readBy || []).some((r) => String(r.user) !== String(user?._id));

                return (
                  <div key={msg._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                        mine
                          ? 'bg-sonic-gradient text-white'
                          : 'border border-white/10 bg-elevated text-slate-100'
                      }`}
                    >
                      {msg.type === 'song' && msg.sharedSong && (
                        <button
                          type="button"
                          onClick={() => playTrack(msg.sharedSong)}
                          className="mb-2 flex w-full items-center gap-3 rounded-xl bg-black/25 p-2.5 text-left transition hover:bg-black/40"
                        >
                          <img
                            src={msg.sharedSong.coverImageUrl}
                            alt={msg.sharedSong.title}
                            className="h-10 w-10 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-white">
                              {msg.sharedSong.title}
                            </p>
                            <p className="truncate text-[11px] text-white/75">
                              {msg.sharedSong.artist?.name}
                            </p>
                          </div>
                          <Play className="h-4 w-4 shrink-0" />
                        </button>
                      )}

                      {msg.type === 'playlist' && msg.sharedPlaylist && (
                        <Link
                          to={`/playlists/${msg.sharedPlaylist._id}`}
                          className="mb-2 flex items-center gap-3 rounded-xl bg-black/25 p-2.5 transition hover:bg-black/40"
                        >
                          <ListMusic className="h-8 w-8 shrink-0 text-violet-200" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {msg.sharedPlaylist.name}
                            </p>
                            <p className="text-[11px] text-white/75">
                              {msg.sharedPlaylist.tracks?.length || 0} tracks
                            </p>
                          </div>
                        </Link>
                      )}

                      {msg.content && <p className="break-words">{msg.content}</p>}

                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          mine ? 'text-white/70' : 'text-slate-400'
                        }`}
                      >
                        <span>{formatClockTime(msg.createdAt)}</span>
                        {mine && (
                          <CheckCheck
                            className={`h-3 w-3 ${readByPeer ? 'text-cyan-300' : 'text-white/40'}`}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {error && <p className="px-4 py-1 text-xs text-rose-300">{error}</p>}

            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-border p-3">
              <input
                type="text"
                value={draft}
                onChange={(e) => handleTyping(e.target.value)}
                placeholder="Write a message…"
                className="flex-1 rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sonic-gradient text-white shadow-glow disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
