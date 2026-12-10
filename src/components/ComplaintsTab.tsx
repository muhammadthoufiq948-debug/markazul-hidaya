'use client';

import { useState, type FormEvent } from 'react';
import { teacherAssignedClasses, todayISO, uid } from '@/lib/helpers';
import type { ComplaintItem, SchoolDB, SessionUser } from '@/types/school';

interface ComplaintsTabProps {
  db: SchoolDB;
  me: SessionUser;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

export function ComplaintsTab({ db, me, onUpdateDB, onToast }: ComplaintsTabProps) {
  const activeStudents = (db.students || []).filter((s) => s.status !== 'Archived');
  const myStudent =
    me.role === 'student' ? (db.students || []).find((s) => s.id === me.id) : undefined;
  const teacherClasses = me.role === 'teacher' ? teacherAssignedClasses(db, me.id) : [];
  const classOptions =
    me.role === 'student'
      ? myStudent?.cls
        ? [myStudent.cls]
        : []
      : db.classes || [];

  const [selectedCls, setSelectedCls] = useState(
    me.role === 'student' ? myStudent?.cls || 'All Classes' : 'All Classes'
  );
  const [selectedSid, setSelectedSid] = useState(me.role === 'student' ? me.id : '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const studentOptions =
    me.role === 'student'
      ? []
      : activeStudents.filter((st) => {
          if (selectedCls !== 'All Classes' && st.cls !== selectedCls) return false;
          return true;
        });

  const resolvedSid =
    me.role === 'student'
      ? me.id
      : studentOptions.some((s) => s.id === selectedSid)
        ? selectedSid
        : '';

  const complaints = (db.complaints || []) as ComplaintItem[];
  const visibleComplaints = complaints
    .filter((c) => {
      if (me.role === 'admin') return true;
      if (c.uid === me.id) return true;
      if (me.role === 'student') {
        if (c.role === 'student') return false;
        if (c.sid) return c.sid === me.id;
        const targetCls = c.cls || 'All Classes';
        return targetCls === 'All Classes' || Boolean(myStudent?.cls && targetCls === myStudent.cls);
      }
      if (me.role === 'teacher') {
        const targetCls = c.cls || 'All Classes';
        return targetCls === 'All Classes' || teacherClasses.includes(targetCls);
      }
      return false;
    })
    .slice()
    .reverse();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanMsg = message.trim();
    if (!cleanMsg) {
      onToast('Enter complaint details');
      return;
    }

    const isStudent = me.role === 'student';
    const clsValue = isStudent ? 'All Classes' : selectedCls || 'All Classes';

    const targetStudent =
      !isStudent && resolvedSid ? activeStudents.find((s) => s.id === resolvedSid) : undefined;

    const item: ComplaintItem = {
      id: uid(),
      uid: me.id || '',
      name: isStudent ? 'Anonymous' : me.name || 'User',
      role: me.role,
      cls: targetStudent?.cls || clsValue,
      sid: targetStudent?.id || undefined,
      studentName: targetStudent?.name || undefined,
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
    onToast(isStudent ? 'Complaint submitted anonymously' : 'Complaint submitted');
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

  async function handleDelete(id: string) {
    if (me.role !== 'admin') return;
    await onUpdateDB((prev) => ({
      ...prev,
      complaints: (prev.complaints || []).filter((c) => c.id !== id),
    }));
    onToast('Complaint removed');
  }

  return (
    <>
      <h2 className="t">Complaint Box</h2>
      <p className="mut">
        {me.role === 'student'
          ? 'Submit a complaint or feedback anonymously — your name will not be visible. Complaints or notices posted for you or your class also appear below.'
          : 'Select a class and optionally a student, then submit a complaint or feedback. Targeted students (or all students in that class) will see it in their Complaint Box.'}
      </p>

      <form className="fm" onSubmit={handleSubmit}>
        {me.role !== 'student' && (
          <>
            <select
              value={selectedCls}
              onChange={(e) => {
                setSelectedCls(e.target.value);
                setSelectedSid('');
              }}
              aria-label="Class"
            >
              <option value="All Classes">All Classes</option>
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
            <select
              value={resolvedSid}
              onChange={(e) => setSelectedSid(e.target.value)}
              aria-label="Student name"
            >
              <option value="">All Students</option>
              {studentOptions.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                  {st.cls ? ` (${st.cls})` : ''}
                </option>
              ))}
            </select>
          </>
        )}
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject (optional)"
        />
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            me.role === 'student'
              ? 'Write your complaint anonymously'
              : 'Write your complaint or feedback'
          }
          style={{ flex: '3 1 260px' }}
          required
        />
        <button className="b" type="submit">
          {me.role === 'student' ? 'Submit Anonymously' : 'Submit Complaint'}
        </button>
      </form>

      {visibleComplaints.length ? (
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Date</th>
                <th>Class</th>
                <th>Student</th>
                <th>From</th>
                <th>Subject</th>
                <th>Message</th>
                <th>Status</th>
                {me.role === 'admin' && <th />}
              </tr>
              {visibleComplaints.map((c) => (
                <tr key={c.id}>
                  <td>{c.date || '-'}</td>
                  <td>{c.cls || 'All Classes'}</td>
                  <td>{c.studentName || (c.role === 'student' ? 'Anonymous' : 'All Students')}</td>
                  <td>{c.role === 'student' ? 'Anonymous (student)' : `${c.name} (${c.role})`}</td>
                  <td>{c.subject || 'Complaint'}</td>
                  <td>{c.message}</td>
                  <td>{c.status || 'Open'}</td>
                  {me.role === 'admin' && (
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {c.status !== 'Resolved' ? (
                        <button type="button" className="b" onClick={() => void handleResolve(c.id)}>
                          Resolve
                        </button>
                      ) : (
                        <span className="mut">{c.resolvedAt || 'Resolved'}</span>
                      )}{' '}
                      <button type="button" className="x" onClick={() => void handleDelete(c.id)}>
                        Delete
                      </button>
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
