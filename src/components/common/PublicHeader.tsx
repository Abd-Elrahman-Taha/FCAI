import React from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { Icon, FCAILogo } from '../icons/Icon';
import { LanguageDropdown } from './LanguageDropdown';

export type PublicNavId = 'home' | 'departments' | 'features' | 'assistant' | 'metrics' | 'faq' | 'screens';

interface PublicHeaderProps {
  activeNav?: PublicNavId;
}

export const PublicHeader: React.FC<PublicHeaderProps> = ({ activeNav = 'home' }) => {
  const { role, isAuthenticated, logout, theme, toggleTheme } = useAuth();

  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (activeNav === 'home') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
      document.body.scrollTo({ top: 0, behavior: 'smooth' });
      const mainEl = document.querySelector('.main');
      if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const [currentHash, setCurrentHash] = React.useState(() => window.location.hash);

  React.useEffect(() => {
    const onHashChange = () => setCurrentHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const detectedNav: PublicNavId = React.useMemo(() => {
    const clean = (currentHash || '').replace(/^#\/?/, '').toLowerCase().trim();
    if (clean === 'departments') return 'departments';
    if (clean === 'features') return 'features';
    if (clean === 'assistant') return 'assistant';
    if (clean === 'metrics') return 'metrics';
    if (clean === 'faq') return 'faq';
    if (clean === 'screens') return 'screens';
    if (clean === 'home' || clean === '') return 'home';
    return activeNav || 'home';
  }, [currentHash, activeNav]);

  const navLinks: { id: PublicNavId; label: string; href: string; isExternal?: boolean }[] = [
    
    { id: 'departments', label: 'Departments', href: '#/departments' },
    { id: 'features', label: 'Smart Features', href: '#/features' },
    { id: 'assistant', label: 'AI Assistant', href: '#/assistant' },
    { id: 'metrics', label: 'Platform Numbers', href: '#/metrics' },
    { id: 'faq', label: 'FAQ', href: '#/faq' },
    
  ];

  return (
    <header className="fcai-glass-header sticky top-0 z-50 w-full backdrop-blur-2xl bg-white/45 dark:bg-[#04142c]/40 border-b border-white/65 dark:border-sky-200/20 px-4 sm:px-6 lg:px-14 py-3.5 sm:py-4 transition-all shadow-sm dark:shadow-xl dark:shadow-sky-950/30">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand Identity with Logo */}
        <a
          href="#/home"
          onClick={handleLogoClick}
          className="flex items-center gap-2.5 sm:gap-3 group cursor-pointer text-decoration-none select-none min-w-0"
          title={detectedNav === 'home' ? 'Scroll to Top' : 'Return to Home Landing Page'}
        >
          <div className="relative flex-shrink-0">
            <FCAILogo size={36} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white group-hover:text-cyan-400 transition-colors whitespace-nowrap">
                FCAI BSU
              </span>
              <span className="hidden md:inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-600 border border-cyan-500/30 dark:bg-cyan-500/20 dark:text-cyan-300 whitespace-nowrap">
                2026/2027
              </span>
            </div>
            <span className="text-[11px] text-slate-600 dark:text-white -mt-0.5 hidden md:block font-medium">
              Faculty of Computers &amp; Artificial Intelligence
            </span>
          </div>
        </a>

        {/* Center Navigation Links (Desktop) - Text Strictly on One Line Next to Each Other (Visible on big screens >= 1024px) */}
        <nav className="hidden lg:flex items-center gap-5 lg:gap-7 xl:gap-8">
          {navLinks.map(link => {
            const isActive = detectedNav === link.id;
            return (
              <a
                key={link.id}
                href={link.href}
                className={`public-nav-link py-2 whitespace-nowrap shrink-0 transition-all duration-200 flex items-center gap-1.5 relative group cursor-pointer no-underline select-none ${
                  isActive
                    ? 'nav-link-active text-cyan-600 dark:text-[#00e5ff] font-black text-[15px] tracking-tight scale-105'
                    : 'text-slate-800 dark:text-white hover:text-cyan-600 dark:hover:text-cyan-300 text-[13px] font-semibold hover:scale-105'
                }`}
                style={
                  !isActive
                    ? {
                        color: theme === 'dark' ? '#ffffff' : '#0f172a'
                      }
                    : undefined
                }
              >
                <span
                  style={
                    isActive
                      ? {
                          filter: 'drop-shadow(0 0 10px rgba(0, 229, 255, 0.75))'
                        }
                      : undefined
                  }
                >
                  {link.label}
                </span>
                {link.isExternal && <Icon name="arrowUpRight" size="sm" />}
                {isActive && (
                  <motion.div
                    layoutId="activePublicNavbarIndicator"
                    className="absolute -bottom-2.5 left-0 right-0 h-[3px] rounded-full bg-cyan-500 dark:bg-[#00e5ff]"
                    style={{
                      boxShadow: '0 0 12px #00e5ff, 0 0 20px rgba(0, 229, 255, 0.85)'
                    }}
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Right Action Controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Language Switcher Dropdown — desktop/tablet only (in MobileDrawer sidebar on small screens) */}
          <div className="hidden md:block">
            <LanguageDropdown />
          </div>

          {/* Theme Toggle Button (Light / Dark) — visible on all screens */}
          <button
            type="button"
            className="icon-btn theme-toggle-btn shadow-xs bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 backdrop-blur-md rounded-xl text-slate-700 dark:text-amber-400 cursor-pointer"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size="md" />
          </button>

          {/* Small-screen Profile Icon only (Enter Portal & Language live inside MobileDrawer sidebar) */}
          <div className="md:hidden">
            <a
              href={isAuthenticated ? `#/${role}/profile` : '#/login'}
              className="icon-btn shadow-xs bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 backdrop-blur-md rounded-xl text-slate-700 dark:text-cyan-300 cursor-pointer"
              aria-label={isAuthenticated ? 'My Profile' : 'Sign In'}
              title={isAuthenticated ? 'My Profile' : 'Sign In'}
            >
              <Icon name="user" size="md" />
            </a>
          </div>

          {/* Launch Portal or Login CTA Button — desktop/tablet only (in MobileDrawer sidebar on small screens) */}
          {isAuthenticated ? (
            <div className="hidden md:flex items-center gap-2">
              <a
                href={`#/${role}/dashboard`}
                className="btn-secondary inline-flex items-center gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs font-black transition-all shadow-md active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <span>Enter Portal</span>
                <Icon name="arrowRight" size="sm" />
              </a>

              <button
                type="button"
                onClick={logout}
                className="inline-flex signout-nav-btn items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                title="Sign Out of Account"
              >
                <Icon name="logout" size="sm" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="hidden md:flex">
              <a
                href="#/login"
                className="btn-secondary inline-flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-xs font-black transition-all shadow-md active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Icon name="user" size="sm" />
                <span>Login</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
