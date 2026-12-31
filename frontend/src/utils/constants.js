export const APP_NAME = import.meta.env.VITE_APP_NAME || 'SonicSpace';
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const NAV_ITEMS = [
  { label: 'Home', path: '/', icon: 'Home', phase: 2 },
  { label: 'Discover', path: '/discover', icon: 'Compass', phase: 4 },
  { label: 'Community Discover', path: '/community', icon: 'Sparkles', phase: 12 },
  { label: 'Search', path: '/search', icon: 'Search', phase: 4 },
  { label: 'Your Library', path: '/library', icon: 'Library', phase: 4 },
  { label: 'Playlists', path: '/playlists', icon: 'ListMusic', phase: 4 },
  { label: 'Community Studio', path: '/studio', icon: 'UploadCloud', phase: 12 },
  { label: 'Messages', path: '/messages', icon: 'MessageSquare', phase: 6 },
  { label: 'Listening Rooms', path: '/rooms', icon: 'Radio', phase: 7, highlight: true },
  { label: 'Profile', path: '/profile', icon: 'User', phase: 3 },
  { label: 'Settings', path: '/settings', icon: 'Settings', phase: 3 },
];

export const PHASE_ROADMAP = [
  { phase: 2, title: 'Foundation & Atlas Connectivity', status: 'active' },
  { phase: 3, title: 'Authentication & User Profiles', status: 'upcoming' },
  { phase: 4, title: 'Music Streaming & Playlists', status: 'upcoming' },
  { phase: 5, title: 'Social Graph & Friend Activity', status: 'upcoming' },
  { phase: 6, title: 'Real-Time 1:1 Chat', status: 'upcoming' },
  { phase: 7, title: 'Synchronized Listening Rooms', status: 'upcoming' },
  { phase: 8, title: 'Personal Listening Analytics', status: 'upcoming' },
];
