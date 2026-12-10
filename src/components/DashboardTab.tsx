'use client';

import { useState } from 'react';
import type { SchoolDB, SessionUser } from '@/types/school';
import { teacherAssignedClasses } from '@/lib/helpers';

function isPucClass(cls: string): boolean {
  return /^puc\b/i.test((cls || '').trim());
}

function isDegreeClass(cls: string): boolean {
  return /^(degree|b\.?\s*(a|com|ca|sc))\b/i.test((cls || '').trim());
}

interface DashboardTabProps {
  db: SchoolDB;
  me: SessionUser;
  initialStream?: 'all' | 'puc' | 'degree';
  onNavigateTab: (tab: string) => void;
  onRegisterStudent?: (cls: string, portal: 'school' | 'madrasa') => void;
}

function NoticesSummary({ db }: { db: SchoolDB }) {
  const notices = (db.notices || []).slice().reverse();
  return (
    <>
      <h3>Notices</h3>
      {notices.length ? (
        notices.map((n) => (
          <div key={n.id} className="stat" style={{ marginBottom: 10 }}>
            <b style={{ fontSize: '1.25rem' }}>{n.t}</b>
            <small>Published {n.date}</small>
            <p>{n.b}</p>
          </div>
        ))
      ) : (
        <p className="mut">No notices yet.</p>
      )}
    </>
  );
}

export function DashboardTab({
  db,
  me,
  initialStream = 'all',
  onNavigateTab,
  onRegisterStudent,
}: DashboardTabProps) {
  const [selectedCourse, setSelectedCourse] = useState<string>('ALL');
  const isCollege = me.portal === 'college';
  const activeStudents = (db.students || []).filter((st) => st.status !== 'Archived');

  if (me.role === 'student') {
    const st = (db.students || []).find((x) => x.id === me.id);
    if (!st) {
      return (
        <>
          <h2 className="t">My dashboard</h2>
          <p className="mut">Student account not found.</p>
        </>
      );
    }
    return (
      <>
        <h2 className="t">{st.name}</h2>
        <p className="mut">
          {st.cls || '-'} · Admission no. {st.adm || st.roll || '-'}
        </p>
        <div className="stats">
          <div className="stat">
            <b>{st.cls || '-'}</b>
            <small>My class</small>
          </div>
          <div className="stat">
            <b>{st.adm || st.roll || '-'}</b>
            <small>Admission number</small>
          </div>
        </div>
        <h3>My details</h3>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Information</th>
                <th>Details</th>
              </tr>
              <tr>
                <td>Name</td>
                <td>{st.name || '-'}</td>
              </tr>
              <tr>
                <td>Class</td>
                <td>{st.cls || '-'}</td>
              </tr>
              <tr>
                <td>Admission no.</td>
                <td>{st.adm || st.roll || '-'}</td>
              </tr>
              <tr>
                <td>Phone</td>
                <td>{st.phone || '-'}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <h3>Complaint Box</h3>
        <div className="stat" style={{ marginBottom: 14 }}>
          <p style={{ margin: '0 0 10px' }}>
            Submit a complaint or feedback anonymously — your name will not be visible.
          </p>
          <button type="button" className="b" onClick={() => onNavigateTab('Complaint Box')}>
            Submit Complaint
          </button>
        </div>
        <NoticesSummary db={db} />
      </>
    );
  }

  if (me.role === 'teacher') {
    const schoolAssigned = teacherAssignedClasses(db, me.id);
    const teacherRec = (db.teachers || []).find((t) => t.id === me.id);
    const madrasaSet = new Set<string>(
      Object.keys(db.madrasaClassTeachers || {}).filter(
        (c) => db.madrasaClassTeachers?.[c] === me.id
      )
    );
    if (teacherRec?.madrasaClass) madrasaSet.add(teacherRec.madrasaClass);
    (teacherRec?.madrasaClasses || []).forEach((c) => {
      if (c) madrasaSet.add(c);
    });
    const madrasaAssigned = (db.madrasaClasses || []).filter((c) => madrasaSet.has(c));

    const ownStudents = activeStudents.filter(
      (st) => schoolAssigned.includes(st.cls) || madrasaAssigned.includes(st.madrasaCls || '')
    );
    const totalAssignedCount = schoolAssigned.length + madrasaAssigned.length;

    const classRows: Array<{
      key: string;
      cls: string;
      portal: 'School' | 'Madrasa';
      count: number;
    }> = [
      ...schoolAssigned.map((cls) => ({
        key: `school-${cls}`,
        cls,
        portal: 'School' as const,
        count: activeStudents.filter((st) => st.cls === cls).length,
      })),
      ...madrasaAssigned.map((cls) => ({
        key: `madrasa-${cls}`,
        cls,
        portal: 'Madrasa' as const,
        count: activeStudents.filter((st) => st.madrasaCls === cls).length,
      })),
    ];

    return (
      <>
        <h2 className="t">Welcome, {me.name}</h2>
        <div className="stats">
          <div className="stat">
            <b>{ownStudents.length}</b>
            <small>Total students</small>
          </div>
          <div className="stat">
            <b>{totalAssignedCount}</b>
            <small>Assigned classes</small>
          </div>
        </div>
        <h3>Students by class</h3>
        {classRows.length ? (
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Class</th>
                  <th>Students</th>
                </tr>
                {classRows.map((row) => (
                  <tr key={row.key}>
                    <td>
                      {row.cls}
                      {row.portal === 'Madrasa' ? ' (Madrasa)' : ''}
                    </td>
                    <td>{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mut">No classes are assigned to you yet.</p>
        )}

        <h3>Student details</h3>
        {ownStudents.length ? (
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Admission no.</th>
                </tr>
                {ownStudents.slice(0, 15).map((st) => (
                  <tr key={st.id}>
                    <td>{st.name || '-'}</td>
                    <td>{st.madrasaCls || st.cls || '-'}</td>
                    <td>{st.adm || st.roll || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mut">No students are assigned to your classes.</p>
        )}
        <div className="fm">
          {schoolAssigned.length > 0 && (
            <button type="button" className="b" onClick={() => onNavigateTab('Students')}>
              View students
            </button>
          )}
          {madrasaAssigned.length > 0 && (
            <button type="button" className="b" onClick={() => onNavigateTab('Madrasa Attendance')}>
              Madrasa Attendance
            </button>
          )}
          <button
            type="button"
            className="b"
            onClick={() => onNavigateTab('Daily Attendance History & Update')}
          >
            Daily Attendance History &amp; Update
          </button>
          <button type="button" className="b" onClick={() => onNavigateTab('My timetable')}>
            My timetable
          </button>
        </div>
        <NoticesSummary db={db} />
      </>
    );
  }

  const classes = db.classes || [];
  const streamFilter =
    isCollege && initialStream === 'puc'
      ? isPucClass
      : isCollege && initialStream === 'degree'
        ? isDegreeClass
        : null;

  const streamClasses = streamFilter ? classes.filter(streamFilter) : classes;
  const activeCourse =
    selectedCourse !== 'ALL' && streamClasses.includes(selectedCourse) ? selectedCourse : 'ALL';
  const visibleClasses =
    activeCourse === 'ALL' ? streamClasses : streamClasses.filter((c) => c === activeCourse);
  const visibleStudents = visibleClasses.length
    ? activeStudents.filter((st) => visibleClasses.includes(st.cls))
    : streamFilter
      ? []
      : activeStudents;
  const recent = visibleStudents.slice().reverse().slice(0, 15);
  const heading =
    isCollege && initialStream === 'puc'
      ? 'PUC Dashboard'
      : isCollege && initialStream === 'degree'
        ? 'DEGREE Dashboard'
        : 'Dashboard';

  const shortCourseLabel = (cls: string) =>
    cls.replace(/^(PUC|DEGREE)\s*-\s*/i, '').trim() || cls;

  return (
    <>
      <h2 className="t">{heading}</h2>
      {streamFilter && streamClasses.length > 0 && (
        <div className="fm" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={activeCourse === 'ALL' ? 'b' : 'out'}
            onClick={() => setSelectedCourse('ALL')}
          >
            All ({initialStream === 'puc' ? 'PUC' : 'DEGREE'})
          </button>
          {streamClasses.map((cls) => (
            <button
              key={cls}
              type="button"
              className={activeCourse === cls ? 'b' : 'out'}
              onClick={() => setSelectedCourse(cls)}
            >
              {shortCourseLabel(cls)}
            </button>
          ))}
        </div>
      )}
      <div className="stats">
        {streamFilter && activeCourse === 'ALL' ? (
          streamClasses.map((cls) => (
            <div key={cls} className="stat">
              <b>{activeStudents.filter((st) => st.cls === cls).length}</b>
              <small>{shortCourseLabel(cls)} students</small>
            </div>
          ))
        ) : (
          <>
            <div className="stat">
              <b>{visibleStudents.length}</b>
              <small>Total students</small>
            </div>
            <div className="stat">
              <b>{visibleClasses.length}</b>
              <small>Total classes</small>
            </div>
            <div className="stat">
              <b>{(db.teachers || []).length}</b>
              <small>Total teachers</small>
            </div>
          </>
        )}
      </div>
      <h3>Students by class</h3>
      {visibleClasses.length ? (
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Class</th>
                <th>Students</th>
                {onRegisterStudent && <th>Action</th>}
              </tr>
              {visibleClasses.map((cls) => (
                <tr key={cls}>
                  <td>{cls}</td>
                  <td>{visibleStudents.filter((st) => st.cls === cls).length}</td>
                  {onRegisterStudent && (
                    <td>
                      <button
                        type="button"
                        className="b"
                        onClick={() => onRegisterStudent(cls, 'school')}
                      >
                        Register student
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mut">No classes created yet.</p>
      )}
      {!isCollege && (
        <>
          <h3>Madrasa students by class</h3>
          {(db.madrasaClasses || []).length ? (
            <div className="tw">
              <table>
                <tbody>
                  <tr>
                    <th>Madrasa Class</th>
                    <th>Students</th>
                    {onRegisterStudent && <th>Action</th>}
                  </tr>
                  {(db.madrasaClasses || []).map((cls) => (
                    <tr key={cls}>
                      <td>{cls}</td>
                      <td>{activeStudents.filter((st) => st.madrasaCls === cls).length}</td>
                      {onRegisterStudent && (
                        <td>
                          <button
                            type="button"
                            className="b"
                            onClick={() => onRegisterStudent(cls, 'madrasa')}
                          >
                            Register student
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mut">
              No Madrasa classes created yet.{' '}
              <button
                type="button"
                className="link"
                onClick={() => onNavigateTab('Madrasa Classes')}
              >
                Add Madrasa classes
              </button>
            </p>
          )}
        </>
      )}
      <h3>Student details</h3>
      {recent.length ? (
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Student</th>
                <th>Class</th>
                <th>Admission no.</th>
              </tr>
              {recent.map((st) => (
                <tr key={st.id}>
                  <td>{st.name || '-'}</td>
                  <td>{st.cls || '-'}</td>
                  <td>{st.adm || st.roll || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mut">No students registered yet.</p>
      )}
      <div className="fm">
        <button type="button" className="b" onClick={() => onNavigateTab('Students')}>
          Manage students
        </button>
        <button type="button" className="b" onClick={() => onNavigateTab('Classes and timetable')}>
          Manage classes
        </button>
        {!isCollege && (
          <>
            <button type="button" className="b" onClick={() => onNavigateTab('Madrasa Students')}>
              Manage Madrasa students
            </button>
            <button type="button" className="b" onClick={() => onNavigateTab('Madrasa Classes')}>
              Manage Madrasa classes
            </button>
          </>
        )}
      </div>
      <NoticesSummary db={db} />
    </>
  );
}
