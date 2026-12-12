'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { currentDateText, getTabsForUser } from '@/lib/helpers';
import type { SchoolDB, SessionUser } from '@/types/school';
import { AcademicsTabProxy } from './AcademicsProxy';
import {
  AttendanceTab,
  MadrasaAttendanceTab,
  MyAttendanceTab,
  TeacherAttendanceTab,
} from './AttendanceTab';
import {
  HolidaysTab,
  HomeworkTab,
  LeaveTab,
  MyProfileTab,
  NoticesTab,
  ProfileRequestsTab,
  SettingsTab,
} from './CommunityTab';
import { DashboardTab } from './DashboardTab';
import { DailyAttendanceHistoryTab } from './DailyAttendanceHistoryTab';
import { ComplaintsTab } from './ComplaintsTab';
import { FeesTab } from './FeesTab';
import { QrScannerTab } from './QrScannerTab';
import { ReceiptsTab } from './ReceiptsTab';
import { StudentsTab } from './StudentsTab';
import {
  ClassesTab,
  ClassesTimetableReadOnly,
  MyTimetableTab,
  TeachersTab,
} from './TeachersAndClassesTab';

interface AppShellProps {
  db: SchoolDB;
  me: SessionUser;
  saving: boolean;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

export function AppShell({ db, me, saving, onUpdateDB, onLogout, onToast }: AppShellProps) {
  const tabs = getTabsForUser(me.role, me.portal);
  const [activeTab, setActiveTab] = useState<string>(tabs[0] || 'Dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewStudentId, setViewStudentId] = useState<string | null>(null);
  const [regPreselectCls, setRegPreselectCls] = useState<string>('');
  const [attPreselect, setAttPreselect] = useState<{
    cls?: string;
    date?: string;
    per?: string;
    edit?: boolean;
  }>({});
  const [madrasaAttPreselect, setMadrasaAttPreselect] = useState<{
    cls?: string;
    date?: string;
    edit?: boolean;
  }>({});
  const [collegeDarkMode, setCollegeDarkMode] = useState(false);

  useEffect(() => {
    if (me.portal !== 'college') return;
    let isDark = db.settings.theme === 'dark';
    try {
      const saved = window.localStorage.getItem('college-dark-mode');
      if (saved === '1') isDark = true;
      else if (saved === '0') isDark = false;
    } catch {
      // Ignore storage errors
    }
    setCollegeDarkMode(isDark);
  }, [me.portal, db.settings.theme]);

  function toggleCollegeDarkMode() {
    const next = !collegeDarkMode;
    setCollegeDarkMode(next);
    try {
      window.localStorage.setItem('college-dark-mode', next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    const fallbackTheme =
      db.settings.theme && db.settings.theme !== 'dark' ? db.settings.theme : 'soft';
    document.documentElement.setAttribute('data-theme', next ? 'dark' : fallbackTheme);
  }

  const resolvedTab = tabs.includes(activeTab) ? activeTab : tabs[0];
  const institutionName = db.settings.name || 'Markazul Hidaya Kottampadi';
  const logoSrc = db.settings.logo || '/images/logo.png';

  const avatarPhoto =
    me.role === 'student'
      ? db.students.find((x) => x.id === me.id)?.photo
      : me.role === 'teacher'
        ? db.teachers.find((x) => x.id === me.id)?.photo
        : db.settings.adminPhoto;

  const theme =
    me.portal === 'college' && collegeDarkMode ? 'dark' : db.settings.theme || 'soft';
  const overlay =
    theme === 'light' ? 'rgba(244,247,251,.88)' : 'rgba(10,24,44,.78)';
  const appStyle: CSSProperties = db.settings.appBg
    ? {
        background: `linear-gradient(${overlay}, ${overlay}), url(${db.settings.appBg}) center/cover fixed`,
      }
    : db.settings.appColor
      ? { background: db.settings.appColor }
      : {};

  function handleSelectTab(tab: string) {
    setActiveTab(tab);
    setViewStudentId(null);
    setRegPreselectCls('');
    setAttPreselect({});
    setMadrasaAttPreselect({});
    setMenuOpen(false);
    if (tab === 'Dashboard' || tab === 'My dashboard') {
      window.scrollTo(0, 0);
    }
  }

  function handleRegisterStudent(cls: string, targetPortal: 'school' | 'madrasa') {
    setRegPreselectCls(cls);
    setViewStudentId(null);
    setMenuOpen(false);
    setActiveTab(targetPortal === 'madrasa' ? 'Madrasa Students' : 'Students');
    window.scrollTo(0, 0);
  }

  function handleViewStudentProfile(sid: string) {
    setViewStudentId(sid);
    setActiveTab('Students');
    setMenuOpen(false);
  }

  function handleGoAttendance(cls: string, date: string, per: string) {
    setAttPreselect({ cls, date, per });
    setActiveTab('Attendance');
    setViewStudentId(null);
    window.scrollTo(0, 0);
  }

  function handleUpdateAttendanceFromHistory(
    cls: string,
    date: string,
    portal: 'school' | 'madrasa'
  ) {
    if (portal === 'madrasa') {
      setMadrasaAttPreselect({ cls, date, edit: true });
      setActiveTab('Madrasa Attendance');
    } else {
      setAttPreselect({ cls, date, edit: true });
      setActiveTab('Attendance');
    }
    setViewStudentId(null);
    window.scrollTo(0, 0);
  }

  function renderPage() {
    switch (resolvedTab) {
      case 'Dashboard':
      case 'My dashboard':
        return (
          <DashboardTab
            key="all"
            initialStream="all"
            db={db}
            me={me}
            onNavigateTab={handleSelectTab}
            onRegisterStudent={me.role === 'admin' ? handleRegisterStudent : undefined}
          />
        );
      case 'PUC':
        return (
          <DashboardTab
            key="puc"
            initialStream="puc"
            db={db}
            me={me}
            onNavigateTab={handleSelectTab}
            onRegisterStudent={me.role === 'admin' ? handleRegisterStudent : undefined}
          />
        );
      case 'DEGREE':
        return (
          <DashboardTab
            key="degree"
            initialStream="degree"
            db={db}
            me={me}
            onNavigateTab={handleSelectTab}
            onRegisterStudent={me.role === 'admin' ? handleRegisterStudent : undefined}
          />
        );
      case 'Students':
        return (
          <StudentsTab
            key="school-students"
            db={db}
            me={me}
            initialCls={regPreselectCls}
            viewStudentId={viewStudentId}
            onSelectStudent={setViewStudentId}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
          />
        );
      case 'Madrasa Students':
        return (
          <StudentsTab
            key="madrasa-students"
            portal="madrasa"
            db={db}
            me={me}
            initialCls={regPreselectCls}
            viewStudentId={viewStudentId}
            onSelectStudent={setViewStudentId}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
          />
        );
      case 'Teachers':
        return <TeachersTab db={db} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Madrasa Teachers':
        return <TeachersTab db={db} portal="madrasa" onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Classes':
        return <ClassesTab key="school-classes" db={db} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Madrasa Classes':
        return (
          <ClassesTab
            key="madrasa-classes"
            portal="madrasa"
            db={db}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
          />
        );
      case 'Classes and timetable':
        return <ClassesTimetableReadOnly db={db} me={me} />;
      case 'My timetable':
        return <MyTimetableTab db={db} me={me} onGoAttendance={handleGoAttendance} />;
      case 'Attendance':
        return (
          <AttendanceTab
            db={db}
            me={me}
            initialCls={attPreselect.cls}
            initialDate={attPreselect.date}
            initialPer={attPreselect.per}
            initialEdit={attPreselect.edit}
            onViewStudentProfile={handleViewStudentProfile}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
            onAfterSave={() => handleSelectTab(tabs[0])}
          />
        );
      case 'Madrasa Attendance':
        return (
          <MadrasaAttendanceTab
            db={db}
            me={me}
            initialCls={madrasaAttPreselect.cls}
            initialDate={madrasaAttPreselect.date}
            initialEdit={madrasaAttPreselect.edit}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
            onAfterSave={() => handleSelectTab(tabs[0])}
          />
        );
      case 'Daily Attendance History & Update':
        return (
          <DailyAttendanceHistoryTab
            db={db}
            me={me}
            onUpdateAttendance={handleUpdateAttendanceFromHistory}
            onToast={onToast}
          />
        );
      case 'Teacher Attendance':
        return <TeacherAttendanceTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'My attendance':
        return <MyAttendanceTab db={db} me={me} />;
      case 'Fees':
        return <FeesTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Receipts':
        return <ReceiptsTab db={db} me={me} onToast={onToast} />;
      case 'Rankings':
        return (
          <AcademicsTabProxy
            mode="rankings"
            db={db}
            me={me}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
          />
        );
      case 'Marks':
        return (
          <AcademicsTabProxy
            mode="marks"
            db={db}
            me={me}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
          />
        );
      case 'Madrasa Marks':
        return (
          <AcademicsTabProxy
            mode="madrasa-marks"
            db={db}
            me={me}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
          />
        );
      case 'Notices':
        return <NoticesTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Leave':
        return <LeaveTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Holidays':
        return <HolidaysTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Profile Requests':
        return <ProfileRequestsTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'My profile':
        return <MyProfileTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Homework':
        return <HomeworkTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'Complaint Box':
        return <ComplaintsTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      case 'QR Code & Scanner':
        return <QrScannerTab db={db} portal={me.portal} onToast={onToast} />;
      case 'Settings':
        return <SettingsTab db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />;
      default:
        return <DashboardTab db={db} me={me} onNavigateTab={handleSelectTab} />;
    }
  }

  return (
    <main
      id="app"
      className={`adm${me.portal === 'college' ? ' adm-college' : ''}${menuOpen ? ' menu-open' : ''}`}
      style={appStyle}
      onClick={(e) => {
        if (!menuOpen) return;
        const target = e.target as HTMLElement;
        if (target.closest('#nav') || target.closest('#menu-toggle')) return;
        setMenuOpen(false);
      }}
    >
      <aside className={`nav${menuOpen ? ' open' : ''}`} id="nav">
        <div className="brand">
          <img
            src={logoSrc}
            alt=""
            style={
              me.portal === 'college'
                ? {
                    height: 36,
                    width: 'auto',
                    maxWidth: 120,
                    flexShrink: 0,
                    objectFit: 'contain',
                    borderRadius: 0,
                    background: 'transparent',
                    padding: 0,
                  }
                : {
                    height: 34,
                    width: 34,
                    minWidth: 34,
                    flexShrink: 0,
                    aspectRatio: '1 / 1',
                    objectFit: 'cover',
                    borderRadius: '50%',
                    background: '#fff',
                    padding: 2,
                  }
            }
          />
          <span>{institutionName}</span>
        </div>
        <div id="tabs" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              className={`nv${tab === resolvedTab ? ' on' : ''}`}
              onClick={() => handleSelectTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <button type="button" className="out" onClick={onLogout}>
          Logout
        </button>
      </aside>

      <section className="amain">
        <div className="ahead">
          <button
            type="button"
            className="dots"
            id="menu-toggle"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-controls="nav"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M3 6h18M3 12h18M3 18h18"
                fill="none"
                stroke="#000000"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <div
            className={me.portal === 'college' ? 'app-brand app-brand-college' : 'app-brand'}
            id="app-brand"
            aria-label="Institution logo and name"
          >
            <img src={logoSrc} alt="" />
            <span>{institutionName}</span>
          </div>
          <span id="who">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <span className="av" style={{ width: 38, height: 38, fontSize: '1rem' }}>
                {avatarPhoto ? <img src={avatarPhoto} alt="" /> : me.name.charAt(0)}
              </span>
              {me.name} · {me.role === 'teacher' ? 'Teacher' : me.role}
            </span>
          </span>
          {me.portal === 'college' && (
            <button
              type="button"
              className={`theme-toggle${collegeDarkMode ? ' on' : ''}`}
              onClick={toggleCollegeDarkMode}
              aria-pressed={collegeDarkMode}
              title={collegeDarkMode ? 'Turn Dark Mode off' : 'Turn Dark Mode on'}
            >
              <span aria-hidden="true">{collegeDarkMode ? '🌙' : '☀️'}</span>
              <span>{collegeDarkMode ? 'Dark: ON' : 'Dark: OFF'}</span>
            </button>
          )}
        </div>

        <div id="content">
          <div className="demo" data-current-date="1" style={{ marginBottom: 12 }}>
            <b>Today:</b> {currentDateText()}
          </div>
          <div className="printbar">
            <button type="button" className="b print-all" onClick={() => window.print()}>
              Print All / Save as PDF
            </button>
            <span className="sync-badge">
              {saving ? 'Saving to MongoDB...' : 'Connected to MongoDB'}
            </span>
          </div>
          {renderPage()}
        </div>
      </section>
    </main>
  );
}
