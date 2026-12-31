import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAcademic } from '../../context/AcademicContext';
import { Icon, FCAILogo } from '../icons/Icon';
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

export const Sidebar: React.FC<{ activePath: string }> = ({ activePath }) => {
  const { role, isSidebarCollapsed, language } = useAuth();
  const { activeSemester, noActiveSemester, isLoadingSemester } = useAcademic();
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
        section: 'Learning',
        items: [
          { label: 'Course Catalog', path: 'courses', icon: 'book', live: true },
          { label: 'Course Registration', path: 'registration', icon: 'plusSquare', live: true },
          { label: 'My Enrollments', path: 'enrollments', icon: 'bookOpen', live: true },
          { label: 'Timetable', path: 'timetable', icon: 'calendar', live: true },
          { label: 'Exam Schedule', path: 'exam-schedule', icon: 'calendarCheck', live: true },
          { label: 'Attendance', path: 'attendance', icon: 'userCheck' },
          { label: 'Assignments', path: 'assignments', icon: 'clipboard' },
          { label: 'Exams', path: 'exams', icon: 'fileText' },
          { label: 'Grades & GPA', path: 'grades', icon: 'award' }
        ]
      },
      {
        section: 'Services',
        items: [
          { label: 'Fees & Payments', path: 'fees', icon: 'wallet' },
          { label: 'Service Requests', path: 'requests', icon: 'inbox' },
          { label: 'Study Assistant', path: 'study-assistant', icon: 'sparkles' },
          { label: 'Notifications', path: 'notifications', icon: 'bell' }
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
        section: 'Teaching',
        items: [
          { label: 'Attendance', path: 'attendance', icon: 'qr' },
          { label: 'Assignments', path: 'assignments', icon: 'clipboard' },
          { label: 'Submissions', path: 'assignment-submissions', icon: 'inbox' },
          { label: 'Gradebook', path: 'gradebook', icon: 'table' },
          { label: 'Question Banks', path: 'question-banks', icon: 'database' },
          { label: 'Exams', path: 'exams', icon: 'fileText' },
          { label: 'Reports', path: 'reports', icon: 'barChart' }
        ]
      },
      {
        section: 'Account',
        items: [
          { label: 'Notifications', path: 'notifications', icon: 'bell' },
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
        section: 'Teaching',
        items: [
          { label: 'Attendance', path: 'attendance', icon: 'qr' },
          { label: 'Assignments', path: 'section-assignments', icon: 'clipboard' },
          { label: 'Grading', path: 'section-grading', icon: 'table' }
        ]
      },
      {
        section: 'Account',
        items: [
          { label: 'Notifications', path: 'notifications', icon: 'bell' },
          { label: 'Profile', path: 'profile', icon: 'user', live: true }
        ]
      }
    ],
    admin: [
      {
        section: 'Overview',
        items: [
          { label: 'Dashboard', path: 'dashboard', icon: 'dashboard', live: true },
          { label: 'Reports', path: 'reports', icon: 'barChart' }
        ]
      },
      {
        section: 'People',
        items: [
          { label: 'Students', path: 'students', icon: 'graduation', live: true },
          { label: 'Doctors', path: 'doctors', icon: 'briefcase', live: true },
          { label: 'Teaching Assistants', path: 'tas', icon: 'users', live: true },
          { label: 'Employees', path: 'employees', icon: 'idCard', live: true },
          { label: 'Admin Accounts', path: 'users', icon: 'shield', live: true },
          { label: 'Departments', path: 'departments', icon: 'building', live: true },
          { label: 'Permissions', path: 'permissions', icon: 'shield' }
        ]
      },
      {
        section: 'Academic Structure',
        items: [
          { label: 'Academic Years', path: 'academic-years', icon: 'calendar', live: true },
          { label: 'Semesters', path: 'semesters', icon: 'calendarCheck', live: true },
          { label: 'Academic Levels', path: 'levels', icon: 'layers', live: true },
          { label: 'Student Credit Load', path: 'credit-load', icon: 'sliders', live: true },
          { label: 'Courses', path: 'courses', icon: 'book', live: true },
          { label: 'Course Offerings', path: 'offerings', icon: 'bookOpen', live: true },
          { label: 'Sections', path: 'sections', icon: 'grid', live: true },
          { label: 'Rooms', path: 'rooms', icon: 'door', live: true },
          { label: 'Faculty Preferences', path: 'preferences', icon: 'sliders', live: true },
          { label: 'Timetable', path: 'timetable', icon: 'clock', live: true },
          { label: 'Official Exams', path: 'exam-management', icon: 'calendarCheck', live: true }
        ]
      },
      {
        section: 'Operations',
        items: [
          { label: 'Enrollments', path: 'enrollments', icon: 'plusSquare', live: true },
          { label: 'Grades', path: 'grades', icon: 'award' },
          { label: 'Grade Scale', path: 'grade-scale', icon: 'scale', live: true },
          { label: 'Service Requests', path: 'requests', icon: 'inbox' },
          { label: 'College Regulations', path: 'regulations', icon: 'gavel', live: true }
        ]
      },
      {
        section: 'Finance',
        items: [
          { label: 'Fee Definitions', path: 'fee-definitions', icon: 'fileText' },
          { label: 'Discounts', path: 'discounts', icon: 'percent' },
          { label: 'Payments', path: 'payments', icon: 'creditCard' }
        ]
      },
      {
        section: 'System',
        items: [
          { label: 'Notifications', path: 'notifications', icon: 'bell' }
        ]
      }
    ],
    employee: [
      {
        section: 'Student Affairs · Authorized',
        items: [
          { label: 'Dashboard', path: 'dashboard', icon: 'dashboard', live: true },
          { label: 'Service Requests', path: 'requests', icon: 'inbox' },
          { label: 'Student Lookup', path: 'students', icon: 'search' }
        ]
      },
      {
        section: 'Account',
        items: [
          { label: 'Notifications', path: 'notifications', icon: 'bell' },
          { label: 'Profile', path: 'profile', icon: 'user', live: true }
        ]
      }
    ]
  };

  const sections = navConfig[role] || navConfig.student;
  const roleLabelMap: Record<Role, string> = {
    student: 'Student Portal',
    doctor: 'Doctor Portal',
    ta: 'TA Portal',
    admin: 'College Admin',
    employee: 'Employee Portal'
  };

  const checkIsActive = (itemPath: string): boolean => {
    const clean = (activePath || '').replace(/^#\/?/, '').toLowerCase().trim();
    const segments = clean.split('/').filter(Boolean);
    const target = itemPath.toLowerCase();

    // 1. Exact match e.g. "student/courses" === "student/courses"
    if (clean === `${role}/${target}` || clean === target) return true;

    // 2. Direct prefix e.g. "student/assignments/a3" -> "assignments"
    if (clean.startsWith(`${role}/${target}/`) || clean.startsWith(`${target}/`)) return true;

    // 3. Fallback extraction: role subsegment
    const currentSub = segments[0] === role 
      ? (segments[1] || 'dashboard') 
      : (segments[0] || 'dashboard');

    if (currentSub === target) return true;

    // 4. Common semantic sub-routes
    if (target === 'dashboard' && (clean === role || clean === `${role}/dashboard` || clean === '')) return true;
    if (target === 'academic' && (clean.includes('academic') || clean.includes('gpa'))) return true;
    if (target === 'courses' && (clean.includes('course') || clean.includes('learning-materials'))) return true;
    if (target === 'registration' && clean.includes('registration')) return true;
    if (target === 'attendance' && (clean.includes('attendance') || clean.includes('qr'))) return true;
    if (target === 'assignments' && clean.includes('assignment')) return true;
    if (target === 'exams' && (clean.includes('exam') && !clean.includes('exam-schedule'))) return true;
    if (target === 'exam-schedule' && clean.includes('exam-schedule')) return true;
    if (target === 'grades' && (clean.includes('grade') || clean.includes('gpa'))) return true;
    if (target === 'fees' && (clean.includes('fee') || clean.includes('payment') || clean.includes('receipt') || clean.includes('checkout'))) return true;
    if (target === 'requests' && (clean.includes('request') || clean.includes('service'))) return true;
    if (target === 'study-assistant' && clean.includes('study-assistant')) return true;
    if (target === 'notifications' && clean.includes('notification')) return true;

    // Doctor / TA aliases
    if (target === 'offerings' && clean.includes('offering')) return true;
    if (target === 'gradebook' && clean.includes('grade')) return true;
    if (target === 'question-banks' && clean.includes('question')) return true;
    if (target === 'submissions' && clean.includes('submission')) return true;
    if (target === 'students' && (clean.includes('student') && !clean.includes('create-student'))) return true;
    if (target === 'sections' && clean.includes('section') && !clean.includes('section-rooms')) return true;
    if (target === 'rooms' && (clean.includes('room') || clean.includes('lecture-halls'))) return true;
    if (target === 'schedule' && (clean.includes('schedule') || clean.includes('timetable')) && !clean.includes('exam-schedule')) return true;
    if (target === 'preferences' && clean.includes('preference')) return true;
    if (target === 'exam-management' && (clean.includes('exam-management') || clean.includes('exam-schedule'))) return true;

    // 5. Screen number mapping
    const screenMatch = clean.match(/^screen\/(\d+)$/);
    if (screenMatch) {
      const num = parseInt(screenMatch[1], 10);
      if (role === 'student') {
        if (num === 8 && target === 'dashboard') return true;
        if (num === 9 && target === 'profile') return true;
        if (num === 10 && target === 'academic') return true;
        if (num === 11 && target === 'courses') return true;
        if ((num === 12 || num === 13 || num === 14) && target === 'registration') return true;
        if (num === 15 && target === 'timetable') return true;
        if (num === 16 && target === 'exam-schedule') return true;
        if ((num === 17 || num === 18) && target === 'assignments') return true;
        if (num === 19 && target === 'courses') return true;
        if ((num >= 20 && num <= 22) && target === 'exams') return true;
        if ((num === 23 || num === 24) && target === 'attendance') return true;
        if ((num >= 25 && num <= 27) && target === 'grades') return true;
        if ((num >= 28 && num <= 30) && target === 'requests') return true;
        if ((num >= 31 && num <= 36) && target === 'fees') return true;
        if (num === 39 && target === 'notifications') return true;
        if ((num === 40 || num === 41) && target === 'study-assistant') return true;
      }
      if (role === 'doctor') {
        if (num === 42 && target === 'dashboard') return true;
        if (num === 43 && target === 'offerings') return true;
        if (num === 44 && target === 'students') return true;
        if ((num === 45 || num === 46) && target === 'offerings') return true;
        if ((num >= 47 && num <= 49) && target === 'assignments') return true;
        if ((num === 50 || num === 51) && target === 'question-banks') return true;
        if ((num >= 52 && num <= 55) && target === 'exams') return true;
        if ((num >= 56 && num <= 61) && target === 'attendance') return true;
        if ((num === 62 || num === 63) && target === 'gradebook') return true;
        if (num === 64 && target === 'reports') return true;
      }
    }

    return false;
  };

  const sectionStartIndices = React.useMemo(() => {
    const starts: number[] = [];
    let cursor = 2; // 0 = brand text, 1 = role card
    for (const sec of sections) {
      starts.push(cursor);
      cursor += 1 + sec.items.length; // 1 for section header + each link row
    }
    return { starts, total: cursor };
  }, [sections]);

  const rowStyle = (idx: number): React.CSSProperties =>
    ({ '--sb-row-idx': Math.min(idx, 15) } as React.CSSProperties);

  return (
    <aside
      className={`sidebar ${isSidebarCollapsed ? 'is-collapsed' : 'is-expanded'}`}
      data-collapsed={isSidebarCollapsed ? 'true' : 'false'}
      aria-label="Main navigation"
    >
      <a className="sb-brand cursor-pointer" href="#/home" title="Go to FCAI BSU Home">
        <FCAILogo size={40} />
        <div className="sb-brand-text" style={rowStyle(0)} aria-hidden={isSidebarCollapsed}>
          <b>FCAI BSU</b>
          <span>Computers &amp; AI · Beni Suef</span>
        </div>
      </a>

      <div className="sb-role-wrap" style={rowStyle(1)} aria-hidden={isSidebarCollapsed}>
        <div className="sb-role-inner">
          <div className="sb-role">
            <span className="dot"></span>
            <div style={{ minWidth: 0 }}>
              <b>{roleLabelMap[role]}</b>
              <div className="sb-role-sub">
                {isLoadingSemester
                  ? 'Loading active semester…'
                  : activeSemester
                  ? `${activeSemester.name} · ${activeSemester.academicYearName}`
                  : noActiveSemester
                  ? 'No Active Semester'
                  : 'Authenticated Session'}
              </div>
            </div>
          </div>
        </div>
      </div>

      <nav className="sb-nav">
        {sections.map((section, sIdx) => {
          const baseIdx = sectionStartIndices.starts[sIdx] ?? 2;
          return (
            <div key={section.section} className="sb-nav-group">
              <div className="sb-section" style={rowStyle(baseIdx)} aria-hidden={isSidebarCollapsed}>
                <span>{section.section}</span>
              </div>
              {section.items.map((item, iIdx) => {
                const fullPath = `#/${role}/${item.path}`;
                const isActive = checkIsActive(item.path);
                return (
                  <a
                    key={item.path}
                    href={fullPath}
                    className={`sb-link ${isActive ? 'active' : ''}`}
                    style={rowStyle(baseIdx + 1 + iIdx)}
                    title={item.label}
                  >
                    <Icon name={item.icon} />
                    <span className="sb-link-label" aria-hidden={isSidebarCollapsed}>
                      {item.label}
                    </span>
                    {item.live && (
                      <span className="sb-live-tag" data-no-translate="true" aria-hidden={isSidebarCollapsed}>
                        {liveLabel}
                      </span>
                    )}
                    {item.count !== undefined && (
                      <span className="count" aria-hidden={isSidebarCollapsed}>
                        {item.count}
                      </span>
                    )}
                  </a>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="sb-foot">
        <a
          className="sb-help"
          href="#/account-security"
          style={rowStyle(sectionStartIndices.total)}
          title="Account Security & Password"
        >
          <Icon name="shield" />
          <span className="sb-link-label" aria-hidden={isSidebarCollapsed}>
            Account security
          </span>
          <span className="sb-live-tag" data-no-translate="true" aria-hidden={isSidebarCollapsed}>
            {liveLabel}
          </span>
        </a>
      </div>
    </aside>
  );
};
