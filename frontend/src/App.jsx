import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/useAuthStore.js';
import { SocketProvider } from './context/SocketContext.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import StaffRoute from './components/common/StaffRoute.jsx';
import AppShell from './components/layout/AppShell.jsx';
import AdminLayout from './components/layout/AdminLayout.jsx';

import LoginPage from './pages/Auth/LoginPage.jsx';
import RegisterPage from './pages/Auth/RegisterPage.jsx';
import AdminLoginPage from './pages/Auth/AdminLoginPage.jsx';
import AcceptInvitePage from './pages/Auth/AcceptInvitePage.jsx';
import ForgotPasswordPage from './pages/Auth/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/Auth/ResetPasswordPage.jsx';
import UnauthorizedPage from './pages/Auth/UnauthorizedPage.jsx';

import HomePage from './pages/Home/HomePage.jsx';
import DiscoverPage from './pages/Discover/DiscoverPage.jsx';
import SearchPage from './pages/Search/SearchPage.jsx';
import LibraryPage from './pages/Library/LibraryPage.jsx';
import PlaylistsPage from './pages/Playlists/PlaylistsPage.jsx';
import PlaylistDetailPage from './pages/Playlists/PlaylistDetailPage.jsx';
import AlbumDetailPage from './pages/Albums/AlbumDetailPage.jsx';
import ArtistDetailPage from './pages/Artists/ArtistDetailPage.jsx';
import MessagesPage from './pages/Messages/MessagesPage.jsx';
import ListeningRoomsLobby from './pages/ListeningRooms/ListeningRoomsLobby.jsx';
import ActiveRoomPage from './pages/ListeningRooms/ActiveRoomPage.jsx';
import ProfilePage from './pages/Profile/ProfilePage.jsx';
import SettingsPage from './pages/Settings/SettingsPage.jsx';

import CommunityStudioPage from './pages/CommunityStudio/CommunityStudioPage.jsx';
import SubmitMusicPage from './pages/CommunityStudio/SubmitMusicPage.jsx';
import MySubmissionsPage from './pages/CommunityStudio/MySubmissionsPage.jsx';
import SubmissionDetailsPage from './pages/CommunityStudio/SubmissionDetailsPage.jsx';
import CommunityDiscoverPage from './pages/Community/CommunityDiscoverPage.jsx';
import CommunityArtistPage from './pages/Community/CommunityArtistPage.jsx';
import CommunityAlbumPage from './pages/Community/CommunityAlbumPage.jsx';

import AdminOverviewPage from './pages/Admin/AdminOverviewPage.jsx';
import AdminDashboardPage from './pages/Admin/AdminDashboardPage.jsx';
import AdminSubmissionReviewPage from './pages/Admin/AdminSubmissionReviewPage.jsx';
import AdminUsersPage from './pages/Admin/AdminUsersPage.jsx';
import AdminAdministratorsPage from './pages/Admin/AdminAdministratorsPage.jsx';
import {
  AdminAlbumsPage,
  AdminAnalyticsPage,
  AdminArtistsPage,
  AdminAuditLogsPage,
  AdminMusicPage,
  AdminSettingsPage,
} from './pages/Admin/AdminCatalogPages.jsx';

export default function App() {
  const bootstrapSession = useAuthStore((s) => s.bootstrapSession);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/register" element={<Navigate to="/admin/login" replace />} />
      <Route path="/accept-invite/:token" element={<AcceptInvitePage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Dedicated Administration & Moderation Portal */}
      <Route
        path="/admin"
        element={
          <StaffRoute>
            <AdminLayout />
          </StaffRoute>
        }
      >
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminOverviewPage />} />
        <Route
          path="submissions"
          element={
            <StaffRoute permission="submission.read">
              <AdminDashboardPage />
            </StaffRoute>
          }
        />
        <Route
          path="moderation"
          element={
            <StaffRoute permission="submission.review">
              <AdminDashboardPage />
            </StaffRoute>
          }
        />
        <Route
          path="submissions/:id"
          element={
            <StaffRoute permission="submission.read">
              <AdminSubmissionReviewPage />
            </StaffRoute>
          }
        />
        <Route
          path="reports"
          element={
            <StaffRoute permission="reports.read">
              <AdminDashboardPage />
            </StaffRoute>
          }
        />
        <Route
          path="music"
          element={
            <StaffRoute permission="music.update">
              <AdminMusicPage />
            </StaffRoute>
          }
        />
        <Route
          path="albums"
          element={
            <StaffRoute permission="music.update">
              <AdminAlbumsPage />
            </StaffRoute>
          }
        />
        <Route
          path="artists"
          element={
            <StaffRoute permission="music.update">
              <AdminArtistsPage />
            </StaffRoute>
          }
        />
        <Route
          path="users"
          element={
            <StaffRoute permission="users.read">
              <AdminUsersPage />
            </StaffRoute>
          }
        />
        <Route
          path="administrators"
          element={
            <StaffRoute permission="admins.manage">
              <AdminAdministratorsPage />
            </StaffRoute>
          }
        />
        <Route
          path="analytics"
          element={
            <StaffRoute permission="analytics.read">
              <AdminAnalyticsPage />
            </StaffRoute>
          }
        />
        <Route
          path="audit-logs"
          element={
            <StaffRoute permission="audit.read">
              <AdminAuditLogsPage />
            </StaffRoute>
          }
        />
        <Route
          path="settings"
          element={
            <StaffRoute permission="settings.manage">
              <AdminSettingsPage />
            </StaffRoute>
          }
        />
      </Route>

      {/* Main SonicSpace Application */}
      <Route
        element={
          <ProtectedRoute>
            <SocketProvider>
              <AppShell />
            </SocketProvider>
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<HomePage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/discover" element={<DiscoverPage />} />
        <Route path="/community" element={<CommunityDiscoverPage />} />
        <Route path="/community/artists/:id" element={<CommunityArtistPage />} />
        <Route path="/community/albums/:id" element={<CommunityAlbumPage />} />
        <Route path="/studio" element={<CommunityStudioPage />} />
        <Route path="/studio/submit" element={<SubmitMusicPage />} />
        <Route path="/studio/submissions" element={<MySubmissionsPage />} />
        <Route path="/studio/submissions/:id" element={<SubmissionDetailsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/playlists" element={<PlaylistsPage />} />
        <Route path="/playlists/:playlistId" element={<PlaylistDetailPage />} />
        <Route path="/albums/:albumId" element={<AlbumDetailPage />} />
        <Route path="/artists/:artistId" element={<ArtistDetailPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/rooms" element={<ListeningRoomsLobby />} />
        <Route path="/rooms/:roomId" element={<ActiveRoomPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/:userId" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
