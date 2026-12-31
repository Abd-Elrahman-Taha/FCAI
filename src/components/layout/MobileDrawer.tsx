import React, { useEffect } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { Icon, FCAILogo } from '../icons/Icon';
import { LanguageDropdown } from '../common/LanguageDropdown';
import { readSidebarAnimDurationSeconds } from '../../utils/sidebarMotion';
import { shouldUseMobileLiteMode } from '../../utils/devicePerformance';
import { pickLocalized } from '../../i18n/localize';
import type { Role } from '../../types';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  count?: number;
  live?: boolean;
}

interface NavSection {
  section: string;
  items: NavItem[];
}

export const MobileDrawer: React.FC<{ activePath: string }> = ({ activePath }) => {
  const {
    isMobileMenuOpen,
    closeMobileMenu,
    currentUser,
    profile,
    isAuthenticated,
    role,
    logout,
    setPendingRedirect,
    unreadNotificationsCount,
    theme,
    toggleTheme,
    language,
    isRtl,
    showToast
  } = useAuth();


  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMobileMenu();
    };
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen, closeMobileMenu]);

  const liveLabel = language === 'ar' ? 'يعمل' : 'Working';
  const isLiteMode = shouldUseMobileLiteMode();
  const drawerDuration = readSidebarAnimDurationSeconds();
  const closeDuration = Math.max(0.22, drawerDuration * 0.78);

  const rowStepSeconds = isLiteMode ? 0.028 : 0.036;
  const rowSlideOffset = isRtl ? 24 : -24;
  const rowCascade = (rowIdx: number) => ({
    initial: { opacity: 0, x: rowSlideOffset, y: 5 },
    animate: { opacity: 1, x: 0, y: 0 },
    transition: {
      duration: 0.34,
      delay: 0.04 + Math.min(rowIdx, 14) * rowStepSeconds,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  });

  const handleDrawerDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (isRtl) {
      if (info.offset.x > 72 || info.velocity.x > 340) {
        closeMobileMenu();
      }
    } else if (info.offset.x < -72 || info.velocity.x < -340) {
      closeMobileMenu();
    }
  };

  const navConfig: Record<Role, NavSection[]> = {
    student: [
      {
        section: 'Overview',
        items: [
          { label: 'Dashboard', path: 'dashboard', icon: 'dashboard', live: true },
          { label: 'My Profile', path: 'profile', icon: 'user', live: true },
          { label: 'Academic Information', path: 'academic', icon: 'graduation', live: true }
        ]
      },
      {
        section: 'Learning & Exams',
        items: [
          { label: 'Course Catalog', path: 'courses', icon: 'book', live: true },
          { label: 'Course Registration', path: 'registration', icon: 'plusSquare', live: true },
          { label: 'My Enrollments', path: 'enrollments', icon: 'bookOpen', live: true },
          { label: 'Timetable', path: 'timetable', icon: 'calendar', live: true },
          { label: 'Exam Schedule', path: 'exam-schedule', icon: 'calendarCheck', live: true },
          { label: 'Attendance & QR', path: 'attendance', icon: 'userCheck' },
          { label: 'Assignments', path: 'assignments', icon: 'clipboard' },
          { label: 'Exams & Quizzes', path: 'exams', icon: 'fileText' },
          { label: 'Grades & GPA', path: 'grades', icon: 'award' }
        ]
      },
      {
        section: 'Services & Support',
        items: [
          { label: 'Fees & Fawry Pay', path: 'fees', icon: 'wallet' },
          { label: 'Service Petitions', path: 'requests', icon: 'inbox' },
          { label: 'AI Study Assistant', path: 'study-assistant', icon: 'sparkles' },
          { label: 'Notifications', path: 'notifications', icon: 'bell', count: unreadNotificationsCount }
        ]
      }
    ],
    doctor: [
      {
        section: 'Overview',
        items: [
          { label: 'Dashboard', path: 'dashboard', icon: 'dashboard', live: true },
          { label: 'My Course Offerings', path: 'offerings', icon: 'layers', live: true },
          { label: 'Enrolled Students', path: 'students', icon: 'users', live: true },
          { label: 'Availability Preferences', path: 'preferences', icon: 'sliders', live: true },
          { label: 'My Timetable', path: 'schedule', icon: 'calendar', live: true },
          { label: 'Exam Schedule', path: 'exam-schedule', icon: 'calendarCheck', live: true }
        ]
      },
      {
        section: 'Academic Operations',
        items: [
          { label: 'Live QR Attendance', path: 'attendance', icon: 'qr' },
          { label: 'Coursework Submissions', path: 'assignment-submissions', icon: 'inbox' },
          { label: 'Gradebook & Scoring', path: 'gradebook', icon: 'table' },
          { label: 'Question Banks', path: 'question-banks', icon: 'database' },
          { label: 'Exam Builder', path: 'exams', icon: 'fileText' },
          { label: 'Course Reports', path: 'reports', icon: 'barChart' }
        ]
      },
      {
        section: 'Account',
        items: [
          { label: 'Notifications', path: 'notifications', icon: 'bell', count: unreadNotificationsCount },
          { label: 'Profile', path: 'profile', icon: 'user', live: true }
        ]
      }
    ],
    ta: [
      {
        section: 'Overview',
        items: [
          { label: 'Dashboard', path: 'dashboard', icon: 'dashboard', live: true },
          { label: 'Assigned Sections', path: 'sections', icon: 'layers', live: true },
          { label: 'Section Roster', path: 'section-enrolled', icon: 'users', live: true },
          { label: 'Availability Preferences', path: 'preferences', icon: 'sliders', live: true },
          { label: 'My Timetable', path: 'schedule', icon: 'calendar', live: true }
        ]
      },
      {
        section: 'Section Lab Operations',
        items: [
          { label: 'Lab Attendance', path: 'attendance', icon: 'qr' },
          { label: 'Assignments', path: 'section-assignments', icon: 'clipboard' },
          { label: 'Practical Grades', path: 'section-grading', icon: 'table' }
        ]
      },
      {
        section: 'Account',
        items: [
          { label: 'Notifications', path: 'notifications', icon: 'bell', count: unreadNotificationsCount },
          { label: 'Profile', path: 'profile', icon: 'user', live: true }
        ]
      }
    ],
    admin: [
      {
        section: 'Overview',
        items: [
          { label: 'Dashboard', path: 'dashboard', icon: 'dashboard', live: true },
          { label: 'Students Directory', path: 'students', icon: 'graduation', live: true },
          { label: 'Doctors', path: 'doctors', icon: 'briefcase', live: true },
          { label: 'Teaching Assistants', path: 'tas', icon: 'users', live: true },
          { label: 'Employees', path: 'employees', icon: 'idCard', live: true },
          { label: 'Admin Accounts', path: 'users', icon: 'shield', live: true }
        ]
      },
      {
        section: 'College Control',
        items: [
          { label: 'Departments', path: 'departments', icon: 'building', live: true },
          { label: 'Academic Years', path: 'academic-years', icon: 'calendar', live: true },
          { label: 'Semesters', path: 'semesters', icon: 'calendarCheck', live: true },
          { label: 'Academic Levels', path: 'levels', icon: 'layers', live: true },
          { label: 'Student Credit Load', path: 'credit-load', icon: 'sliders', live: true },
          { label: 'Courses', path: 'courses', icon: 'book', live: true },
          { label: 'Course Offerings', path: 'offerings', icon: 'layers', live: true },
          { label: 'Sections', path: 'sections', icon: 'grid', live: true },
          { label: 'Enrollments', path: 'enrollments', icon: 'plusSquare', live: true },
          { label: 'Grade Scale', path: 'grade-scale', icon: 'scale', live: true },
          { label: 'College Regulations', path: 'regulations', icon: 'gavel', live: true },
          { label: 'Grade Approvals', path: 'grades', icon: 'award' },
          { label: 'Rooms & Labs', path: 'rooms', icon: 'door', live: true },
          { label: 'Faculty Preferences', path: 'preferences', icon: 'sliders', live: true },
          { label: 'Timetable', path: 'timetable', icon: 'clock', live: true },
          { label: 'Official Exams', path: 'exam-management', icon: 'calendarCheck', live: true },
          { label: 'Service Petitions', path: 'requests', icon: 'inbox' }
        ]
      },
      {
        section: 'Finance & System',
        items: [
          { label: 'Fee Generation', path: 'fees', icon: 'wallet' },
          { label: 'Notifications', path: 'notifications', icon: 'bell', count: unreadNotificationsCount }
        ]
      }
    ],
    employee: [
      {
        section: 'Student Affairs',
        items: [
          { label: 'Dashboard', path: 'dashboard', icon: 'dashboard', live: true },
          { label: 'Service Requests', path: 'requests', icon: 'inbox' },
          { label: 'Student Lookup', path: 'students', icon: 'search' }
        ]
      },
      {
        section: 'Account',
        items: [
          { label: 'Notifications', path: 'notifications', icon: 'bell', count: unreadNotificationsCount },
          { label: 'Profile', path: 'profile', icon: 'user', live: true }
        ]
      }
    ]
  };

  const sections = navConfig[role] || navConfig.student;
  const sectionStartIndices = React.useMemo(() => {
    const starts: number[] = [];
    let cursor = 4; // 0 = header, 1 = user card, 2 = theme row, 3 = language row
    for (const sec of sections) {
      starts.push(cursor);
      cursor += 1 + sec.items.length;
    }
    return { starts, publicStart: cursor };
  }, [sections]);

  const handleItemClick = (path: string) => {
    if (!isAuthenticated) {
      closeMobileMenu();
      showToast('Sign In Required', 'Please sign in to access your institutional portal.', 'info');
      setPendingRedirect(`#/${role}/${path}`);
      window.location.hash = '#/login';
      return;
    }
    window.location.hash = path === 'account-security' ? '#/account-security' : `#/${role}/${path}`;
    closeMobileMenu();
  };

  const handleSignOut = () => {
    closeMobileMenu();
    logout();
  };

  const clean = (activePath || '').replace(/^#\/?/, '').toLowerCase().trim();
  const currentSub = clean.split('/')[1] || clean.split('/')[0] || 'dashboard';

  return (
    <AnimatePresence>
      {isMobileMenuOpen && (
        <motion.div
          key="mobile-drawer-overlay"
          className="mobile-drawer-overlay"
          onClick={closeMobileMenu}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: closeDuration, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.aside
            key="mobile-drawer-panel"
            className="mobile-drawer-content"
            onClick={e => e.stopPropagation()}
            initial={{ x: isRtl ? '100%' : '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? '100%' : '-100%' }}
            transition={{
              duration: drawerDuration,
              ease: [0.22, 1, 0.36, 1],
            }}
            drag="x"
            dragDirectionLock
            dragConstraints={isRtl ? { left: 0, right: 360 } : { left: -360, right: 0 }}
            dragElastic={isRtl ? { left: 0.03, right: 0.08 } : { left: 0.08, right: 0.03 }}
            onDragEnd={handleDrawerDragEnd}
            style={{ touchAction: 'pan-y' }}
          >
        {/* Drawer Header */}
        <motion.div className="mobile-drawer-head" {...rowCascade(0)}>
          <a href="#/home" onClick={closeMobileMenu} className="row gap-3 cursor-pointer" style={{ textDecoration: 'none' }} title="Go to FCAI BSU Home">
            <FCAILogo size={38} />
            <div>
              <b className="mobile-drawer-brand-title" style={{ fontSize: '15px', display: 'block', lineHeight: 1.2 }}>FCAI BSU</b>
              <span className="mobile-drawer-brand-sub" style={{ fontSize: '11px' }}>Faculty of Computers &amp; AI</span>
            </div>
          </a>
          <motion.button
            type="button"
            className="mobile-close-btn"
            onClick={closeMobileMenu}
            aria-label="Close menu"
            whileHover={isLiteMode ? undefined : { rotate: 90, scale: 1.04 }}
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          >
            <Icon name="x" size="lg" />
          </motion.button>
        </motion.div>

        {/* User Profile Card or Guest Visitor Banner */}
        {isAuthenticated ? (
          <motion.div className="mobile-user-card" {...rowCascade(1)}>
            {/* User Profile Information Row */}
            <div className="row align-center gap-3" style={{ minWidth: 0 }}>
              <div
                className="avatar shrink-0 font-bold"
                style={{
                  width: '42px',
                  height: '42px',
                  fontSize: '14px',
                  borderRadius: '12px',
                  background: '#38bdf8',
                  color: '#020b17',
                  border: '1.5px solid rgba(255, 255, 255, 0.4)',
                  boxShadow: '0 0 12px rgba(56, 189, 248, 0.35)'
                }}
              >
                {currentUser?.short || 'U'}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong
                  style={{ fontSize: '14px', fontWeight: 700, display: 'block', lineHeight: 1.25 }}
                  className="mobile-drawer-brand-title truncate"
                >
                  {pickLocalized(profile?.fullNameEn || currentUser?.name, profile?.fullNameAr, language) || 'Authenticated User'}
                </strong>
                <div className="row align-center gap-2 mt-1" style={{ flexWrap: 'wrap' }}>
                  <span
                    className="badge b-info no-dot"
                    style={{
                      fontSize: '10px',
                      padding: '2px 7px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {currentUser?.roleLabel}
                  </span>
                  {(currentUser?.department || currentUser?.studentCode) && (
                    <span
                      className="mobile-user-meta"
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '150px'
                      }}
                      title={currentUser?.department || currentUser?.studentCode}
                    >
                      {currentUser?.department || currentUser?.studentCode}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Enter Portal Primary Action inside Mobile Sidebar */}
            <a
              href={`#/${role}/dashboard`}
              onClick={closeMobileMenu}
              className="btn btn-ice mt-3 w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer"
              style={{ textDecoration: 'none' }}
            >
              <Icon name="dashboard" size="sm" />
              <span>Enter Portal</span>
              <Icon name="arrowRight" size="sm" />
            </a>

            {/* Dedicated Action Row - Eliminates any text collision or overlap */}
            <div
              className="mobile-user-actions row-between align-center mt-3 pt-2.5"
            >
              <div className="row align-center gap-1.5">
                <span
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    backgroundColor: '#0ea5e9',
                    boxShadow: '0 0 8px rgba(14, 165, 233, 0.65)'
                  }}
                />
                <span className="mobile-session-label" style={{ fontSize: '11px', fontWeight: 600 }}>
                  Active Session
                </span>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                title="Sign Out of Session"
                className="signout-nav-btn cursor-pointer"
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  height: '28px',
                  padding: '0 10px',
                  borderRadius: '8px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.15s ease'
                }}
              >
                <Icon name="logout" size="sm" />
                <span>Sign Out</span>
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div className="mobile-user-card" {...rowCascade(1)}>
            <div className="row-between align-center gap-3">
              <div>
                <b className="mobile-drawer-brand-title" style={{ fontSize: '13.5px', display: 'block' }}>Guest Visitor</b>
                <span className="mobile-drawer-brand-sub" style={{ fontSize: '11px' }}>Sign in to access your portal</span>
              </div>
              <a
                href="#/login"
                onClick={closeMobileMenu}
                className="cta-primary inline-flex items-center justify-center font-black text-xs rounded-xl px-4 py-2 cursor-pointer"
              >
                Sign In
              </a>
            </div>
          </motion.div>
        )}

        {/* Dark / Light Mode Switcher */}
        <motion.div className="mobile-theme-row" {...rowCascade(2)}>
          <div className="flex items-center gap-2">
            <Icon name={theme === 'dark' ? 'moon' : 'sun'} size="sm" />
            <span style={{ fontSize: '13px', fontWeight: 600 }}>
              {theme === 'dark' ? 'Dark Theme (Active)' : 'Light Theme (Active)'}
            </span>
          </div>
          <button
            type="button"
            className={`switch ${theme === 'dark' ? 'on' : ''}`}
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
          />
        </motion.div>

        {/* Language Dropdown Row */}
        <motion.div className="mobile-lang-row relative z-40 flex items-center justify-between px-4 py-3" {...rowCascade(3)}>
          <span className="mobile-drawer-brand-title text-xs font-bold" data-no-translate="true">
            {language === 'ar' ? 'اللغة' : 'Language'}
          </span>
          <LanguageDropdown />
        </motion.div>

        {/* Main Navigation Sections */}

        <div className="mobile-nav-scroll relative z-10">
          {sections.map((section, sIdx) => {
            const secStart = sectionStartIndices.starts[sIdx] ?? 4;
            return (
              <div key={section.section} className="mobile-nav-group">
                <motion.div className="mobile-group-title" {...rowCascade(secStart)}>
                  {section.section}
                </motion.div>
                <div className="col gap-1">
                  {section.items.map((item, iIdx) => {
                    const isActive = currentSub === item.path || clean === `${role}/${item.path}`;
                    return (
                      <motion.button
                        key={item.path}
                        type="button"
                        className={`mobile-nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => handleItemClick(item.path)}
                        {...rowCascade(secStart + 1 + iIdx)}
                      >
                        <Icon name={item.icon} size="md" />
                        <span style={{ flex: 1, textAlign: 'start' }}>{item.label}</span>
                        {item.live && (
                          <span className="sb-live-tag" data-no-translate="true">
                            {liveLabel}
                          </span>
                        )}
                        {item.count !== undefined && item.count > 0 && (
                          <span className="count">{item.count}</span>
                        )}
                        <Icon name="chevronRight" size="sm" className="mobile-chevron" />
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Public Pages & Quick Hub Links */}
          <div className="mobile-nav-group">
            <motion.div className="mobile-group-title" {...rowCascade(sectionStartIndices.publicStart)}>
              CAMPUS SHOWCASE PAGES
            </motion.div>
            <div className="col gap-1">
              <motion.button
                type="button"
                className={`mobile-nav-item ${clean === 'home' || clean === '' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/home'; closeMobileMenu(); }}
                {...rowCascade(sectionStartIndices.publicStart + 1)}
              >
                <Icon name="home" size="md" />
                <span style={{ flex: 1, textAlign: 'start' }}>Home Landing Page</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </motion.button>
              <motion.button
                type="button"
                className={`mobile-nav-item ${clean === 'departments' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/departments'; closeMobileMenu(); }}
                {...rowCascade(sectionStartIndices.publicStart + 2)}
              >
                <Icon name="layers" size="md" />
                <span style={{ flex: 1, textAlign: 'start' }}>Academic Departments</span>
                <span className="sb-live-tag" data-no-translate="true">
                  {liveLabel}
                </span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </motion.button>
              <motion.button
                type="button"
                className={`mobile-nav-item ${clean === 'features' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/features'; closeMobileMenu(); }}
                {...rowCascade(sectionStartIndices.publicStart + 3)}
              >
                <Icon name="sparkles" size="md" />
                <span style={{ flex: 1, textAlign: 'start' }}>Smart Features</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </motion.button>
              <motion.button
                type="button"
                className={`mobile-nav-item ${clean === 'assistant' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/assistant'; closeMobileMenu(); }}
                {...rowCascade(sectionStartIndices.publicStart + 4)}
              >
                <Icon name="sparkles" size="md" />
                <span style={{ flex: 1, textAlign: 'start' }}>AI Study Assistant</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </motion.button>
              <motion.button
                type="button"
                className={`mobile-nav-item ${clean === 'metrics' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/metrics'; closeMobileMenu(); }}
                {...rowCascade(sectionStartIndices.publicStart + 5)}
              >
                <Icon name="barChart" size="md" />
                <span style={{ flex: 1, textAlign: 'start' }}>Platform Numbers</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </motion.button>
              <motion.button
                type="button"
                className={`mobile-nav-item ${clean === 'faq' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/faq'; closeMobileMenu(); }}
                {...rowCascade(sectionStartIndices.publicStart + 6)}
              >
                <Icon name="helpCircle" size="md" />
                <span style={{ flex: 1, textAlign: 'start' }}>Help &amp; FAQ</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </motion.button>
              <motion.button
                type="button"
                className={`mobile-nav-item ${clean === 'screens' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/screens'; closeMobileMenu(); }}
                {...rowCascade(sectionStartIndices.publicStart + 7)}
              >
                <Icon name="grid" size="md" />
                <span style={{ flex: 1, textAlign: 'start' }}>All 106 Screens Directory</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </motion.button>
            </div>
          </div>


        </div>

        {/* Drawer Footer with Prominent Button */}
        <motion.div
          className="mobile-drawer-foot"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {isAuthenticated ? (
            <button
              type="button"
              className="mobile-signout-btn"
              onClick={handleSignOut}
            >
              <Icon name="logout" size="lg" />
              <span>Sign Out of FCAI Platform</span>
            </button>
          ) : (
            <a
              href="#/login"
              onClick={closeMobileMenu}
              className="btn btn-ice btn-block"
              style={{
                fontWeight: 800,
                fontSize: '13.5px',
                borderRadius: '12px',
                padding: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                textDecoration: 'none'
              }}
            >
              <Icon name="user" size="md" />
              <span>Sign In / Login to Portal</span>
            </a>
          )}
        </motion.div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
