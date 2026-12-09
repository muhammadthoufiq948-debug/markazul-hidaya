'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  downloadDataURL,
  readFileAsDataURL,
  resizeImageToDataURL,
  safeDate,
  teacherAssignedClasses,
  todayISO,
  uid,
} from '@/lib/helpers';
import { buildTeacherSubmissionReceiptHTML, openHtmlWindow } from '@/lib/printables';
import type {
  HomeworkItem,
  ProfileRequest,
  SchoolDB,
  SessionUser,
  TeacherSubmission,
  TeacherSubmissionTask,
} from '@/types/school';

interface CommonProps {
  db: SchoolDB;
  me: SessionUser;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

export function NoticesTab({ db, me, onUpdateDB, onToast }: CommonProps) {
  const isAdmin = me.role === 'admin';
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    await onUpdateDB((prev) => ({
      ...prev,
      notices: [...prev.notices, { id: uid(), t: title.trim(), b: body.trim(), date: todayISO() }],
    }));
    setTitle('');
    setBody('');
    onToast('Notice published');
  }

  async function handleDelete(id: string) {
    await onUpdateDB((prev) => ({
      ...prev,
      notices: prev.notices.filter((n) => n.id !== id),
    }));
  }

  return (
    <>
      <h2 className="t">Notice board</h2>
      {isAdmin && (
        <form className="fm" onSubmit={handlePublish}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            required
          />
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Details"
            required
            style={{ flex: '3 1 260px' }}
          />
          <button className="b">Publish</button>
        </form>
      )}
      {db.notices.length ? (
        db.notices
          .slice()
          .reverse()
          .map((n) => (
            <div key={n.id} className="stat" style={{ marginBottom: 10 }}>
              <b style={{ fontSize: '1.25rem' }}>{n.t}</b>
              <small>Published {n.date}</small>
              <p>{n.b}</p>
              {isAdmin && (
                <button type="button" className="x" onClick={() => handleDelete(n.id)}>
                  Delete
                </button>
              )}
            </div>
          ))
      ) : (
        <p className="mut">No notices yet.</p>
      )}
    </>
  );
}

export function LeaveTab({ db, me, onUpdateDB, onToast }: CommonProps) {
  const isAdmin = me.role === 'admin';
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');

  const items = isAdmin ? db.leaves : db.leaves.filter((l) => l.uid === me.id);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (to < from) {
      onToast('End date is before start date');
      return;
    }
    await onUpdateDB((prev) => ({
      ...prev,
      leaves: [
        ...prev.leaves,
        { id: uid(), uid: me.id, name: me.name, role: me.role, from, to, r: reason.trim(), st: 'Pending' },
      ],
    }));
    setFrom('');
    setTo('');
    setReason('');
    onToast('Leave request sent');
  }

  async function handleAction(id: string, status: 'Approved' | 'Rejected') {
    await onUpdateDB((prev) => ({
      ...prev,
      leaves: prev.leaves.map((l) => (l.id === id ? { ...l, st: status } : l)),
    }));
    onToast(`Leave ${status.toLowerCase()}`);
  }

  return (
    <>
      <h2 className="t">Leave</h2>
      {!isAdmin && (
        <form className="fm" onSubmit={handleSubmit}>
          <div style={{ flex: '1 1 170px' }}>
            <small className="mut">From date</small>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </div>
          <div style={{ flex: '1 1 170px' }}>
            <small className="mut">To date</small>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} required />
          </div>
          <div style={{ flex: '1 1 170px' }}>
            <small className="mut">Reason</small>
            <input value={reason} onChange={(e) => setReason(e.target.value)} required />
          </div>
          <button className="b" style={{ alignSelf: 'end' }}>
            Request leave
          </button>
        </form>
      )}
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Name</th>
              <th>From</th>
              <th>To</th>
              <th>Reason</th>
              <th>Status</th>
              <th />
            </tr>
            {items.length ? (
              items
                .slice()
                .reverse()
                .map((l) => (
                  <tr key={l.id}>
                    <td>{l.name}</td>
                    <td>{safeDate(l.from)}</td>
                    <td>{safeDate(l.to)}</td>
                    <td>{l.r}</td>
                    <td>{l.st}</td>
                    <td>
                      {isAdmin && l.st === 'Pending' && (
                        <>
                          <button
                            type="button"
                            className="b"
                            onClick={() => handleAction(l.id, 'Approved')}
                          >
                            Approve
                          </button>{' '}
                          <button
                            type="button"
                            className="x"
                            onClick={() => handleAction(l.id, 'Rejected')}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
            ) : (
              <tr>
                <td colSpan={6} className="mut">
                  Nothing here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function HolidaysTab({ db, me, onUpdateDB, onToast }: CommonProps) {
  const isAdmin = me.role === 'admin';
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');

  const list = (db.hol || []).slice().sort((a, b) => (a.from < b.from ? 1 : -1));

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const endDate = to || from;
    if (endDate < from) {
      onToast('End date is before start date');
      return;
    }
    await onUpdateDB((prev) => ({
      ...prev,
      hol: [...prev.hol, { id: uid(), from, to: endDate, r: reason.trim() }],
    }));
    setFrom('');
    setTo('');
    setReason('');
    onToast('Holiday added');
  }

  async function handleDelete(id: string) {
    await onUpdateDB((prev) => ({
      ...prev,
      hol: prev.hol.filter((h) => h.id !== id),
    }));
  }

  if (!isAdmin) {
    return (
      <>
        <h2 className="t">Holidays</h2>
        <p className="mut">Published school holidays. The date is shown in English.</p>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>From</th>
                <th>To</th>
                <th>Reason</th>
              </tr>
              {list.length ? (
                list.map((h) => (
                  <tr key={h.id}>
                    <td>{safeDate(h.from)}</td>
                    <td>{safeDate(h.to || h.from)}</td>
                    <td>{h.r}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="mut">
                    Nothing here yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  return (
    <>
      <h2 className="t">Holidays</h2>
      <p className="mut">
        Mark a day or a range as a holiday. Teachers and students will see it, and attendance is closed on those days.
      </p>
      <form className="fm" onSubmit={handleAdd}>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">From date</small>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">To date (optional)</small>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Reason</small>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            placeholder="e.g. Eid, exam break"
          />
        </div>
        <button className="b" style={{ alignSelf: 'end' }}>
          Mark as holiday
        </button>
      </form>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>From</th>
              <th>To</th>
              <th>Reason</th>
              <th />
            </tr>
            {list.length ? (
              list.map((h) => (
                <tr key={h.id}>
                  <td>{h.from}</td>
                  <td>{h.to}</td>
                  <td>{h.r}</td>
                  <td>
                    <button type="button" className="x" onClick={() => handleDelete(h.id)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="mut">
                  Nothing here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ProfileRequestsTab({ db, me, onUpdateDB, onToast }: CommonProps) {
  if (me.role !== 'admin') {
    return (
      <>
        <h2 className="t">Profile Requests</h2>
        <p className="mut">Only Admin can review profile changes.</p>
      </>
    );
  }

  const reqs = (db.profileRequests || []).slice().reverse();
  const pending = reqs.filter((r) => r.status === 'Pending').length;
  const labels: Record<string, string> = {
    name: 'Student name',
    phone: 'Phone',
    email: 'Email',
    address: 'Address',
    fatherName: 'Father name',
    fatherPhone: 'Father phone',
    motherName: 'Mother name',
    motherPhone: 'Mother phone',
  };

  async function handleReview(req: ProfileRequest, approve: boolean) {
    if (!approve) {
      await onUpdateDB((prev) => ({
        ...prev,
        profileRequests: prev.profileRequests.map((r) =>
          r.id === req.id
            ? {
                ...r,
                status: 'Rejected',
                reviewNote: 'Rejected by Admin',
                reviewedAt: new Date().toLocaleString('en-IN'),
              }
            : r
        ),
      }));
      onToast('Profile request rejected');
      return;
    }

    const st = db.students.find((x) => x.id === req.sid);
    if (!st) {
      onToast('Student record no longer exists');
      return;
    }
    const c = req.changes || {};
    if (c.phone && db.students.some((x) => x.id !== st.id && x.phone === c.phone)) {
      onToast('Cannot approve: phone number is already used');
      return;
    }
    if (
      c.email &&
      db.students.some((x) => x.id !== st.id && x.email && x.email.toLowerCase() === c.email.toLowerCase())
    ) {
      onToast('Cannot approve: email is already used');
      return;
    }

    await onUpdateDB((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === st.id ? { ...s, ...c } : s)),
      profileRequests: prev.profileRequests.map((r) =>
        r.id === req.id
          ? {
              ...r,
              status: 'Approved',
              reviewNote: 'Approved by Admin',
              reviewedAt: new Date().toLocaleString('en-IN'),
            }
          : r
      ),
    }));
    onToast('Student profile updated');
  }

  return (
    <>
      <h2 className="t">Student profile change requests</h2>
      <p className="mut">
        {pending} request(s) waiting for approval. Student details update only after you approve.
      </p>
      {reqs.length ? (
        reqs.map((r) => {
          const st = db.students.find((x) => x.id === r.sid);
          const keys = Object.keys(r.changes || {});
          return (
            <div key={r.id} className="tw" style={{ padding: 14, marginBottom: 16 }}>
              <h3>
                {st ? st.name : r.studentName || 'Student'} · {st ? st.cls : ''}
              </h3>
              <p className="mut">
                Submitted: {r.createdAt || '-'} · Status: <b>{r.status}</b>
              </p>
              <div className="tw">
                <table>
                  <tbody>
                    <tr>
                      <th>Field</th>
                      <th>Current value</th>
                      <th>Requested value</th>
                    </tr>
                    {keys.length ? (
                      keys.map((k) => (
                        <tr key={k}>
                          <td>{labels[k] || k}</td>
                          <td>{(st && (st as unknown as Record<string, string>)[k]) || '-'}</td>
                          <td>{r.changes[k] || '-'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="mut">
                          Nothing here yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div style={{ paddingTop: 12 }}>
                {r.status === 'Pending' && (
                  <>
                    <button type="button" className="b" onClick={() => handleReview(r, true)}>
                      Approve changes
                    </button>{' '}
                    <button type="button" className="x" onClick={() => handleReview(r, false)}>
                      Reject
                    </button>
                  </>
                )}
                {r.reviewNote && <p className="mut">{r.reviewNote}</p>}
              </div>
            </div>
          );
        })
      ) : (
        <p className="mut">No profile change requests yet.</p>
      )}
    </>
  );
}

export function MyProfileTab({ db, me, onUpdateDB, onToast }: CommonProps) {
  if (me.role !== 'student') {
    const teacher = me.role === 'teacher' ? db.teachers.find((x) => x.id === me.id) : null;
    const photo = teacher ? teacher.photo : db.settings.adminPhoto;

    async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const u = await resizeImageToDataURL(file, 160, 0.7);
        await onUpdateDB((prev) =>
          me.role === 'teacher'
            ? {
                ...prev,
                teachers: prev.teachers.map((t) => (t.id === me.id ? { ...t, photo: u } : t)),
              }
            : { ...prev, settings: { ...prev.settings, adminPhoto: u } }
        );
        onToast('Photo updated');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Could not update photo');
      }
    }

    return (
      <>
        <h2 className="t">My profile</h2>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14 }}>
          <span className="av" style={{ width: 96, height: 96, fontSize: '2.6rem' }}>
            {photo ? <img src={photo} alt="" /> : me.name.charAt(0)}
          </span>
          <div>
            <b>{me.name}</b>
            <br />
            <small className="mut">
              {me.role} · {teacher ? teacher.email : db.settings.adminEmail || 'admin@gmail.com'}
            </small>
          </div>
        </div>
        <div className="fm">
          <div style={{ flex: '1 1 260px' }}>
            <small className="mut">Add or change my photo</small>
            <input type="file" accept="image/*" onChange={handleAvatarChange} />
          </div>
        </div>
      </>
    );
  }

  const st = db.students.find((x) => x.id === me.id);
  if (!st) {
    return (
      <>
        <h2 className="t">My profile</h2>
        <p className="mut">Student profile not found.</p>
      </>
    );
  }

  const previous = (db.profileRequests || []).filter((r) => r.sid === st.id).slice().reverse()[0];

  async function handleStudentSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!st) return;
    const fd = new FormData(e.currentTarget);
    const keys = [
      'name',
      'phone',
      'email',
      'address',
      'fatherName',
      'fatherPhone',
      'motherName',
      'motherPhone',
    ] as const;
    const changes: Record<string, string> = {};
    keys.forEach((k) => {
      const v = String(fd.get(k) || '').trim();
      const current =
        (st as unknown as Record<string, string>)[k] ||
        (k === 'fatherName' ? st.guardian : k === 'fatherPhone' ? st.gphone : '') ||
        '';
      if (v !== String(current)) changes[k] = v;
    });

    if (!Object.keys(changes).length) {
      onToast('No profile changes entered');
      return;
    }
    if (changes.phone && db.students.some((x) => x.id !== st.id && x.phone === changes.phone)) {
      onToast('This phone number belongs to another student');
      return;
    }
    if (
      changes.email &&
      db.students.some((x) => x.id !== st.id && x.email && x.email.toLowerCase() === changes.email.toLowerCase())
    ) {
      onToast('This email belongs to another student');
      return;
    }

    await onUpdateDB((prev) => {
      const pending = prev.profileRequests.find((r) => r.sid === st.id && r.status === 'Pending');
      if (pending) {
        return {
          ...prev,
          profileRequests: prev.profileRequests.map((r) =>
            r.id === pending.id
              ? {
                  ...r,
                  changes,
                  createdAt: new Date().toLocaleString('en-IN'),
                  reviewNote: 'Updated request submitted',
                }
              : r
          ),
        };
      }
      return {
        ...prev,
        profileRequests: [
          ...prev.profileRequests,
          {
            id: uid(),
            sid: st.id,
            studentName: st.name,
            changes,
            status: 'Pending',
            createdAt: new Date().toLocaleString('en-IN'),
            reviewNote: '',
          },
        ],
      };
    });
    onToast('Profile change request sent to Admin');
  }

  return (
    <>
      <h2 className="t">My profile</h2>
      <p className="mut">Your current details stay unchanged until the Admin approves your update request.</p>
      <div className="demo">
        <b>Current profile:</b> {st.name} · {st.cls || ''} · {st.phone || ''}
      </div>
      <form className="fm" onSubmit={handleStudentSubmit}>
        <div style={{ flex: '1 1 190px' }}>
          <small className="mut">Student name</small>
          <input name="name" defaultValue={st.name || ''} required />
        </div>
        <div style={{ flex: '1 1 190px' }}>
          <small className="mut">Phone number</small>
          <input name="phone" type="tel" defaultValue={st.phone || ''} required />
        </div>
        <div style={{ flex: '1 1 190px' }}>
          <small className="mut">Email</small>
          <input name="email" type="email" defaultValue={st.email || ''} />
        </div>
        <div style={{ flex: '1 1 190px' }}>
          <small className="mut">Address</small>
          <input name="address" defaultValue={st.address || ''} />
        </div>
        <div style={{ flex: '1 1 190px' }}>
          <small className="mut">Father name</small>
          <input name="fatherName" defaultValue={st.fatherName || st.guardian || ''} />
        </div>
        <div style={{ flex: '1 1 190px' }}>
          <small className="mut">Father phone</small>
          <input name="fatherPhone" type="tel" defaultValue={st.fatherPhone || st.gphone || ''} />
        </div>
        <div style={{ flex: '1 1 190px' }}>
          <small className="mut">Mother name</small>
          <input name="motherName" defaultValue={st.motherName || ''} />
        </div>
        <div style={{ flex: '1 1 190px' }}>
          <small className="mut">Mother phone</small>
          <input name="motherPhone" type="tel" defaultValue={st.motherPhone || ''} />
        </div>
        <button className="b">Send profile change request</button>
      </form>
      {previous && (
        <>
          <h3>Latest request status</h3>
          <div className="demo">
            Status: <b>{previous.status}</b>
            {previous.reviewNote ? ` · ${previous.reviewNote}` : ''}
            <br />
            <small>Submitted: {previous.createdAt || '-'}</small>
          </div>
        </>
      )}
    </>
  );
}

export function HomeworkTab({ db, me, onUpdateDB, onToast }: CommonProps) {
  const assignedClasses = me.role === 'admin' ? db.classes : me.role === 'teacher' ? teacherAssignedClasses(db, me.id) : [];

  const visibleHomework: HomeworkItem[] = (() => {
    if (me.role === 'admin') {
      return (db.homework || [])
        .slice()
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    }
    if (me.role === 'teacher') {
      return (db.homework || [])
        .filter((x) => assignedClasses.includes(x.cls))
        .slice()
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    }
    const st = db.students.find((x) => x.id === me.id);
    return st
      ? (db.homework || [])
          .filter((x) => x.cls === st.cls)
          .slice()
          .sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')))
      : [];
  })();

  function latestSubmission(hw: HomeworkItem, sid: string) {
    const subs = Array.isArray(hw.submissions) ? hw.submissions : [];
    for (let i = subs.length - 1; i >= 0; i--) {
      if (subs[i] && subs[i].sid === sid) return { item: subs[i], index: i };
    }
    return null;
  }

  function classStudents(cls: string) {
    if (me.role === 'admin') return db.students.filter((st) => st.status !== 'Archived' && st.cls === cls);
    if (me.role === 'teacher' && assignedClasses.includes(cls)) {
      return db.students.filter((st) => st.status !== 'Archived' && st.cls === cls);
    }
    return [];
  }

  async function handleAssignHomework(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const cls = String(fd.get('cls') || '');
    const subject = String(fd.get('subject') || '').trim();
    const title = String(fd.get('title') || '').trim();
    const dueDate = String(fd.get('dueDate') || '');
    const details = String(fd.get('details') || '').trim();

    if (!assignedClasses.includes(cls)) {
      onToast('You cannot assign homework to this class');
      return;
    }
    if (!title || !subject || !details || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      onToast('Complete all homework details');
      return;
    }

    const hw: HomeworkItem = {
      id: uid(),
      cls,
      title,
      subject,
      details,
      dueDate,
      by: me.name,
      byId: me.id,
      createdAt: new Date().toISOString(),
      submissions: [],
    };
    await onUpdateDB((prev) => ({ ...prev, homework: [...prev.homework, hw] }));
    form.reset();
    onToast('Homework assigned');
  }

  async function handleStudentSubmitHomework(e: FormEvent<HTMLFormElement>, hw: HomeworkItem) {
    e.preventDefault();
    const form = e.currentTarget;
    const st = db.students.find((x) => x.id === me.id);
    if (!st || hw.cls !== st.cls) {
      onToast('Homework not found for your class');
      return;
    }
    const input = form.elements.namedItem('workFile') as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      onToast('Choose a file to upload');
      return;
    }
    const note = String(new FormData(form).get('note') || '').trim();
    try {
      const fileData = await readFileAsDataURL(file, 1200 * 1024, '1.2 MB');
      await onUpdateDB((prev) => ({
        ...prev,
        homework: prev.homework.map((item) =>
          item.id === hw.id
            ? {
                ...item,
                submissions: [
                  ...(item.submissions || []),
                  {
                    sid: st.id,
                    studentName: st.name,
                    date: todayISO(),
                    fileName: file.name,
                    fileType: file.type || 'application/octet-stream',
                    fileData,
                    note,
                  },
                ],
              }
            : item
        ),
      }));
      form.reset();
      onToast('Homework uploaded successfully');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Homework upload failed');
    }
  }

  async function handleCreateTeacherTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const dueDate = String(fd.get('dueDate') || '');
    const details = String(fd.get('details') || '').trim();
    if (!title || !details || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      onToast('Complete the task details and due date');
      return;
    }
    const task: TeacherSubmissionTask = {
      id: uid(),
      title,
      dueDate,
      details,
      createdAt: new Date().toISOString(),
      createdBy: me.name,
    };
    await onUpdateDB((prev) => ({
      ...prev,
      teacherSubmissionTasks: [...prev.teacherSubmissionTasks, task],
    }));
    form.reset();
    onToast('Teacher submission task created');
  }

  async function handleSubmitTeacherTask(e: FormEvent<HTMLFormElement>, task: TeacherSubmissionTask) {
    e.preventDefault();
    const form = e.currentTarget;
    const note = String(new FormData(form).get('note') || '').trim();
    const input = form.elements.namedItem('attachment') as HTMLInputElement | null;
    const file = input?.files?.[0];
    let fileData: string | null = null;
    if (file) {
      try {
        fileData = await readFileAsDataURL(file, 1100 * 1024, '1.1 MB');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Could not save teacher submission');
        return;
      }
    }

    const receiptNo = `TSR-${todayISO().replace(/-/g, '')}-${uid().toUpperCase()}`;
    const item: TeacherSubmission = {
      id: uid(),
      taskId: task.id,
      teacherId: me.id,
      teacherName: me.name,
      date: todayISO(),
      createdAt: new Date().toISOString(),
      receiptNo,
      note,
      fileName: file ? file.name : '',
      fileType: file ? file.type : '',
      fileData,
    };

    await onUpdateDB((prev) => ({
      ...prev,
      teacherSubmissions: [...prev.teacherSubmissions, item],
    }));
    form.reset();
    onToast(`Submission saved. Receipt ${receiptNo}`);
  }

  function printTeacherReceipt(item: TeacherSubmission) {
    if (me.role !== 'admin' && item.teacherId !== me.id) {
      onToast('You can only print your own submission receipt');
      return;
    }
    const task = (db.teacherSubmissionTasks || []).find((t) => t.id === item.taskId);
    const html = buildTeacherSubmissionReceiptHTML(db, item, task);
    if (!openHtmlWindow(html, false)) {
      onToast('Please allow pop-ups to print the receipt');
    }
  }

  const activeTeachers = (db.teachers || []).filter((t) => t.status !== 'Archived');
  const latestTeacherSub = (taskId: string, teacherId: string) => {
    const list = (db.teacherSubmissions || []).filter(
      (x) => x.taskId === taskId && x.teacherId === teacherId
    );
    return list.length ? list[list.length - 1] : null;
  };
  const ownSubmissions = (db.teacherSubmissions || [])
    .filter((x) => me.role === 'admin' || x.teacherId === me.id)
    .slice()
    .reverse();

  return (
    <>
      <h2 className="t">Homework</h2>
      {(me.role === 'admin' || me.role === 'teacher') && (
        <>
          <h3>Assign Homework</h3>
          {assignedClasses.length ? (
            <form className="fm" onSubmit={handleAssignHomework}>
              <select name="cls" required>
                {assignedClasses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input name="subject" placeholder="Subject" required />
              <input name="title" placeholder="Homework title" required />
              <input name="dueDate" type="date" min={todayISO()} required />
              <textarea
                name="details"
                rows={3}
                placeholder="Homework instructions / questions"
                required
                style={{ flex: '3 1 280px' }}
              />
              <button className="b">Assign Homework</button>
            </form>
          ) : (
            <p className="mut">
              No classes are assigned to this teacher. Admin can assign homework to any class.
            </p>
          )}
        </>
      )}

      {visibleHomework.length ? (
        visibleHomework.map((hw) => {
          if (me.role === 'student') {
            const result = latestSubmission(hw, me.id);
            return (
              <div key={hw.id} className="stat" style={{ marginBottom: 14 }}>
                <h3 style={{ marginTop: 0 }}>{hw.title}</h3>
                <p>
                  <b>{hw.subject}</b> · {hw.cls}
                </p>
                <p>Due: {hw.dueDate || '-'}</p>
                <p>{hw.details || ''}</p>
                <div className="demo">
                  <b>
                    Status:{' '}
                    <span style={{ color: result ? 'var(--green)' : 'var(--red)', fontWeight: 700 }}>
                      {result ? 'SUBMITTED' : 'NOT SUBMITTED'}
                    </span>
                  </b>
                  <br />
                  {result ? (
                    <>
                      Submitted Date: {result.item.date || '-'}
                      <br />
                      File: {result.item.fileName || 'File submitted'}
                      {result.item.note && (
                        <>
                          <br />
                          Note: {result.item.note}
                        </>
                      )}
                    </>
                  ) : (
                    'Submission date: Not submitted yet'
                  )}
                </div>
                <form className="fm" onSubmit={(e) => handleStudentSubmitHomework(e, hw)}>
                  <input
                    type="file"
                    name="workFile"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                    required
                  />
                  <input name="note" placeholder="Note to teacher (optional)" />
                  <button className="b">{result ? 'Upload Again' : 'Upload Completed Homework'}</button>
                </form>
              </div>
            );
          }

          const roster = classStudents(hw.cls);
          const submittedCount = roster.filter((st) => Boolean(latestSubmission(hw, st.id))).length;
          return (
            <div key={hw.id} className="stat" style={{ marginBottom: 14 }}>
              <h3 style={{ marginTop: 0 }}>{hw.title}</h3>
              <p>
                <b>{hw.subject}</b> · {hw.cls} · Due {hw.dueDate || '-'}
              </p>
              <p>{hw.details || ''}</p>
              <small>
                Assigned by {hw.by || '-'} · {submittedCount} / {roster.length} submitted ·{' '}
                {roster.length - submittedCount} not submitted
              </small>
              <h4>Student Submission Status</h4>
              <div className="tw">
                <table>
                  <tbody>
                    <tr>
                      <th>Student</th>
                      <th>Status</th>
                      <th>Submitted Date</th>
                      <th>Uploaded File</th>
                    </tr>
                    {roster.length ? (
                      roster.map((st) => {
                        const res = latestSubmission(hw, st.id);
                        return (
                          <tr key={st.id}>
                            <td>{st.name}</td>
                            <td>
                              <span
                                style={{
                                  color: res ? 'var(--green)' : 'var(--red)',
                                  fontWeight: 700,
                                }}
                              >
                                {res ? 'Submitted' : 'Not Submitted'}
                              </span>
                            </td>
                            <td>{res ? res.item.date || '-' : '-'}</td>
                            <td>
                              {res ? (
                                <button
                                  type="button"
                                  className="b"
                                  onClick={() => {
                                    if (!res.item.fileData) {
                                      onToast('Uploaded file not found');
                                      return;
                                    }
                                    try {
                                      downloadDataURL(
                                        res.item.fileData,
                                        res.item.fileName || 'homework-upload',
                                        res.item.fileType
                                      );
                                    } catch {
                                      onToast('Could not download this file');
                                    }
                                  }}
                                >
                                  Download
                                </button>
                              ) : (
                                '-'
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={4} className="mut">
                          Nothing here yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      ) : (
        <p className="mut">No homework available.</p>
      )}

      {me.role !== 'student' && (
        <section className="stat" style={{ marginTop: 18 }}>
          <h3 style={{ marginTop: 0 }}>Teacher Submission Status</h3>
          {me.role === 'admin' ? (
            <>
              <form className="fm" onSubmit={handleCreateTeacherTask}>
                <input name="title" placeholder="Submission task title" required />
                <input name="dueDate" type="date" min={todayISO()} required />
                <textarea
                  name="details"
                  rows={2}
                  placeholder="Instructions / what teachers must submit"
                  required
                  style={{ flex: '3 1 260px' }}
                />
                <button className="b">Create Teacher Submission Task</button>
              </form>
              <div className="tw">
                <table>
                  <tbody>
                    <tr>
                      <th>Task</th>
                      <th>Teacher</th>
                      <th>Status</th>
                      <th>Submitted Date</th>
                      <th>Receipt No.</th>
                      <th />
                    </tr>
                    {db.teacherSubmissionTasks.length && activeTeachers.length ? (
                      db.teacherSubmissionTasks
                        .slice()
                        .reverse()
                        .flatMap((task) =>
                          activeTeachers.map((teacher) => {
                            const item = latestTeacherSub(task.id, teacher.id);
                            return (
                              <tr key={`${task.id}-${teacher.id}`}>
                                <td>{task.title}</td>
                                <td>{teacher.name}</td>
                                <td>
                                  <span
                                    style={{
                                      color: item ? 'var(--green)' : 'var(--red)',
                                      fontWeight: 700,
                                    }}
                                  >
                                    {item ? 'Submitted' : 'Not Submitted'}
                                  </span>
                                </td>
                                <td>{item ? item.date : '-'}</td>
                                <td>{item ? item.receiptNo : '-'}</td>
                                <td>
                                  {item ? (
                                    <button
                                      type="button"
                                      className="b"
                                      onClick={() => printTeacherReceipt(item)}
                                    >
                                      Print Receipt
                                    </button>
                                  ) : (
                                    '-'
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )
                    ) : (
                      <tr>
                        <td colSpan={6} className="mut">
                          Nothing here yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : db.teacherSubmissionTasks.length ? (
            db.teacherSubmissionTasks
              .slice()
              .reverse()
              .map((task) => {
                const mine = latestTeacherSub(task.id, me.id);
                return (
                  <div key={task.id} className="stat" style={{ marginBottom: 12 }}>
                    <h3 style={{ marginTop: 0 }}>{task.title}</h3>
                    <p>{task.details || ''}</p>
                    <p>
                      Due Date: {task.dueDate || '-'} · Status:{' '}
                      <span
                        style={{
                          color: mine ? 'var(--green)' : 'var(--red)',
                          fontWeight: 700,
                        }}
                      >
                        {mine ? 'SUBMITTED' : 'NOT SUBMITTED'}
                      </span>
                    </p>
                    {mine && (
                      <p>
                        Submitted: {mine.date} · Receipt: <b>{mine.receiptNo}</b>{' '}
                        <button
                          type="button"
                          className="b"
                          onClick={() => printTeacherReceipt(mine)}
                        >
                          Print Receipt
                        </button>
                      </p>
                    )}
                    <form className="fm" onSubmit={(e) => handleSubmitTeacherTask(e, task)}>
                      <input name="note" placeholder="Submission note (optional)" />
                      <input
                        type="file"
                        name="attachment"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                      />
                      <button className="b">{mine ? 'Submit Again' : 'Submit Task'}</button>
                    </form>
                  </div>
                );
              })
          ) : (
            <p className="mut">No submission tasks assigned by Admin.</p>
          )}

          <h3>{me.role === 'admin' ? 'Saved Submission Receipts' : 'My Saved Submission Receipts'}</h3>
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Date</th>
                  <th>Teacher</th>
                  <th>Task</th>
                  <th>Receipt No.</th>
                  <th>Status</th>
                  <th />
                </tr>
                {ownSubmissions.length ? (
                  ownSubmissions.map((item) => {
                    const task = db.teacherSubmissionTasks.find((t) => t.id === item.taskId);
                    return (
                      <tr key={item.id}>
                        <td>{item.date || '-'}</td>
                        <td>{item.teacherName || '-'}</td>
                        <td>{task ? task.title : 'Task deleted'}</td>
                        <td>{item.receiptNo || '-'}</td>
                        <td>Submitted</td>
                        <td>
                          <button
                            type="button"
                            className="b"
                            onClick={() => printTeacherReceipt(item)}
                          >
                            Print Receipt
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="mut">
                      Nothing here yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

export function SettingsTab({ db, me, onUpdateDB, onToast }: CommonProps) {
  const s = db.settings;
  const [name, setName] = useState(s.name || 'Markazul Hidaya Kottampadi');
  const [phone, setPhone] = useState(s.phone || '');
  const [email, setEmail] = useState(s.email || '');
  const [address, setAddress] = useState(s.address || '');
  const [vision, setVision] = useState(s.vision || '');
  const [mission, setMission] = useState(s.mission || '');
  const [theme, setTheme] = useState<'soft' | 'light' | 'dark'>(s.theme || 'soft');
  const [appColor, setAppColor] = useState(s.appColor || '#f4f7fb');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newEmail, setNewEmail] = useState(s.adminEmail || 'admin@gmail.com');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  if (me.role !== 'admin') {
    return (
      <>
        <h2 className="t">Settings</h2>
        <p className="mut">Only Admin can change institution settings.</p>
      </>
    );
  }

  async function handleSaveSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const jobs: [keyof Pick<SchoolDB['settings'], 'logo' | 'bg' | 'loginBg' | 'appBg'>, number, number, boolean][] = [
      ['logo', 256, 0.65, true],
      ['bg', 1280, 0.65, false],
      ['loginBg', 1280, 0.65, false],
      ['appBg', 1280, 0.5, false],
    ];

    const uploads: Partial<SchoolDB['settings']> = {};
    for (const [key, maxSide, quality, isPng] of jobs) {
      const input = form.elements.namedItem(key) as HTMLInputElement | null;
      const file = input?.files?.[0];
      if (file) {
        try {
          uploads[key] = await resizeImageToDataURL(file, maxSide, quality, isPng);
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Invalid image file');
          return;
        }
      }
    }

    await onUpdateDB((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        name: name.trim() || 'Markazul Hidaya Kottampadi',
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        vision: vision.trim(),
        mission: mission.trim(),
        theme,
        appColor: appColor === '#f4f7fb' ? '' : appColor,
        ...uploads,
      },
    }));
    onToast('Settings saved');
  }

  async function handleResetImages() {
    await onUpdateDB((prev) => {
      const nextSettings = { ...prev.settings };
      delete nextSettings.logo;
      delete nextSettings.bg;
      delete nextSettings.loginBg;
      delete nextSettings.appBg;
      delete nextSettings.appColor;
      return { ...prev, settings: nextSettings };
    });
    setAppColor('#f4f7fb');
    onToast('Images and colour removed');
  }

  async function handleAdminLoginChange(e: FormEvent) {
    e.preventDefault();
    const existingPassword = String(db.settings.adminPassword || 'admin123');
    if (currentPassword !== existingPassword) {
      onToast('Current admin password is incorrect');
      return;
    }
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onToast('Enter a valid email address');
      return;
    }
    if (newPassword.length < 8) {
      onToast('New password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      onToast('New passwords do not match');
      return;
    }

    await onUpdateDB((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        adminEmail: cleanEmail,
        adminPassword: newPassword,
      },
    }));
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    onToast('Admin login details updated');
  }

  return (
    <>
      <h2 className="t">Settings</h2>
      <form className="fm" onSubmit={handleSaveSettings}>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Institution name</small>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Phone</small>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Email</small>
          <input value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Address</small>
          <input value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Dashboard theme</small>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value as 'soft' | 'light' | 'dark')}
          >
            <option value="soft">Soft dark (default)</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Dashboard background colour</small>
          <input type="color" value={appColor} onChange={(e) => setAppColor(e.target.value)} />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Logo (PNG or JPG)</small>
          <input type="file" name="logo" accept="image/*" />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Landing page background photo</small>
          <input type="file" name="bg" accept="image/*" />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Login page background photo</small>
          <input type="file" name="loginBg" accept="image/*" />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Dashboard background photo</small>
          <input type="file" name="appBg" accept="image/*" />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Vision</small>
          <input value={vision} onChange={(e) => setVision(e.target.value)} />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <small className="mut">Mission</small>
          <input value={mission} onChange={(e) => setMission(e.target.value)} />
        </div>
        <button className="b" style={{ alignSelf: 'end' }}>
          Save settings
        </button>
      </form>
      <button type="button" className="out" onClick={handleResetImages}>
        Remove uploaded images and colour
      </button>
      <p className="mut">Photos are optional. Leave a file field empty to keep the current one.</p>

      <h3>Admin login details</h3>
      <p className="mut">
        Only the admin can change the admin login email and password. Enter the current password to confirm this change.
      </p>
      <form className="fm" onSubmit={handleAdminLoginChange}>
        <input
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="Current admin password"
          required
          autoComplete="current-password"
        />
        <input
          type="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="New admin email"
          required
          autoComplete="username"
        />
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New admin password (minimum 8 characters)"
          required
          minLength={8}
          autoComplete="new-password"
        />
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm new password"
          required
          minLength={8}
          autoComplete="new-password"
        />
        <button className="b">Update admin login</button>
      </form>
    </>
  );
}
