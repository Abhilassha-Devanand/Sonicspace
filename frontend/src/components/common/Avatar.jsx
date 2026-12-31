export default function Avatar({ user, size = 'md', showStatus = false, className = '' }) {
  const sizes = {
    xs: 'h-7 w-7 text-xs',
    sm: 'h-9 w-9 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
    xl: 'h-24 w-24 text-2xl',
  };

  const initials = (user?.displayName || user?.username || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const isOnline = Boolean(user?.presence?.isOnline);

  return (
    <div className={`relative shrink-0 ${className}`}>
      {user?.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt={user.displayName || user.username || 'User avatar'}
          className={`${sizes[size] || sizes.md} rounded-full object-cover ring-1 ring-violet-400/25`}
        />
      ) : (
        <div
          className={`${
            sizes[size] || sizes.md
          } flex items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 font-semibold text-white ring-1 ring-white/15`}
        >
          {initials}
        </div>
      )}
      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${
            isOnline ? 'bg-emerald-400' : 'bg-slate-500'
          }`}
        />
      )}
    </div>
  );
}
