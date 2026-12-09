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
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const complaints = (db.complaints || []) as ComplaintItem[];
  const visibleComplaints = complaints
    .filter((c) => {
      if (me.role === 'admin') return true;
      if (c.uid === me.id) return true;
      const targetCls = c.cls || 'All Classes';
      if (targetCls === 'All Classes') return true;
      if (me.role === 'student') {
        return Boolean(myStudent?.cls && targetCls === myStudent.cls);
      }
      if (me.role === 'teacher') {
        return teacherClasses.includes(targetCls);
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

    const clsValue =
      me.role === 'student'
        ? myStudent?.cls || 'All Classes'
        : selectedCls || 'All Classes';

    const item: ComplaintItem = {
      id: uid(),
      uid: me.id || '',
      name: me.name || 'User',
      role: me.role,
      cls: clsValue,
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
        Select a class (or All Classes) and submit a complaint or notice. Students in that class
        will see complaints posted for their class.
      </p>

      <form className="fm" onSubmit={handleSubmit}>
        <select
          value={selectedCls}
          onChange={(e) => setSelectedCls(e.target.value)}
          disabled={me.role === 'student'}
          aria-label="Class"
        >
          {me.role !== 'student' && <option value="All Classes">All Classes</option>}
          {classOptions.map((cls) => (
            <option key={cls} value={cls}>
              {cls}
            </option>
          ))}
          {me.role === 'student' && !classOptions.length && (
            <option value="All Classes">All Classes</option>
          )}
        </select>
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

      {visibleComplaints.length ? (
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Date</th>
                <th>Class</th>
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
                  <td>
                    {c.name} ({c.role})
                  </td>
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
