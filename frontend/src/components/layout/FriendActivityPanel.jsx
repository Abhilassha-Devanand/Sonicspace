import { useNavigate } from 'react-router-dom';
import { Users, Radio, Music2, ArrowUpRight } from 'lucide-react';
import { useUIStore } from '../../store/useUIStore.js';
import { useSocialStore } from '../../store/useSocialStore.js';
import Avatar from '../common/Avatar.jsx';

export default function FriendActivityPanel() {
  const friendPanelOpen = useUIStore((s) => s.friendPanelOpen);
  const friends = useSocialStore((s) => s.friends);
  const navigate = useNavigate();

  if (!friendPanelOpen) return null;

  return (
    <aside
      aria-label="Friend Activity"
      className="hidden w-72 shrink-0 flex-col border-l border-border bg-surface/65 p-4 backdrop-blur-xl xl:flex"
    >
      <div className="flex items-center justify-between pb-4">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-violet-300" />
          <h2 className="text-sm font-semibold text-white">Friend Activity</h2>
        </div>
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-400">
          {friends.filter((f) => f.presence?.isOnline).length} online
        </span>
      </div>

      {friends.length === 0 ? (
        <div className="glass-card flex flex-1 flex-col items-center justify-center rounded-2xl p-6 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300">
            <Radio className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold text-white">Connect with Friends</h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Search users to add friends, see what they are playing live, and jump into their
            listening rooms.
          </p>
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="mt-4 rounded-xl bg-violet-500/20 px-3.5 py-2 text-xs font-medium text-violet-200 transition hover:bg-violet-500/35"
          >
            Find Users
          </button>
        </div>
      ) : (
        <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
          {friends.map((friend) => {
            const song = friend.presence?.currentSong;
            const room = friend.presence?.currentRoom;

            return (
              <div
                key={friend._id}
                className="glass-card rounded-2xl p-3"
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/profile/${friend._id}`)}
                    className="shrink-0"
                  >
                    <Avatar user={friend} size="sm" showStatus />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/profile/${friend._id}`)}
                      className="block truncate text-left text-xs font-semibold text-white hover:text-violet-300"
                    >
                      {friend.displayName}
                    </button>
                    {room && !room.isPrivate && room.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/rooms/${room._id}`)}
                        className="mt-1 flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-violet-200"
                      >
                        <Radio className="h-3 w-3 shrink-0" />
                        <span className="truncate">In {room.name}</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0" />
                      </button>
                    ) : song ? (
                      <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-300">
                        <Music2 className="h-3 w-3 shrink-0 text-fuchsia-300" />
                        <span className="truncate">
                          {song.title} · {song.artist?.name || ''}
                        </span>
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {friend.presence?.isOnline ? 'Online' : 'Offline'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
