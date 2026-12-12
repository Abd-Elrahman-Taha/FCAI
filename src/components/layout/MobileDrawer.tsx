import React, { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Icon, FCAILogo } from '../icons/Icon';
import { LanguageDropdown } from '../common/LanguageDropdown';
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

  if (!isMobileMenuOpen) return null;

  const liveLabel = language === 'ar' ? 'يعمل' : 'Working';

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
    <div className="mobile-drawer-overlay" onClick={closeMobileMenu} role="dialog" aria-modal="true" aria-label="Mobile Navigation">
      <div className="mobile-drawer-content" onClick={e => e.stopPropagation()}>
        {/* Drawer Header */}
        <div className="mobile-drawer-head">
          <a href="#/home" onClick={closeMobileMenu} className="row gap-3 cursor-pointer" style={{ textDecoration: 'none' }} title="Go to FCAI BSU Home">
            <FCAILogo size={38} />
            <div>
              <b style={{ color: '#fff', fontSize: '15px', display: 'block', lineHeight: 1.2 }}>FCAI BSU</b>
              <span style={{ color: '#8fb0d6', fontSize: '11px' }}>Faculty of Computers &amp; AI</span>
            </div>
          </a>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={closeMobileMenu}
            aria-label="Close menu"
          >
            <Icon name="x" size="lg" />
          </button>
        </div>

        {/* User Profile Card or Guest Visitor Banner */}
        {isAuthenticated ? (
          <div className="mobile-user-card">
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
                  style={{ color: '#ffffff', fontSize: '14px', fontWeight: 700, display: 'block', lineHeight: 1.25 }}
                  className="truncate"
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
                      style={{
                        color: '#93c5fd',
                        fontSize: '11px',
                        fontWeight: 500,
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
              className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #38bdf8, #0284c7)',
                color: '#020b17',
                textDecoration: 'none',
                boxShadow: '0 4px 14px rgba(56, 189, 248, 0.3)',
              }}
            >
              <Icon name="dashboard" size="sm" />
              <span>Enter Portal</span>
              <Icon name="arrowRight" size="sm" />
            </a>

            {/* Dedicated Action Row - Eliminates any text collision or overlap */}
            <div
              className="row-between align-center mt-3 pt-2.5"
              style={{ borderTop: '1px solid rgba(56, 189, 248, 0.16)' }}
            >
              <div className="row align-center gap-1.5">
                <span
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    backgroundColor: '#38bdf8',
                    boxShadow: '0 0 8px #38bdf8'
                  }}
                />
                <span style={{ fontSize: '11px', color: '#7dd3fc', fontWeight: 600 }}>
                  Active Session
                </span>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                title="Sign Out of Session"
                className="cursor-pointer"
                style={{
                  background: 'rgba(239, 68, 68, 0.18)',
                  color: '#fca5a5',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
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
          </div>
        ) : (
          <div className="mobile-user-card" style={{ background: '#071933', border: '1px solid rgba(56, 189, 248, 0.35)' }}>
            <div className="row-between align-center gap-3">
              <div>
                <b style={{ color: '#fff', fontSize: '13.5px', display: 'block' }}>Guest Visitor</b>
                <span style={{ color: '#C1E8FF', fontSize: '11px' }}>Sign in to access your portal</span>
              </div>
              <a
                href="#/login"
                onClick={closeMobileMenu}
                className="cta-primary inline-flex items-center justify-center font-black text-xs rounded-xl px-4 py-2 cursor-pointer"
              >
                Sign In
              </a>
            </div>
          </div>
        )}

        {/* Dark / Light Mode Switcher */}
        <div className="mobile-theme-row">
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
        </div>

        {/* Language Dropdown Row */}
        <div
          className="relative z-30 flex items-center justify-between px-4 py-3"
          style={{ borderBottom: '1px solid rgba(193, 232, 255, 0.14)' }}
        >
          <span className="text-xs font-bold" style={{ color: '#e2e8f0' }} data-no-translate="true">
            {language === 'ar' ? 'اللغة' : 'Language'}
          </span>
          <LanguageDropdown />
        </div>

        {/* Main Navigation Sections */}

        <div className="mobile-nav-scroll">
          {sections.map(section => (
            <div key={section.section} className="mobile-nav-group">
              <div className="mobile-group-title">{section.section}</div>
              <div className="col gap-1">
                {section.items.map(item => {
                  const isActive = currentSub === item.path || clean === `${role}/${item.path}`;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      className={`mobile-nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => handleItemClick(item.path)}
                    >
                      <Icon name={item.icon} size="md" />
                      <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
                      {item.live && (
                        <span className="sb-live-tag" data-no-translate="true">
                          {liveLabel}
                        </span>
                      )}
                      {item.count !== undefined && item.count > 0 && (
                        <span className="count">{item.count}</span>
                      )}
                      <Icon name="chevronRight" size="sm" className="mobile-chevron" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Public Pages & Quick Hub Links */}
          <div className="mobile-nav-group">
            <div className="mobile-group-title">CAMPUS SHOWCASE PAGES</div>
            <div className="col gap-1">
              <button
                type="button"
                className={`mobile-nav-item ${clean === 'home' || clean === '' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/home'; closeMobileMenu(); }}
              >
                <Icon name="home" size="md" />
                <span style={{ flex: 1, textAlign: 'left' }}>Home Landing Page</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </button>
              <button
                type="button"
                className={`mobile-nav-item ${clean === 'departments' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/departments'; closeMobileMenu(); }}
              >
                <Icon name="layers" size="md" />
                <span style={{ flex: 1, textAlign: 'left' }}>Academic Departments</span>
                <span className="sb-live-tag" data-no-translate="true">
                  {liveLabel}
                </span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </button>
              <button
                type="button"
                className={`mobile-nav-item ${clean === 'features' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/features'; closeMobileMenu(); }}
              >
                <Icon name="sparkles" size="md" />
                <span style={{ flex: 1, textAlign: 'left' }}>Smart Features</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </button>
              <button
                type="button"
                className={`mobile-nav-item ${clean === 'assistant' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/assistant'; closeMobileMenu(); }}
              >
                <Icon name="sparkles" size="md" />
                <span style={{ flex: 1, textAlign: 'left' }}>AI Study Assistant</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </button>
              <button
                type="button"
                className={`mobile-nav-item ${clean === 'metrics' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/metrics'; closeMobileMenu(); }}
              >
                <Icon name="barChart" size="md" />
                <span style={{ flex: 1, textAlign: 'left' }}>Platform Numbers</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </button>
              <button
                type="button"
                className={`mobile-nav-item ${clean === 'faq' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/faq'; closeMobileMenu(); }}
              >
                <Icon name="helpCircle" size="md" />
                <span style={{ flex: 1, textAlign: 'left' }}>Help &amp; FAQ</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </button>
              <button
                type="button"
                className={`mobile-nav-item ${clean === 'screens' ? 'active' : ''}`}
                onClick={() => { window.location.hash = '#/screens'; closeMobileMenu(); }}
              >
                <Icon name="grid" size="md" />
                <span style={{ flex: 1, textAlign: 'left' }}>All 106 Screens Directory</span>
                <Icon name="chevronRight" size="sm" className="mobile-chevron" />
              </button>
            </div>
          </div>


        </div>

        {/* Drawer Footer with Prominent Button */}
        <div className="mobile-drawer-foot">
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
              className="btn btn-block"
              style={{
                background: '#38bdf8',
                color: '#020b17',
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
        </div>
      </div>
    </div>
  );
};
