'use client';

import { useState, type FormEvent } from 'react';
import type { ComplaintItem, SchoolDB, SessionUser } from '@/types/school';
import { teacherAssignedClasses, todayISO, uid } from '@/lib/helpers';

interface DashboardTabProps {
  db: SchoolDB;
  me: SessionUser;
  onNavigateTab: (tab: string) => void;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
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

function ComplaintBoxSection({
  db,
  me,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  me: SessionUser;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const complaints = (db.complaints || []) as ComplaintItem[];
  const visible =
    me.role === 'admin'
      ? complaints.slice().reverse()
      : complaints.filter((c) => c.uid === me.id).slice().reverse();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanMsg = message.trim();
    if (!cleanMsg) {
      onToast('Enter complaint details');
      return;
    }
    const item: ComplaintItem = {
      id: uid(),
      uid: me.id || '',
      name: me.name || 'User',
      role: me.role,
      subject: subject.trim() || 'Complaint',
      message: cleanMsg,
      date: todayISO(),
      status: 'Open',
    };
    await onUpdateDB((prev) => ({
      ...prev,
      complaints: [...(prev.complaints || []), item],
    }));
    setSubject('');
    setMessage('');
    onToast('Complaint submitted');
  }

  async function handleResolve(id: string) {
    if (me.role !== 'admin') return;
    await onUpdateDB((prev) => ({
      ...prev,
      complaints: (prev.complaints || []).map((c) =>
        c.id === id ? { ...c, status: 'Resolved', resolvedAt: todayISO() } : c
      ),
    }));
    onToast('Complaint marked resolved');
  }

  return (
    <>
      <h3>Complaint Box</h3>
      <form className="fm" onSubmit={handleSubmit}>
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject (optional)"
        />
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write your complaint or feedback"
          style={{ flex: '3 1 260px' }}
          required
        />
        <button className="b" type="submit">
          Submit Complaint
        </button>
      </form>
      {visible.length ? (
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Date</th>
                <th>From</th>
                <th>Subject</th>
                <th>Message</th>
                <th>Status</th>
                {me.role === 'admin' && <th />}
              </tr>
              {visible.map((c) => (
                <tr key={c.id}>
                  <td>{c.date || '-'}</td>
                  <td>
                    {c.name} ({c.role})
                  </td>
                  <td>{c.subject || 'Complaint'}</td>
                  <td>{c.message}</td>
                  <td>{c.status || 'Open'}</td>
                  {me.role === 'admin' && (
                    <td>
                      {c.status !== 'Resolved' ? (
                        <button type="button" className="b" onClick={() => void handleResolve(c.id)}>
                          Resolve
                        </button>
                      ) : (
                        <span className="mut">{c.resolvedAt || 'Resolved'}</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mut">No complaints submitted yet.</p>
      )}
    </>
  );
}

export function DashboardTab({ db, me, onNavigateTab, onUpdateDB, onToast }: DashboardTabProps) {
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
        <NoticesSummary db={db} />
        <ComplaintBoxSection db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />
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
        <ComplaintBoxSection db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />
      </>
    );
  }

  const classes = db.classes || [];
  const recent = activeStudents.slice().reverse().slice(0, 15);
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
      <ComplaintBoxSection db={db} me={me} onUpdateDB={onUpdateDB} onToast={onToast} />
    </>
  );
}
