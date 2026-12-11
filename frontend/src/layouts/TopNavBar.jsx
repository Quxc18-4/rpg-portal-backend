import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { PRIMARY_NAV_ITEMS } from '../config/navigation';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';

const PERSONAL_PATHS = ['/profile', '/operator'];

export default function TopNavBar() {
  const { user, isAuthenticated, checkRole, logout } = useAuth();
  const { lang, toggleLanguage } = useLanguage();
  const location = useLocation();

  const [isDockedLeft, setIsDockedLeft] = useState(false);
  const [leftDockHovered, setLeftDockHovered] = useState(false);
  const [openedOnPath, setOpenedOnPath] = useState(null);

  const navRailRef = useRef(null);
  const tabRefs = useRef({});
  const activeBarRef = useRef(null);
  const hoverGhostRef = useRef(null);

  const visibleItems = PRIMARY_NAV_ITEMS.filter((item) => checkRole(item.minRole));
  const coreWorldItems = visibleItems.filter((item) => !PERSONAL_PATHS.includes(item.path));
  const utilityItems = visibleItems.filter((item) => PERSONAL_PATHS.includes(item.path));

  const activeCoreIndex = coreWorldItems.findIndex(
    (item) =>
      location.pathname === item.path ||
      (item.path !== '/' && location.pathname.startsWith(item.path))
  );

  const mobileMenuOpen = openedOnPath === location.pathname;

  // Theo dõi cuộn trang: qua khỏi header thì tự thu về mép trái giống slide PPT
  useEffect(() => {
    const handleScroll = () => {
      const passedHeader = window.scrollY > 72;
      setIsDockedLeft(passedHeader);
      if (!passedHeader) {
        setLeftDockHovered(false);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Đồng bộ thanh trượt ngang khi ở đầu trang & khi đổi ngôn ngữ VI/EN
  useLayoutEffect(() => {
    if (isDockedLeft) return undefined;

    const syncActiveBar = () => {
      const activeItem = activeCoreIndex >= 0 ? coreWorldItems[activeCoreIndex] : null;
      const barEl = activeBarRef.current;
      const targetEl = activeItem ? tabRefs.current[activeItem.key] : null;

      if (!barEl) return;

      if (targetEl) {
        barEl.style.opacity = '1';
        barEl.style.transform = `translateX(${targetEl.offsetLeft}px)`;
        barEl.style.width = `${targetEl.offsetWidth}px`;
      } else {
        barEl.style.opacity = '0';
      }
    };

    syncActiveBar();
    window.addEventListener('resize', syncActiveBar);
    return () => window.removeEventListener('resize', syncActiveBar);
  }, [location.pathname, lang, isDockedLeft, activeCoreIndex, coreWorldItems]);

  const handleTabMouseEnter = (key) => {
    const ghostEl = hoverGhostRef.current;
    const targetEl = tabRefs.current[key];
    if (!ghostEl || !targetEl) return;
    ghostEl.style.opacity = '1';
    ghostEl.style.transform = `translateX(${targetEl.offsetLeft}px)`;
    ghostEl.style.width = `${targetEl.offsetWidth}px`;
  };

  const handleNavMouseLeave = () => {
    if (hoverGhostRef.current) {
      hoverGhostRef.current.style.opacity = '0';
    }
  };

  const toggleMobileMenu = () => {
    setOpenedOnPath((prev) => (prev === location.pathname ? null : location.pathname));
  };

  const handleSubMenuNavigate = () => {
    setLeftDockHovered(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* ==================== 1. HEADER NGANG KHI Ở ĐẦU TRANG ==================== */}
      <header
        className={`sticky top-0 z-40 w-full border-b border-border-strong bg-surface/95 backdrop-blur-md transition-all duration-300 ${
          isDockedLeft
            ? 'pointer-events-none -translate-y-full opacity-0'
            : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Vạch Laser quét trên đỉnh mỗi lần chuyển trang */}
        <div className="pointer-events-none relative h-[2px] w-full overflow-hidden bg-canvas">
          <div key={location.pathname} className="animate-route-laser h-full bg-amber-500" />
        </div>

        <div className="mx-auto flex min-h-[58px] max-w-[1360px] items-center justify-between gap-2 px-3 sm:px-4">
          {/* ZONE 1: BRAND & TELEMETRY */}
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              to="/"
              onClick={() => setOpenedOnPath(null)}
              className="group flex shrink-0 items-center gap-2 whitespace-nowrap font-mono text-xs font-bold tracking-wider text-ink-primary sm:text-sm"
            >
              <span className="inline-block h-2.5 w-2.5 border border-amber-400 bg-amber-500 transition-transform duration-300 group-hover:rotate-45" />
              <span>
                RPGCORE <span className="text-amber-500">//</span> PORTAL
              </span>
            </Link>

            <div className="hidden items-center gap-1.5 whitespace-nowrap border border-border-subtle bg-canvas px-2 py-0.5 font-mono text-[10px] text-ink-secondary 2xl:flex">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping bg-accent-emerald opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 bg-accent-emerald" />
              </span>
              <span>1.21.11</span>
            </div>
          </div>

          {/* ZONE 2: CORE WORLD NAVIGATION RAIL (1 HÀNG NGANG CẢ VI & EN) */}
          <nav
            ref={navRailRef}
            onMouseLeave={handleNavMouseLeave}
            className="relative hidden items-center border border-border-strong bg-canvas p-1 lg:flex"
          >
            <div
              ref={hoverGhostRef}
              style={{ opacity: 0 }}
              className="pointer-events-none absolute top-1 bottom-1 left-0 bg-subheader transition-all duration-200 ease-out"
            />
            <div
              ref={activeBarRef}
              style={{ opacity: 0 }}
              className="pointer-events-none absolute top-1 bottom-1 left-0 border-b-2 border-amber-500 bg-amber-500/15 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />

            {coreWorldItems.map((item, idx) => (
              <NavLink
                key={item.key}
                to={item.path}
                ref={(el) => {
                  tabRefs.current[item.key] = el;
                }}
                onMouseEnter={() => handleTabMouseEnter(item.key)}
                className={({ isActive }) =>
                  [
                    'relative z-10 flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-wide transition-colors duration-200 xl:px-3 xl:text-xs',
                    isActive ? 'text-amber-400' : 'text-ink-secondary hover:text-ink-primary',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`text-[10px] tabular-nums transition-colors ${
                        isActive ? 'text-amber-500' : 'text-border-strong'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span>{item.label[lang]}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* ZONE 3: PLAYER COMMAND DOCK */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {utilityItems.length > 0 && (
              <div className="hidden items-center gap-1.5 md:flex">
                {utilityItems.map((uItem) => {
                  const isOp = uItem.path === '/operator';
                  return (
                    <NavLink
                      key={uItem.key}
                      to={uItem.path}
                      className={({ isActive }) =>
                        [
                          'whitespace-nowrap border px-2 py-1 font-mono text-[11px] font-bold uppercase transition-colors',
                          isActive
                            ? isOp
                              ? 'border-accent-emerald bg-accent-emerald text-[#141210]'
                              : 'border-amber-500 bg-amber-500 text-[#141210]'
                            : isOp
                            ? 'border-accent-emerald/50 bg-canvas text-accent-emerald hover:border-accent-emerald'
                            : 'border-border-strong bg-canvas text-ink-primary hover:border-amber-500 hover:text-amber-400',
                        ].join(' ')
                      }
                    >
                      [{isOp ? 'ADMIN' : lang === 'vi' ? 'HỒ SƠ' : 'PROFILE'}]
                    </NavLink>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={toggleLanguage}
              className="whitespace-nowrap border border-border-strong bg-canvas px-2 py-1 font-mono text-[11px] font-semibold text-ink-primary transition-colors hover:border-amber-500 hover:text-amber-400 sm:px-2.5 sm:text-xs"
            >
              [{lang === 'vi' ? 'VI|en' : 'vi|EN'}]
            </button>

            {isAuthenticated ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/profile"
                  className="max-w-[115px] truncate border border-border-subtle bg-canvas px-2 py-1 font-mono text-[11px] text-ink-primary transition-colors hover:border-amber-500 sm:max-w-none sm:px-2.5 sm:text-xs"
                >
                  <span>{user.username}</span>
                  {user.isVip && (
                    <span className="ml-1.5 hidden font-semibold text-accent-amber sm:inline">
                      [VIP]
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="whitespace-nowrap border border-border-strong bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-accent-crimson transition-colors hover:border-accent-crimson hover:bg-accent-crimson hover:text-white sm:px-2.5 sm:text-xs"
                >
                  {lang === 'vi' ? 'THOÁT' : 'EXIT'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/register"
                  className="hidden whitespace-nowrap border border-border-strong bg-canvas px-2.5 py-1 font-mono text-[11px] font-bold text-ink-primary transition-colors hover:border-amber-500 hover:text-amber-400 sm:inline-block sm:text-xs"
                >
                  {lang === 'vi' ? 'ĐĂNG KÝ' : 'REGISTER'}
                </Link>
                <Link
                  to="/login"
                  className="whitespace-nowrap border border-amber-500 bg-amber-500 px-2.5 py-1 font-mono text-[11px] font-bold text-[#141210] transition-colors hover:bg-amber-400 sm:px-3 sm:text-xs"
                >
                  {lang === 'vi' ? 'ĐĂNG NHẬP' : 'LOGIN'}
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={toggleMobileMenu}
              aria-label="Toggle Navigation"
              className="border border-border-strong bg-canvas px-2 py-1 font-mono text-[11px] font-bold text-amber-400 transition-colors hover:border-amber-500 lg:hidden"
            >
              {mobileMenuOpen ? '[X]' : '[MENU]'}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav className="animate-fade-slide-up border-t border-border-strong bg-canvas px-3 py-3 lg:hidden">
            <div className="grid gap-1.5 sm:grid-cols-2">
              {visibleItems.map((item, idx) => (
                <NavLink
                  key={item.key}
                  to={item.path}
                  onClick={() => setOpenedOnPath(null)}
                  className={({ isActive }) =>
                    [
                      'flex items-center justify-between border px-3 py-2 font-mono text-xs font-bold uppercase tracking-wide transition-all',
                      isActive
                        ? 'translate-x-1 border-amber-500 bg-subheader text-amber-400'
                        : 'border-border-subtle bg-surface text-ink-secondary hover:text-ink-primary',
                    ].join(' ')
                  }
                >
                  <span>
                    <span className="mr-2 text-[10px] text-amber-500">0{idx + 1}</span>
                    {item.label[lang]}
                  </span>
                  <span>▸</span>
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* ==================== 2. LEFT-EDGE PPT SLIDE DOCK (KHI CUỘN QUA HEADER) ==================== */}
      <aside
        onMouseEnter={() => setLeftDockHovered(true)}
        onMouseLeave={() => setLeftDockHovered(false)}
        className={`fixed top-1/2 left-0 z-50 flex h-[64vh] min-h-[440px] max-h-[660px] -translate-y-1/2 items-stretch transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDockedLeft
            ? leftDockHovered
              ? 'translate-x-0 opacity-100'
              : '-translate-x-[calc(100%-28px)] opacity-85 hover:opacity-100'
            : 'pointer-events-none -translate-x-full opacity-0'
        }`}
      >
        <div className="flex w-60 flex-col justify-between border-y-2 border-r-2 border-amber-500/80 bg-stage-dark/95 p-3.5 font-mono text-xs backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-border-strong pb-2.5">
            <Link
              to="/"
              onClick={handleSubMenuNavigate}
              className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-ink-primary"
            >
              <span className="inline-block h-2 w-2 bg-amber-500" />
              <span>
                RPGCORE <span className="text-amber-500">//</span> NAV
              </span>
            </Link>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="border border-border-strong bg-surface px-1.5 py-0.5 text-[10px] font-bold text-amber-400 transition-colors hover:border-amber-500"
              title={lang === 'vi' ? 'Lên đầu trang' : 'Back to top'}
            >
              [TOP]
            </button>
          </div>

          <nav className="my-2.5 flex flex-1 flex-col justify-evenly gap-1">
            {coreWorldItems.map((item, idx) => (
              <NavLink
                key={item.key}
                to={item.path}
                onClick={handleSubMenuNavigate}
                className={({ isActive }) =>
                  [
                    'flex items-center justify-between border px-3 py-2 text-[11px] font-bold uppercase tracking-wide transition-all duration-150',
                    isActive
                      ? 'translate-x-1 border-amber-500 bg-amber-500/15 text-amber-400'
                      : 'border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary',
                  ].join(' ')
                }
              >
                <span>
                  <span className="mr-1.5 text-[10px] text-amber-500 tabular-nums">
                    0{idx + 1}
                  </span>
                  {item.label[lang]}
                </span>
                <span>▸</span>
              </NavLink>
            ))}
          </nav>

          <div>
            {utilityItems.length > 0 && (
              <div
                className={`grid ${
                  utilityItems.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                } gap-1.5 border-t border-border-subtle pt-2.5`}
              >
                {utilityItems.map((uItem) => {
                  const isOp = uItem.path === '/operator';
                  return (
                    <NavLink
                      key={uItem.key}
                      to={uItem.path}
                      onClick={handleSubMenuNavigate}
                      className={({ isActive }) =>
                        [
                          'border px-2 py-1 text-center text-[10px] font-bold uppercase transition-colors',
                          isActive
                            ? isOp
                              ? 'border-accent-emerald bg-accent-emerald text-[#141210]'
                              : 'border-amber-500 bg-amber-500 text-[#141210]'
                            : isOp
                            ? 'border-accent-emerald/50 bg-canvas text-accent-emerald hover:border-accent-emerald'
                            : 'border-border-strong bg-canvas text-ink-primary hover:border-amber-500',
                        ].join(' ')
                      }
                    >
                      [{isOp ? 'ADMIN' : lang === 'vi' ? 'HỒ SƠ' : 'PROFILE'}]
                    </NavLink>
                  );
                })}
              </div>
            )}

            <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-border-subtle pt-2.5">
              <button
                type="button"
                onClick={toggleLanguage}
                className="border border-border-strong bg-canvas px-2 py-1 text-[10px] font-bold text-ink-primary transition-colors hover:border-amber-500 hover:text-amber-400"
              >
                [{lang === 'vi' ? 'VI|en' : 'vi|EN'}]
              </button>

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={logout}
                  className="border border-border-strong bg-surface px-2 py-1 text-[10px] font-bold text-accent-crimson transition-colors hover:border-accent-crimson hover:bg-accent-crimson hover:text-white"
                >
                  {lang === 'vi' ? `THOÁT (${user.username})` : `EXIT (${user.username})`}
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={handleSubMenuNavigate}
                  className="border border-amber-500 bg-amber-500 px-2.5 py-1 text-[10px] font-bold text-[#141210] transition-colors hover:bg-amber-400"
                >
                  {lang === 'vi' ? 'ĐĂNG NHẬP' : 'LOGIN'}
                </Link>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLeftDockHovered((prev) => !prev)}
          aria-label="Toggle Slide Navigation"
          className="flex w-[28px] flex-col items-center justify-between border-y-2 border-r-2 border-amber-500/80 bg-surface/95 py-3.5 font-mono text-[10px] font-bold text-amber-400 backdrop-blur-md transition-colors hover:bg-subheader"
        >
          <span>{leftDockHovered ? '«' : '»'}</span>
          <span className="[writing-mode:vertical-rl] tracking-widest uppercase">
            MENU
          </span>
          <span className="text-ink-secondary tabular-nums">
            {activeCoreIndex >= 0 ? `0${activeCoreIndex + 1}` : '••'}
          </span>
        </button>
      </aside>
    </>
  );
}