import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PRIMARY_NAV_ITEMS } from '../config/navigation';
import TopNavBar from './TopNavBar';

export default function AppShell() {
  const location = useLocation();

  const currentTabIndex = PRIMARY_NAV_ITEMS.findIndex(
    (item) =>
      location.pathname === item.path ||
      (item.path !== '/' && location.pathname.startsWith(item.path))
  );

  const [tabHistory, setTabHistory] = useState({
    prev: currentTabIndex,
    curr: currentTabIndex,
  });

  if (tabHistory.curr !== currentTabIndex) {
    setTabHistory({
      prev: tabHistory.curr,
      curr: currentTabIndex,
    });
  }

  const isBackward =
    currentTabIndex !== -1 &&
    tabHistory.prev !== -1 &&
    currentTabIndex < tabHistory.prev;

  const pageTransitionClass =
    currentTabIndex === -1
      ? 'animate-fade-slide-up'
      : isBackward
      ? 'animate-page-prev'
      : 'animate-page-next';

  return (
    <div className="min-h-screen overflow-x-clip bg-canvas text-ink-primary">
      <TopNavBar />
      <main
        key={location.pathname}
        className={`${pageTransitionClass} mx-auto max-w-[1360px] px-3 pt-5 pb-8 sm:px-4 sm:pt-6 sm:pb-10`}
      >
        <Outlet />
      </main>
    </div>
  );
}