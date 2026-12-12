import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Icon, FCAILogo } from '../icons/Icon';
import { LanguageDropdown } from '../common/LanguageDropdown';
import { pickLocalized } from '../../i18n/localize';

export const Topbar: React.FC = () => {
  const {
    currentUser,
    profile,
    isAuthenticated,
    role,
    language,
    logout,
    logoutAll,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    toggleSidebar,
    isSidebarCollapsed,
    isMobileMenuOpen,
    theme,
    toggleTheme
  } = useAuth();


  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  // Close popovers on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayName = pickLocalized(profile?.fullNameEn || currentUser?.name, profile?.fullNameAr, language);

  return (
    <header className="topbar">
      {/* Desktop sidebar toggle - Big screens only */}
      <button
        type="button"
        className="hidden lg:inline-grid hover:border-cyan-400/50 transition-all text-decoration-none group cursor-pointer"
        onClick={toggleSidebar}
        aria-label="Toggle sidebar"
        title="Toggle sidebar"
      >
        <Icon name="sidebar" />
      </button>

      {/* Desktop Brand Pill on Big Screens — ONLY appears when sidebar is collapsed (closed) */}
    

      {/* Brand Identity in Topbar:
          - Small screens (< 1024px): Shows Logo + "FCAI BSU"
          - Big screens (>= 1024px): Logo NEVER appears in topbar; "FCAI BSU" disappears when sidebar is open and appears when sidebar is collapsed */}
      <a
        href="#/home"
        className={`topbar-brand-link ${isSidebarCollapsed ? 'sidebar-is-collapsed' : 'sidebar-is-open'} cursor-pointer group flex-shrink-0`}
        style={{ textDecoration: 'none' }}
        title="Go to FCAI BSU Home"
      >
        <div className="topbar-mobile-only-logo relative flex-shrink-0">
          <FCAILogo size={34} />
        </div>
        {!isMobileMenuOpen && (
          <div className="topbar-brand-text flex items-center gap-1.5 min-w-0">
            <span className="mobile-brand-name font-extrabold text-[14px] sm:text-[15px] tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              FCAI BSU
            </span>
          </div>
        )}
      </a>

      {/* Global Search */}
      <label className="search">
        <span><Icon name="search" size="sm" /></span>
        <input
          placeholder={
            role === 'admin'
              ? 'Search students, doctors, offerings, requests…'
              : 'Search courses, assignments, exams, files…'
          }
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          aria-label="Search platform"
        />
        <span className="kbd">Ctrl K</span>
      </label>

      {/* Topbar Right Actions */}
      <div className="topbar-right">
        {/* Quick Home Landing Link */}
        <a
          href="#/home"
          className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-white hover:text-white dark:hover:text-cyan-300 bg-slate-100 dark:bg-slate-900/60 hover:bg-slate-200 dark:hover:bg-slate-800/80 border border-slate-300 dark:border-slate-700/60 transition-all mr-1"
          title="Return to Home Landing Page"
        >
          <Icon name="home" size="sm" className="text-black dark:text-white" />
          <span className="text-black dark:text-white">Home</span>
        </a>

        {/* Language Switcher Dropdown (English / العربية) — hidden on small screens (lives in MobileDrawer) */}
        <div className="hidden md:block">
          <LanguageDropdown />
        </div>

        {/* Theme Mode Toggle (Light / Dark) — always visible */}
        <button
          type="button"
          className="icon-btn theme-toggle-btn"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size="md" />
        </button>

        {/* Notifications Popover — hidden on small screens (accessible inside MobileDrawer) */}
        <div className="hidden md:block" style={{ position: 'relative' }} ref={notifRef}>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setIsNotifOpen(prev => !prev)}
            aria-label="Notifications"
            title="Notifications"
          >
            <Icon name="bell" />
            {unreadNotificationsCount > 0 && (
              <span className="badge-dot">{unreadNotificationsCount}</span>
            )}
          </button>


          {isNotifOpen && (
            <div className="popover" style={{ width: '380px' }}>
              <div className="row-between" style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
                <div className="row gap-2">
                  <b style={{ fontSize: '14px' }}>Notifications</b>
                  <span className="badge b-info no-dot" style={{ fontSize: '11px', height: '20px' }}>
                    {unreadNotificationsCount} unread
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={markAllNotificationsRead}
                  style={{ fontSize: '12px' }}
                >
                  Mark all as read
                </button>
              </div>

              <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
                {notifications.slice(0, 5).map(n => (
                  <div
                    key={n.id}
                    className={`notif ${n.unread ? 'unread' : ''}`}
                    onClick={() => {
                      markNotificationRead(n.id);
                      window.location.hash = n.link;
                      setIsNotifOpen(false);
                    }}
                  >
                    <div className="li-ico" style={{ width: '32px', height: '32px' }}>
                      <Icon name={n.icon} size="sm" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>{n.title}</b>
                      <p>{n.message}</p>
                      <time>{n.date}</time>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ padding: '10px 14px', textAlign: 'center', borderTop: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                <a
                  className="card-link"
                  href={`#/${role}/notifications`}
                  onClick={() => setIsNotifOpen(false)}
                >
                  View all alerts in Center <Icon name="arrowRight" size="sm" />
                </a>
              </div>
            </div>
          )}
        </div>


        {/* User Avatar Menu or Sign In Button */}
        {isAuthenticated ? (
          <>
            <div style={{ position: 'relative' }} ref={userRef}>
              <button
                type="button"
                className="user-chip"
                onClick={() => setIsUserMenuOpen(prev => !prev)}
                aria-label="User account menu"
              >
                <div className="avatar">{currentUser?.short || 'U'}</div>
                <div className="hide-m">
                  <b>{displayName || 'Authenticated User'}</b>
                  <span>{currentUser?.roleLabel}</span>
                </div>
                <Icon name="chevronDown" size="sm" className="hide-m muted" />
              </button>

              {isUserMenuOpen && (
                <div className="popover menu user-menu-popover">
                  <div style={{ padding: '10px 12px 12px', borderBottom: '1px solid var(--border)', marginBottom: '6px' }}>
                    <b style={{ fontSize: '13.5px', display: 'block' }}>{displayName}</b>
                    <span className="text-xs muted" style={{ display: 'block' }}>{currentUser?.meta}</span>
                    <span className="badge b-info no-dot mt-1" style={{ fontSize: '11px', height: '20px' }}>
                      {currentUser?.roleLabel}
                    </span>
                  </div>

                  <a href="#/account-security" onClick={() => setIsUserMenuOpen(false)}>
                    <Icon name="shield" size="sm" /> Account Security &amp; Password
                  </a>
                  <a href={`#/${role}/profile`} onClick={() => setIsUserMenuOpen(false)}>
                    <Icon name="user" size="sm" /> My Profile
                  </a>
                  <a href={`#/${role}/notifications`} onClick={() => setIsUserMenuOpen(false)}>
                    <Icon name="bell" size="sm" /> Notifications ({unreadNotificationsCount})
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                      setIsUserMenuOpen(false);
                    }}
                  >
                    <Icon name={theme === 'dark' ? 'sun' : 'moon'} size="sm" />
                    <span>Theme: {theme === 'dark' ? 'Dark Mode (Active)' : 'Light Mode (Active)'}</span>
                  </button>

                  <div className="divider" style={{ margin: '6px 0' }} />

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logoutAll();
                    }}
                  >
                    <Icon name="shield" size="sm" /> Sign out all devices
                  </button>

                  <button
                    type="button"
                    className="danger user-menu-signout"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                    }}
                  >
                    <Icon name="logout" size="sm" /> Sign out
                  </button>
                </div>
              )}
            </div>

            {/* Direct Navbar Sign Out Button - Large screens only */}
            <button
              type="button"
              className="topbar-signout-btn hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ml-1.5"
              onClick={logout}
              aria-label="Sign Out of Account"
              title="Sign Out of Platform"
            >
              <Icon name="logout" size="sm" />
              <span>Sign Out</span>
            </button>
          </>
        ) : (
          <>
            <div className="md:hidden">
              <a
                href="#/login"
                className="icon-btn"
                aria-label="Sign In"
                title="Sign In"
              >
                <Icon name="user" size="md" />
              </a>
            </div>
            <div className="hidden md:flex">
              <a
                href="#/login"
                className="cta-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all shadow-md cursor-pointer whitespace-nowrap"
              >
                <Icon name="user" size="sm" />
                <span>Sign In</span>
              </a>
            </div>
          </>
        )}

        {/* Mobile & Tablet hamburger menu toggle — Positioned on the FAR RIGHT */}
       
      </div>
    </header>
  );
};
