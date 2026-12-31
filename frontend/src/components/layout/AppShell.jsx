import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import FriendActivityPanel from './FriendActivityPanel.jsx';
import PlayerBar from './PlayerBar.jsx';
import MobileNav from './MobileNav.jsx';
import { useUIStore } from '../../store/useUIStore.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';

export default function AppShell() {
  const checkHealth = useUIStore((state) => state.checkHealth);
  const initAudio = usePlayerStore((state) => state.initAudio);

  useEffect(() => {
    checkHealth();
    initAudio();
  }, [checkHealth, initAudio]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-void">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopBar />
          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-6xl">
              <Outlet />
            </div>
          </main>
        </div>
        <FriendActivityPanel />
      </div>
      <PlayerBar />
      <MobileNav />
    </div>
  );
}
