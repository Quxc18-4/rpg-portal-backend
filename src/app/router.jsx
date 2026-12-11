import { createBrowserRouter, Link, Navigate, RouterProvider, useRouteError } from 'react-router-dom';
import AppShell from '../layouts/AppShell';
import ProtectedRoute from '../layouts/ProtectedRoute';
import HomePage from '../pages/home/HomePage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import AuctionMarketPage from '../pages/market/AuctionMarketPage';
import LicenseMarketPage from '../pages/market/LicenseMarketPage';
import NpcLookupPage from '../pages/market/NpcLookupPage';
import TradeHistoryPage from '../pages/market/TradeHistoryPage';
import GuildDirectoryPage from '../pages/guild/GuildDirectoryPage';
import GuildDetailPage from '../pages/guild/GuildDetailPage';
import PlayerHubPage from '../pages/player/PlayerHubPage';
import PublicProfilePage from '../pages/player/PublicProfilePage';
import OperatorOverviewPage from '../pages/operator/OperatorOverviewPage';
import OperatorShopOrdersPage from '../pages/operator/OperatorShopOrdersPage';
import EconomyAuditPage from '../pages/operator/EconomyAuditPage';
import PlayerInspectPage from '../pages/operator/PlayerInspectPage';
import WebshopPage from '../pages/shop/WebshopPage';
import WorldAtlasPage from '../pages/world/WorldAtlasPage';

function RouteErrorFallback() {
  const err = useRouteError();
  const status = err?.status || 404;

  return (
    <div className="mx-auto my-12 max-w-xl border-2 border-border-strong bg-surface p-6 font-mono text-xs">
      <div className="font-bold uppercase text-accent-crimson">
        [ERROR {status} // {status === 404 ? 'ROUTE_NOT_FOUND' : 'NAVIGATION_FAULT'}]
      </div>
      <p className="mt-2 font-sans text-sm text-ink-primary">
        {status === 404
          ? 'Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển.'
          : err?.statusText || err?.message || 'Đã xảy ra lỗi điều hướng.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to="/"
          className="border border-border-strong bg-canvas px-3 py-1.5 font-semibold text-ink-primary hover:bg-subheader"
        >
          &lt; TRANG CHỦ
        </Link>
        <Link
          to="/dashboard"
          className="border border-border-strong bg-accent-emerald px-3 py-1.5 font-semibold text-white hover:opacity-95"
        >
          HỒ SƠ NHÂN VẬT &gt;
        </Link>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteErrorFallback />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'market', element: <AuctionMarketPage /> },
      { path: 'market/licenses', element: <LicenseMarketPage /> },
      { path: 'market/npc-lookup', element: <NpcLookupPage /> },
      { path: 'guilds', element: <GuildDirectoryPage /> },
      {
        path: 'guilds/me',
        element: (
          <ProtectedRoute minRole="USER">
            <GuildDetailPage isMe />
          </ProtectedRoute>
        ),
      },
      { path: 'guilds/:id', element: <GuildDetailPage /> },
      {
        path: 'trades',
        element: (
          <ProtectedRoute minRole="USER">
            <TradeHistoryPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute minRole="USER">
            <PlayerHubPage />
          </ProtectedRoute>
        ),
      },
      { path: 'profile', element: <Navigate to="/dashboard" replace /> },
      { path: 'profile/me', element: <Navigate to="/dashboard" replace /> },
      {
        path: 'players/:username',
        element: <PublicProfilePage />,
      },
      {
        path: 'operator',
        element: (
          <ProtectedRoute minRole="MODERATOR">
            <OperatorOverviewPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'operator/economy',
        element: (
          <ProtectedRoute minRole="MODERATOR">
            <EconomyAuditPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'operator/inspect',
        element: (
          <ProtectedRoute minRole="MODERATOR">
            <PlayerInspectPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'operator/players/:username',
        element: (
          <ProtectedRoute minRole="MODERATOR">
            <PlayerInspectPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'operator/shop-orders',
        element: (
          <ProtectedRoute minRole="ADMIN">
            <OperatorShopOrdersPage />
          </ProtectedRoute>
        ),
      },
      { path: 'shop', element: <WebshopPage /> },
      {
        path: 'world',
        element: (
          <ProtectedRoute minRole="USER">
            <WorldAtlasPage />
          </ProtectedRoute>
        ),
      },
      { path: '*', element: <RouteErrorFallback /> },
    ],
  },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}