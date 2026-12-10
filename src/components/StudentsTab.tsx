'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  DAYS,
  dayPeriods,
  feeBalance,
  feePaid,
  monthISO,
  money,
  resizeImageToDataURL,
  teacherAssignedClasses,
  uid,
} from '@/lib/helpers';
import { buildMonthlyAttendanceHTML, openHtmlWindow } from '@/lib/printables';
import type { SchoolDB, SessionUser, Student } from '@/types/school';
import { AttendanceChart } from './AttendanceChart';

interface StudentsTabProps {
  db: SchoolDB;
  me: SessionUser;
  portal?: 'school' | 'madrasa';
  initialCls?: string;
  viewStudentId: string | null;
  onSelectStudent: (id: string | null) => void;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

export function StudentsTab({
  db,
  me,
  portal = 'school',
  initialCls,
  viewStudentId,
  onSelectStudent,
  onUpdateDB,
  onToast,
}: StudentsTabProps) {
  const isMadrasa = portal === 'madrasa';
  const classOptions = isMadrasa ? db.madrasaClasses || [] : db.classes;
  const isAdmin = me.role === 'admin';
  const [search, setSearch] = useState('');
  const [selectedClass, setSelectedClass] = useState(() =>
    initialCls && classOptions.includes(initialCls) ? initialCls : ''
  );
  const [profileMonth, setProfileMonth] = useState('');
  const [timetableDay, setTimetableDay] = useState(() => new Date().getDay());
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);

  const editingStudent = editingStudentId
    ? db.students.find((s) => s.id === editingStudentId) || null
    : null;

  function startEditStudent(st: Student) {
    setEditingStudentId(st.id);
    onSelectStudent(null);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function handleSaveStudent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) {
      onToast(editingStudent ? 'Only Admin can edit students' : 'Only Admin can register students');
      return;
    }
    const form = e.currentTarget;
    const fd = new FormData(form);
    const getStr = (k: string) => String(fd.get(k) || '').trim();
    const phone = getStr('phone');
    const email = getStr('email');

    if (phone && db.students.some((s) => s.id !== editingStudent?.id && s.phone === phone)) {
      onToast('This phone number is already registered');
      return;
    }
    if (
      email &&
      db.students.some(
        (s) => s.id !== editingStudent?.id && s.email && s.email.toLowerCase() === email.toLowerCase()
      )
    ) {
      onToast('This email is already registered');
      return;
    }

    const photoInput = form.elements.namedItem('photo') as HTMLInputElement | null;
    const photoFile = photoInput?.files?.[0];
    let photo = editingStudent?.photo || '';
    if (photoFile) {
      try {
        photo = await resizeImageToDataURL(photoFile, 160, 0.7);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Invalid photo');
        return;
      }
    }

    if (isMadrasa && !classOptions.length) {
      onToast('Add a Madrasa class in Madrasa Classes first');
      return;
    }
    if (!getStr('cls')) {
      onToast('Please select a class');
      return;
    }

    if (editingStudent) {
      const updated: Student = isMadrasa
        ? {
            ...editingStudent,
            name: getStr('name'),
            roll: getStr('roll'),
            adm: getStr('adm'),
            gender: getStr('gender'),
            madrasaCls: getStr('cls') || editingStudent.madrasaCls || classOptions[0] || '',
            status: (getStr('status') as Student['status']) || editingStudent.status || 'Active',
            photo,
          }
        : {
            ...editingStudent,
            name: getStr('name'),
            roll: getStr('roll'),
            adm: getStr('adm'),
            phone,
            email,
            dob: getStr('dob'),
            gender: getStr('gender'),
            address: getStr('address'),
            fatherName: getStr('fatherName'),
            fatherPhone: getStr('fatherPhone'),
            motherName: getStr('motherName'),
            motherPhone: getStr('motherPhone'),
            guardian: getStr('fatherName'),
            gphone: getStr('fatherPhone'),
            cls: getStr('cls') || editingStudent.cls || db.classes[0] || '',
            adm2: getStr('adm2'),
            feeTotal: Math.max(0, Number(getStr('feeTotal')) || 0),
            monthlyFee: Math.max(0, Number(getStr('monthlyFee')) || 0),
            pw: getStr('pw') || editingStudent.pw,
            status: (getStr('status') as Student['status']) || editingStudent.status || 'Active',
            photo,
          };
      await onUpdateDB((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === editingStudent.id ? updated : s)),
      }));
      setEditingStudentId(null);
      onToast(isMadrasa ? 'Madrasa student updated' : 'Student updated');
      return;
    }

    const student: Student = {
      id: uid(),
      name: getStr('name'),
      roll: getStr('roll'),
      adm: getStr('adm'),
      phone,
      email,
      dob: getStr('dob'),
      gender: getStr('gender'),
      address: getStr('address'),
      fatherName: getStr('fatherName'),
      fatherPhone: getStr('fatherPhone'),
      motherName: getStr('motherName'),
      motherPhone: getStr('motherPhone'),
      guardian: getStr('fatherName'),
      gphone: getStr('fatherPhone'),
      cls: isMadrasa ? '' : getStr('cls') || db.classes[0] || '',
      madrasaCls: isMadrasa ? getStr('cls') || classOptions[0] || '' : undefined,
      batch: '',
      adm2: getStr('adm2'),
      feeTotal: Math.max(0, Number(getStr('feeTotal')) || 0),
      monthlyFee: Math.max(0, Number(getStr('monthlyFee')) || 0),
      pw: getStr('pw'),
      status: 'Active',
      photo,
    };

    await onUpdateDB((prev) => ({ ...prev, students: [...prev.students, student] }));
    form.reset();
    onToast(isMadrasa ? 'Madrasa student registered' : 'Student registered');
  }

  async function handleDeleteStudent(student: Student) {
    if (!isAdmin) {
      onToast('Only Admin can delete students');
      return;
    }
    if (
      !window.confirm(
        `Permanently delete ${student.name}? This also removes their attendance, marks, fee payments/receipts, leave requests and profile-change requests. This cannot be undone.`
      )
    ) {
      return;
    }

    const id = student.id;
    await onUpdateDB((prev) => {
      const nextAtt: SchoolDB['att'] = {};
      for (const key of Object.keys(prev.att || {})) {
        const record = { ...prev.att[key] };
        delete record[id];
        if (Object.keys(record).length) nextAtt[key] = record;
      }
      return {
        ...prev,
        students: prev.students.filter((s) => s.id !== id),
        att: nextAtt,
        fin: (prev.fin || []).filter((x) => x.sid !== id),
        marks: (prev.marks || []).filter((x) => x.sid !== id),
        examMarks: (prev.examMarks || []).filter((x) => x.sid !== id),
        profileRequests: (prev.profileRequests || []).filter((x) => x.sid !== id),
        leaves: (prev.leaves || []).filter((x) => x.uid !== id),
      };
    });

    if (viewStudentId === id) onSelectStudent(null);
    onToast('Student and related records deleted');
  }

  async function handleStudentPhotoChange(e: ChangeEvent<HTMLInputElement>, st: Student) {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = teacherAssignedClasses(db, me.id);
    if (me.role === 'teacher' && !allowed.includes(st.cls)) {
      onToast('You can only update photos for students in your assigned classes');
      return;
    }
    if (me.role !== 'admin' && me.role !== 'teacher') {
      onToast('You do not have permission to update this photo');
      return;
    }
    try {
      const photo = await resizeImageToDataURL(file, 160, 0.7);
      await onUpdateDB((prev) => ({
        ...prev,
        students: prev.students.map((x) => (x.id === st.id ? { ...x, photo } : x)),
      }));
      onToast('Photo updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update photo');
    }
  }

  async function handleToggleArchive(st: Student) {
    await onUpdateDB((prev) => ({
      ...prev,
      students: prev.students.map((x) =>
        x.id === st.id ? { ...x, status: x.status === 'Archived' ? 'Active' : 'Archived' } : x
      ),
    }));
  }

  if (viewStudentId) {
    const s = db.students.find((x) => x.id === viewStudentId);
    if (!s) {
      onSelectStudent(null);
      return null;
    }

    const studentCls = isMadrasa ? s.madrasaCls || '' : s.cls;
    const attSource = isMadrasa ? db.madrasaAtt || {} : db.att || {};
    const ks = Object.keys(attSource)
      .filter((k) => k.split('|')[0] === studentCls && attSource[k][s.id])
      .sort()
      .reverse();
    const mo: Record<string, [number, number, number]> = {};
    ks.forEach((k) => {
      const m = (k.split('|')[1] || '').slice(0, 7);
      if (!m) return;
      const v = attSource[k][s.id];
      mo[m] = mo[m] || [0, 0, 0];
      if (v === 'A') mo[m][1]++;
      else if (v === 'L') mo[m][2]++;
      else mo[m][0]++;
    });
    const months = Object.keys(mo).sort().reverse();
    const selectedMonth = profileMonth || months[0] || monthISO();
    const selectedKs = ks.filter((k) => (k.split('|')[1] || '').slice(0, 7) === selectedMonth);

    const paid = feePaid(db, s);
    const balance = feeBalance(db, s);
    const teacherAllowed = teacherAssignedClasses(db, me.id);
    const canUpload = isAdmin || (me.role === 'teacher' && teacherAllowed.includes(s.cls));

    const personalRows: [string, string | undefined][] = [
      ['Roll no.', s.roll],
      ['Admission no.', s.adm],
      ['Phone', s.phone],
      ['Email', s.email],
      ['Date of birth', s.dob],
      ['Gender', s.gender],
      ['Address', s.address],
      ...(isAdmin
        ? ([
            ['Father name', s.fatherName || s.guardian],
            ['Father phone', s.fatherPhone || s.gphone],
            ['Mother name', s.motherName],
            ['Mother phone', s.motherPhone],
          ] as [string, string | undefined][])
        : []),
      ['Class', s.cls],
      ['Admission date', s.adm2],
      ['Status', s.status || 'Active'],
    ];

    const studentMarks = (db.marks || [])
      .filter((x) => x.sid === s.id)
      .sort((a, b) => (b.m < a.m ? -1 : 1));

    const dayP = dayPeriods(db, s.cls, timetableDay);
    const period0 = dayP[0] || {};
    const periodTeacher = db.teachers.find((t) => t.id === period0.t)?.name || '-';

    return (
      <>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '0 0 14px' }}>
          <button type="button" className="out" onClick={() => onSelectStudent(null)}>
            Back to students
          </button>
          {isAdmin && (
            <button type="button" className="b" onClick={() => startEditStudent(s)}>
              Edit student
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 16 }}>
          <span className="av" style={{ width: 84, height: 84, fontSize: '2.4rem' }}>
            {s.photo ? <img src={s.photo} alt="" /> : s.name.charAt(0)}
          </span>
          <div>
            <h2 className="t" style={{ margin: 0 }}>
              {s.name}
            </h2>
            <span className="mut">{s.cls}</span>
          </div>
        </div>

        <h3>Personal information</h3>
        {canUpload && (
          <div className="fm">
            <div style={{ flex: '1 1 260px' }}>
              <small className="mut">Student photo · Upload or change</small>
              <input type="file" accept="image/*" onChange={(e) => handleStudentPhotoChange(e, s)} />
            </div>
          </div>
        )}
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Detail</th>
                <th>Value</th>
              </tr>
              {personalRows.map(([label, val]) => (
                <tr key={label}>
                  <td className="mut">{label}</td>
                  <td>{val || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3>Monthly History</h3>
        <div className="fm">
          <label style={{ alignSelf: 'center' }}>Select month</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setProfileMonth(e.target.value || monthISO())}
          />
          <button
            type="button"
            className="b"
            onClick={() => {
              const html = buildMonthlyAttendanceHTML(db, s, selectedMonth);
              if (!openHtmlWindow(html, true)) {
                onToast('Please allow pop-ups to print monthly attendance');
              }
            }}
          >
            Print Selected Month
          </button>
        </div>

        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Month</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Leave</th>
                <th>%</th>
                <th />
              </tr>
              {months.length ? (
                months.map((m) => {
                  const [p, a, l] = mo[m];
                  const tot = p + a + l;
                  const pct = tot ? Math.round((p / tot) * 100) : 0;
                  return (
                    <tr key={m}>
                      <td>{m}</td>
                      <td>{p}</td>
                      <td>{a}</td>
                      <td>{l}</td>
                      <td>{pct}%</td>
                      <td>
                        <button
                          type="button"
                          className="b"
                          onClick={() => {
                            const html = buildMonthlyAttendanceHTML(db, s, m);
                            if (!openHtmlWindow(html, true)) {
                              onToast('Please allow pop-ups to print monthly attendance');
                            }
                          }}
                        >
                          Print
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

        <h3>Attendance History · {selectedMonth}</h3>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Date</th>
                <th>Status</th>
              </tr>
              {selectedKs.length ? (
                selectedKs.map((k) => {
                  const v = db.att[k][s.id];
                  const parts = k.split('|');
                  return (
                    <tr key={k}>
                      <td>
                        {parts[1]}
                        {parts[2] ? ` · Period ${Number(parts[2].slice(1)) + 1}` : ''}
                      </td>
                      <td
                        style={{
                          color: v === 'A' ? 'var(--red)' : v === 'L' ? '#b7791f' : 'inherit',
                        }}
                      >
                        {v === 'A' ? 'Absent' : v === 'L' ? 'Leave' : 'Present'}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={2} className="mut">
                    Nothing here yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <h3>Exam marks</h3>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Month</th>
                <th>Score</th>
              </tr>
              {studentMarks.length ? (
                studentMarks.map((x) => (
                  <tr key={x.m}>
                    <td>{x.m}</td>
                    <td>{x.v}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={2} className="mut">
                    Nothing here yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <h3>Class timetable</h3>
        <div className="fm" style={{ gap: 6 }}>
          {DAYS.map((d, idx) => (
            <button
              key={d}
              type="button"
              className="out"
              style={{
                margin: 0,
                flex: '0 0 auto',
                ...(idx === timetableDay
                  ? { background: 'var(--green)', color: '#fff', borderColor: 'var(--green)' }
                  : {}),
              }}
              onClick={() => setTimetableDay(idx)}
            >
              {d.slice(0, 3)}
              {idx === new Date().getDay() ? ' •' : ''}
            </button>
          ))}
        </div>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Period</th>
                <th>Subject</th>
                <th>Teacher</th>
                <th>Time</th>
              </tr>
              <tr>
                <td>Period 1</td>
                <td>{period0.sub || '-'}</td>
                <td>{periodTeacher}</td>
                <td>{period0.s ? `${period0.s} - ${period0.e || ''}` : '-'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {isAdmin && (
          <>
            <h3>Fees</h3>
            <div className="stats">
              <div className="stat">
                <b>{money(paid)}</b>
                <small>Received</small>
              </div>
              <div className="stat">
                <b>{money(balance)}</b>
                <small>Balance to receive</small>
              </div>
            </div>
            <button
              type="button"
              className="x"
              style={{ marginBottom: 18 }}
              onClick={() => handleToggleArchive(s)}
            >
              {s.status === 'Archived' ? 'Restore student' : 'Archive student'}
            </button>
          </>
        )}

        <h3>Absent and leave by month</h3>
        <AttendanceChart db={db} filterStudent={(sid) => sid === s.id} />
      </>
    );
  }

  const q = search.trim().toLowerCase();
  const teacherAllowed = (() => {
    if (me.role !== 'teacher') return null;
    if (!isMadrasa) return teacherAssignedClasses(db, me.id);
    const assignedFromMap = Object.keys(db.madrasaClassTeachers || {}).filter(
      (c) => db.madrasaClassTeachers?.[c] === me.id
    );
    const teacherRec = db.teachers.find((t) => t.id === me.id);
    if (teacherRec?.madrasaClass) assignedFromMap.push(teacherRec.madrasaClass);
    (teacherRec?.madrasaClasses || []).forEach((c) => {
      if (c) assignedFromMap.push(c);
    });
    return Array.from(new Set(assignedFromMap));
  })();
  const filterClassOptions =
    me.role === 'teacher' && teacherAllowed
      ? classOptions.filter((c) => teacherAllowed.includes(c))
      : classOptions;
  const list = selectedClass
    ? db.students.filter((s) => {
        const studentCls = isMadrasa ? s.madrasaCls || '' : s.cls || '';
        if (studentCls !== selectedClass) return false;
        if (me.role === 'teacher' && (!teacherAllowed || !teacherAllowed.includes(studentCls))) {
          return false;
        }
        return !q || [s.name, s.adm, s.phone, studentCls].join(' ').toLowerCase().includes(q);
      })
    : [];

  return (
    <>
      <h2 className="t">{isMadrasa ? 'Madrasa Students' : 'Students'}</h2>
      {isAdmin && isMadrasa && !classOptions.length && (
        <p className="mut" style={{ marginBottom: 12 }}>
          No Madrasa classes added yet. Please add classes in <b>Madrasa Classes</b> first.
        </p>
      )}
      {isAdmin && (
        <>
          {editingStudent && (
            <p className="mut" style={{ marginBottom: 8 }}>
              Editing student: <b>{editingStudent.name}</b>
            </p>
          )}
          <form
            key={`${editingStudent?.id || 'new'}-${initialCls || ''}`}
            className="fm"
            onSubmit={handleSaveStudent}
          >
            <div style={{ flex: '1 1 170px' }}>
              <small className="mut">Student name</small>
              <input name="name" defaultValue={editingStudent?.name || ''} required />
            </div>
            <div style={{ flex: '1 1 170px' }}>
              <small className="mut">Student photo (choose from gallery or camera)</small>
              <input type="file" name="photo" accept="image/*" />
            </div>
            <div style={{ flex: '1 1 170px' }}>
              <small className="mut">Roll number</small>
              <input name="roll" defaultValue={editingStudent?.roll || ''} />
            </div>
            <div style={{ flex: '1 1 170px' }}>
              <small className="mut">Admission number</small>
              <input name="adm" defaultValue={editingStudent?.adm || ''} />
            </div>
            <div style={{ flex: '1 1 170px' }}>
              <small className="mut">Gender</small>
              <select name="gender" defaultValue={editingStudent?.gender || 'Male'}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            {!isMadrasa && (
              <>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Phone (login ID)</small>
                  <input name="phone" defaultValue={editingStudent?.phone || ''} required />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Email (login ID)</small>
                  <input name="email" type="email" defaultValue={editingStudent?.email || ''} required />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Date of birth</small>
                  <input name="dob" type="date" defaultValue={editingStudent?.dob || ''} />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Address</small>
                  <input name="address" defaultValue={editingStudent?.address || ''} />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Father name</small>
                  <input
                    name="fatherName"
                    defaultValue={editingStudent?.fatherName || editingStudent?.guardian || ''}
                    required
                  />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Father phone number</small>
                  <input
                    name="fatherPhone"
                    type="tel"
                    defaultValue={editingStudent?.fatherPhone || editingStudent?.gphone || ''}
                    required
                  />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Mother name</small>
                  <input name="motherName" defaultValue={editingStudent?.motherName || ''} required />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Mother phone number</small>
                  <input
                    name="motherPhone"
                    type="tel"
                    defaultValue={editingStudent?.motherPhone || ''}
                    required
                  />
                </div>
              </>
            )}
            <div style={{ flex: '1 1 170px' }}>
              <small className="mut">{isMadrasa ? 'Madrasa Class' : 'Class'}</small>
              <select
                name="cls"
                {...(editingStudent
                  ? {
                      defaultValue: isMadrasa
                        ? editingStudent.madrasaCls || ''
                        : editingStudent.cls || '',
                    }
                  : {
                      value: selectedClass,
                      onChange: (e: ChangeEvent<HTMLSelectElement>) =>
                        setSelectedClass(e.target.value),
                    })}
                disabled={!classOptions.length}
                required
              >
                {classOptions.length ? (
                  <>
                    <option value="">Select class</option>
                    {classOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </>
                ) : (
                  <option value="">No classes added yet</option>
                )}
              </select>
            </div>
            {!isMadrasa && (
              <>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Admission date</small>
                  <input name="adm2" type="date" defaultValue={editingStudent?.adm2 || ''} />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Total fees (₹)</small>
                  <input
                    name="feeTotal"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Enter total fees"
                    defaultValue={editingStudent ? String(editingStudent.feeTotal ?? 0) : ''}
                    required
                  />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">Bus fee (Monthly, ₹)</small>
                  <input
                    name="monthlyFee"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Enter monthly bus fee"
                    defaultValue={editingStudent ? String(editingStudent.monthlyFee ?? 0) : '0'}
                    required
                  />
                </div>
                <div style={{ flex: '1 1 170px' }}>
                  <small className="mut">
                    {editingStudent ? 'Login password (leave blank to keep)' : 'Login password'}
                  </small>
                  <input
                    name="pw"
                    defaultValue=""
                    placeholder={editingStudent ? 'Leave blank to keep existing' : ''}
                    required={!editingStudent}
                  />
                </div>
              </>
            )}
            {editingStudent && (
              <div style={{ flex: '1 1 170px' }}>
                <small className="mut">Status</small>
                <select name="status" defaultValue={editingStudent.status || 'Active'}>
                  <option value="Active">Active</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            )}
            <button className="b" style={{ alignSelf: 'end' }}>
              {editingStudent ? 'Update student' : 'Register student'}
            </button>
            {editingStudent && (
              <button
                type="button"
                className="out"
                style={{ alignSelf: 'end' }}
                onClick={() => setEditingStudentId(null)}
              >
                Cancel
              </button>
            )}
          </form>
        </>
      )}

      <div className="fm">
        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          aria-label="Filter by class"
          style={{ flex: '0 1 220px' }}
        >
          <option value="">Select class</option>
          {filterClassOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, admission no., phone or class"
        />
      </div>

      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Name</th>
              <th>Adm. no.</th>
              <th>{isMadrasa ? 'Roll no.' : 'Phone'}</th>
              <th>Class</th>
              <th>Status</th>
              <th>Gender</th>
              <th>{isAdmin ? 'Actions' : ''}</th>
            </tr>
            {list.length ? (
              list.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.adm || '-'}</td>
                  <td>{isMadrasa ? s.roll || '-' : s.phone}</td>
                  <td>{isMadrasa ? s.madrasaCls || '-' : s.cls || '-'}</td>
                  <td>{s.status || 'Active'}</td>
                  <td>{s.gender || '-'}</td>
                  <td>
                    <button type="button" className="b" onClick={() => onSelectStudent(s.id)}>
                      View profile
                    </button>{' '}
                    <button
                      type="button"
                      className="b"
                      onClick={() => {
                        setProfileMonth('');
                        onSelectStudent(s.id);
                      }}
                    >
                      Monthly History
                    </button>
                    {isAdmin && (
                      <>
                        {' '}
                        <button type="button" className="b" onClick={() => startEditStudent(s)}>
                          Edit
                        </button>{' '}
                        <button type="button" className="x" onClick={() => handleDeleteStudent(s)}>
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="mut">
                  {selectedClass ? 'No students in this class yet.' : 'Select a class to view students.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
