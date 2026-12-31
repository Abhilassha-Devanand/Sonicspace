import { NavLink } from 'react-router-dom';
import { Home, Compass, Search, Radio, MessageSquare } from 'lucide-react';

const MOBILE_TABS = [
  { label: 'Home', path: '/', icon: Home },
  { label: 'Discover', path: '/discover', icon: Compass },
  { label: 'Rooms', path: '/rooms', icon: Radio },
  { label: 'Chat', path: '/messages', icon: MessageSquare },
  { label: 'Search', path: '/search', icon: Search },
];

export default function MobileNav() {
  return (
    <nav
      aria-label="Mobile quick navigation"
      className="flex items-center justify-around border-t border-border bg-surface/95 px-2 py-2 backdrop-blur-xl lg:hidden"
    >
      {MOBILE_TABS.map(({ label, path, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          end={path === '/'}
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-medium transition ${
              isActive ? 'text-violet-300' : 'text-slate-400 hover:text-slate-200'
            }`
          }
        >
          <Icon className="h-[18px] w-[18px]" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
