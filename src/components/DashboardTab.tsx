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
}: DashboardTabProps) {
  const [collegeStream, setCollegeStream] = useState<'all' | 'puc' | 'degree'>(initialStream);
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
    const assigned = teacherAssignedClasses(db, me.id);
    const ownStudents = activeStudents.filter((st) => assigned.includes(st.cls));
    return (
      <>
        <h2 className="t">Welcome, {me.name}</h2>
        <div className="stats">
          <div className="stat">
            <b>{ownStudents.length}</b>
            <small>Total students</small>
          </div>
          <div className="stat">
            <b>{assigned.length}</b>
            <small>Assigned classes</small>
          </div>
        </div>
        <h3>Students by class</h3>
        {assigned.length ? (
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Class</th>
                  <th>Students</th>
                </tr>
                {assigned.map((cls) => (
                  <tr key={cls}>
                    <td>{cls}</td>
                    <td>{activeStudents.filter((st) => st.cls === cls).length}</td>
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
                    <td>{st.cls || '-'}</td>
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
          <button type="button" className="b" onClick={() => onNavigateTab('Students')}>
            View students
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
  const pucClasses = classes.filter(isPucClass);
  const degreeClasses = classes.filter(isDegreeClass);
  const pucStudents = activeStudents.filter((st) => isPucClass(st.cls));
  const degreeStudents = activeStudents.filter((st) => isDegreeClass(st.cls));
  const recent = activeStudents.slice().reverse().slice(0, 15);

  if (isCollege) {
    const showPuc = collegeStream === 'all' || collegeStream === 'puc';
    const showDegree = collegeStream === 'all' || collegeStream === 'degree';

    const renderStreamSection = (
      title: string,
      streamClasses: string[],
      streamStudents: typeof activeStudents
    ) => {
      const streamRecent = streamStudents.slice().reverse().slice(0, 15);
      return (
        <section style={{ marginBottom: 24 }}>
          <h3>{title} Dashboard</h3>
          <div className="stats">
            <div className="stat">
              <b>{streamStudents.length}</b>
              <small>{title} students</small>
            </div>
            <div className="stat">
              <b>{streamClasses.length}</b>
              <small>{title} classes</small>
            </div>
          </div>
          {streamClasses.length ? (
            <div className="tw">
              <table>
                <tbody>
                  <tr>
                    <th>Class</th>
                    <th>Students</th>
                  </tr>
                  {streamClasses.map((cls) => (
                    <tr key={cls}>
                      <td>{cls}</td>
                      <td>{streamStudents.filter((st) => st.cls === cls).length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mut">No {title} classes created yet.</p>
          )}
          {streamRecent.length ? (
            <div className="tw" style={{ marginTop: 12 }}>
              <table>
                <tbody>
                  <tr>
                    <th>Student</th>
                    <th>Class</th>
                    <th>Admission no.</th>
                  </tr>
                  {streamRecent.map((st) => (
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
            <p className="mut">No {title} students registered yet.</p>
          )}
        </section>
      );
    };

    return (
      <>
        <h2 className="t">College Dashboard</h2>
        <div className="fm" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={collegeStream === 'all' ? 'b' : 'out'}
            onClick={() => setCollegeStream('all')}
          >
            All (PUC &amp; Degree)
          </button>
          <button
            type="button"
            className={collegeStream === 'puc' ? 'b' : 'out'}
            onClick={() => setCollegeStream('puc')}
          >
            PUC
          </button>
          <button
            type="button"
            className={collegeStream === 'degree' ? 'b' : 'out'}
            onClick={() => setCollegeStream('degree')}
          >
            DEGREE
          </button>
        </div>

        <div className="stats">
          <div className="stat">
            <b>{pucStudents.length}</b>
            <small>Total PUC students</small>
          </div>
          <div className="stat">
            <b>{degreeStudents.length}</b>
            <small>Total Degree students</small>
          </div>
          <div className="stat">
            <b>{(db.teachers || []).length}</b>
            <small>Total teachers</small>
          </div>
        </div>

        {showPuc && renderStreamSection('PUC', pucClasses, pucStudents)}
        {showDegree && renderStreamSection('DEGREE', degreeClasses, degreeStudents)}

        <div className="fm">
          <button type="button" className="b" onClick={() => onNavigateTab('Students')}>
            Manage students
          </button>
          <button type="button" className="b" onClick={() => onNavigateTab('Classes and timetable')}>
            Manage classes
          </button>
        </div>
        <NoticesSummary db={db} />
      </>
    );
  }

  return (
    <>
      <h2 className="t">Dashboard</h2>
      <div className="stats">
        <div className="stat">
          <b>{activeStudents.length}</b>
          <small>Total students</small>
        </div>
        <div className="stat">
          <b>{classes.length}</b>
          <small>Total classes</small>
        </div>
        <div className="stat">
          <b>{(db.teachers || []).length}</b>
          <small>Total teachers</small>
        </div>
      </div>
      <h3>Students by class</h3>
      {classes.length ? (
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Class</th>
                <th>Students</th>
              </tr>
              {classes.map((cls) => (
                <tr key={cls}>
                  <td>{cls}</td>
                  <td>{activeStudents.filter((st) => st.cls === cls).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mut">No classes created yet.</p>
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
        <button type="button" className="b" onClick={() => onNavigateTab('Classes')}>
          Manage classes
        </button>
      </div>
      <NoticesSummary db={db} />
    </>
  );
}
