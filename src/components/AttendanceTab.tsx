'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  byGenderThenRoll,
  holOn,
  monthISO,
  safeDate,
  teacherAssignedClasses,
  todayISO,
} from '@/lib/helpers';
import { buildMonthlyAttendanceHTML, openHtmlWindow } from '@/lib/printables';
import type { AttendanceStatus, SchoolDB, SessionUser } from '@/types/school';

interface AttendanceTabProps {
  db: SchoolDB;
  me: SessionUser;
  initialCls?: string;
  initialDate?: string;
  initialPer?: string;
  initialEdit?: boolean;
  onViewStudentProfile: (sid: string) => void;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
  onAfterSave?: () => void;
}

function AlreadyMarkedNotice({
  cls,
  date,
  onUpdate,
}: {
  cls: string;
  date: string;
  onUpdate: () => void;
}) {
  return (
    <div
      className="demo"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
      }}
    >
      <span>
        Attendance for <b>{cls}</b> on <b>{date}</b> has already been marked.
      </span>
      <button type="button" className="b" onClick={onUpdate}>
        Update Attendance
      </button>
    </div>
  );
}

export function AttendanceTab({
  db,
  me,
  initialCls,
  initialDate,
  initialEdit,
  onViewStudentProfile,
  onUpdateDB,
  onToast,
  onAfterSave,
}: AttendanceTabProps) {
  const [studentMonth, setStudentMonth] = useState(monthISO);
  const teacherAllowed = me.role === 'teacher' ? teacherAssignedClasses(db, me.id) : db.classes;
  const availableClasses = me.role === 'teacher' ? teacherAllowed : db.classes;

  const [cls, setCls] = useState(initialCls || availableClasses[0] || '');
  const [date, setDate] = useState(initialDate || todayISO());
  const [reportMonth, setReportMonth] = useState(monthISO);
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingMarked, setEditingMarked] = useState(Boolean(initialEdit));

  const activeCls = availableClasses.includes(cls) ? cls : availableClasses[0] || '';
  const attKey = `${activeCls}|${date}`;
  const savedRecord = db.att?.[attKey] || db.att?.[`${attKey}|p0`];
  const isAlreadyMarked = Boolean(savedRecord && Object.keys(savedRecord).length > 0);

  useEffect(() => {
    setEditingMarked(Boolean(initialEdit));
  }, [attKey, initialEdit]);

  useEffect(() => {
    const saved = db.att?.[attKey] || db.att?.[`${attKey}|p0`] || {};
    const next: Record<string, AttendanceStatus> = {};
    for (const sid of Object.keys(saved)) {
      next[sid] = saved[sid] === 'A' ? 'A' : saved[sid] === 'L' ? 'L' : 'P';
    }
    setDraft(next);
  }, [attKey, db.att]);

  // Student read-only attendance view
  if (me.role === 'student') {
    const s = db.students.find((x) => x.id === me.id);
    if (!s) {
      return (
        <>
          <h2 className="t">Attendance</h2>
          <p className="mut">Student account not found.</p>
        </>
      );
    }

    const days: Record<string, AttendanceStatus> = {};
    for (const k of Object.keys(db.att || {})) {
      const parts = k.split('|');
      const d = parts[1] || '';
      const status = db.att[k]?.[s.id];
      if (parts[0] === s.cls && d.slice(0, 7) === studentMonth && status) {
        if (!days[d]) days[d] = status;
        else if (status === 'A' || days[d] === 'A') days[d] = 'A';
        else if (status === 'L' || days[d] === 'L') days[d] = 'L';
      }
    }

    const sortedDates = Object.keys(days).sort().reverse();
    let present = 0;
    let absent = 0;
    let leave = 0;
    sortedDates.forEach((d) => {
      if (days[d] === 'A') absent++;
      else if (days[d] === 'L') leave++;
      else present++;
    });

    return (
      <>
        <h2 className="t">My Attendance</h2>
        <p className="mut">
          {s.name} · {s.cls}
        </p>
        <div className="fm">
          <input
            type="month"
            value={studentMonth}
            onChange={(e) => setStudentMonth(e.target.value || monthISO())}
          />
          <button
            type="button"
            className="b"
            onClick={() => {
              const html = buildMonthlyAttendanceHTML(db, s, studentMonth);
              if (!openHtmlWindow(html, true)) {
                onToast('Please allow pop-ups to print monthly attendance');
              }
            }}
          >
            Print Full Month
          </button>
        </div>
        <div className="stats">
          <div className="stat">
            <b>{present}</b>
            <small>Present</small>
          </div>
          <div className="stat">
            <b>{absent}</b>
            <small>Absent</small>
          </div>
          <div className="stat">
            <b>{leave}</b>
            <small>Leave</small>
          </div>
        </div>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Date</th>
                <th>Status</th>
              </tr>
              {sortedDates.length ? (
                sortedDates.map((d) => {
                  const v = days[d];
                  return (
                    <tr key={d}>
                      <td>{safeDate(d)}</td>
                      <td
                        style={{
                          color: v === 'A' ? 'var(--red)' : v === 'L' ? '#b7791f' : 'var(--green-d)',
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
      </>
    );
  }

  if (me.role === 'teacher' && !availableClasses.length) {
    return (
      <>
        <h2 className="t">Attendance</h2>
        <p className="mut">
          No class has been assigned to you as Class Teacher yet. Please ask Admin to assign your class in Classes.
        </p>
      </>
    );
  }

  const holiday = holOn(db, date);

  const classStudents = db.students
    .filter((s) => s.cls === activeCls && s.status !== 'Archived')
    .sort(byGenderThenRoll);

  const sq = search.trim().toLowerCase();
  const visibleStudents = sq
    ? classStudents.filter(
        (s) => s.name.toLowerCase().includes(sq) || (s.roll || '').toLowerCase().includes(sq)
      )
    : classStudents;

  function toggleStudent(sid: string) {
    const cur = draft[sid] || 'P';
    const next: AttendanceStatus = cur === 'P' ? 'A' : cur === 'A' ? 'L' : 'P';
    setDraft((prev) => ({ ...prev, [sid]: next }));
  }

  function canTeacherMark(): boolean {
    if (me.role !== 'teacher') return true;
    return Boolean(activeCls && availableClasses.includes(activeCls));
  }

  async function handleSaveAttendance() {
    if (holiday) {
      onToast('This day is a holiday');
      return;
    }
    if (!activeCls) {
      onToast('No class selected');
      return;
    }
    if (me.role === 'teacher' && !canTeacherMark()) {
      onToast('Only the assigned Class Teacher can take attendance for this class');
      return;
    }
    const record: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) {
      const v = draft[s.id];
      record[s.id] = v === 'A' || v === 'L' ? v : 'P';
    }
    setSaving(true);
    try {
      await onUpdateDB((prev) => ({
        ...prev,
        att: { ...prev.att, [attKey]: record },
      }));
      onToast('Attendance saved');
      setEditingMarked(false);
      onAfterSave?.();
    } finally {
      setSaving(false);
    }
  }

  if (holiday) {
    return (
      <>
        <h2 className="t">Attendance</h2>
        <div className="fm">
          <select value={activeCls} onChange={(e) => setCls(e.target.value)}>
            {availableClasses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
        </div>
        <div className="demo">
          {date} is a holiday: {holiday.r}. Attendance is not taken on holidays.
        </div>
      </>
    );
  }

  return (
    <>
      <h2 className="t">Attendance</h2>
      <div className="fm">
        <select value={activeCls} onChange={(e) => setCls(e.target.value)}>
          {availableClasses.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
      </div>

      {isAlreadyMarked && !editingMarked ? (
        <AlreadyMarkedNotice
          cls={activeCls}
          date={date}
          onUpdate={() => setEditingMarked(true)}
        />
      ) : classStudents.length ? (
        <>
          <div className="fm">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student by name or roll no."
            />
          </div>
          {visibleStudents.length ? (
            <div className="wl">
              {visibleStudents.map((s) => {
                const st = draft[s.id] || 'P';
                const clsName = st === 'A' ? ' ab' : st === 'L' ? ' lv' : '';
                const label = st === 'A' ? 'Absent' : st === 'L' ? 'Leave' : 'Present';
                return (
                  <div
                    key={s.id}
                    className={`wa${clsName}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleStudent(s.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleStudent(s.id);
                      }
                    }}
                  >
                    <span className="rn">{s.roll || '-'}</span>
                    <span
                      className="av"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewStudentProfile(s.id);
                      }}
                      title="View profile"
                    >
                      {s.photo ? <img src={s.photo} alt="" /> : s.name.charAt(0)}
                    </span>
                    <b>{s.name}</b>
                    <small>{label}</small>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mut">No matching students found.</p>
          )}
          <div
            style={{
              position: 'sticky',
              bottom: 0,
              zIndex: 10,
              background: 'var(--card)',
              border: '1px solid var(--line)',
              borderRadius: 14,
              padding: '12px 16px',
              marginTop: 12,
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              boxShadow: '0 -4px 18px rgba(0, 0, 0, 0.22)',
            }}
          >
            <span className="mut" style={{ fontSize: '0.9rem' }}>
              Present: <b>{classStudents.filter((s) => (draft[s.id] || 'P') === 'P').length}</b> · Absent:{' '}
              <b style={{ color: 'var(--red)' }}>
                {classStudents.filter((s) => draft[s.id] === 'A').length}
              </b>
            </span>
            <button type="button" className="b" onClick={handleSaveAttendance} disabled={saving}>
              {saving ? 'Saving...' : 'Save attendance'}
            </button>
          </div>
        </>
      ) : (
        <p className="mut">No students in this class yet.</p>
      )}

      <h3>Monthly report</h3>
      <div className="fm">
        <input
          type="month"
          value={reportMonth}
          onChange={(e) => setReportMonth(e.target.value || monthISO())}
        />
      </div>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Roll</th>
              <th>Student</th>
              <th>Present</th>
              <th>Absent</th>
              <th>Leave</th>
              <th>Attendance %</th>
            </tr>
            {classStudents.length ? (
              classStudents.map((s) => {
                let p = 0;
                let a = 0;
                let l = 0;
                for (const q of Object.keys(db.att || {})) {
                  const parts = q.split('|');
                  const v = db.att[q]?.[s.id];
                  if (parts[0] === s.cls && (parts[1] || '').slice(0, 7) === reportMonth && v) {
                    if (v === 'A') a++;
                    else if (v === 'L') l++;
                    else p++;
                  }
                }
                const total = p + a + l;
                return (
                  <tr key={s.id}>
                    <td>{s.roll || '-'}</td>
                    <td>{s.name}</td>
                    <td>{p}</td>
                    <td>{a}</td>
                    <td>{l}</td>
                    <td>{total ? Math.round((p / total) * 100) : 0}%</td>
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
    </>
  );
}

export function MadrasaAttendanceTab({
  db,
  me,
  initialCls,
  initialDate,
  initialEdit,
  onUpdateDB,
  onToast,
  onAfterSave,
}: {
  db: SchoolDB;
  me?: SessionUser;
  initialCls?: string;
  initialDate?: string;
  initialEdit?: boolean;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
  onAfterSave?: () => void;
}) {
  const allMadrasaClasses = db.madrasaClasses || [];
  const teacherRecord =
    me?.role === 'teacher' ? db.teachers.find((t) => t.id === me.id) : undefined;
  const availableClasses = (() => {
    if (me?.role !== 'teacher') return allMadrasaClasses;
    const assignedFromMap = Object.keys(db.madrasaClassTeachers || {}).filter(
      (c) => db.madrasaClassTeachers?.[c] === me.id
    );
    const merged = new Set<string>(assignedFromMap);
    if (teacherRecord?.madrasaClass) merged.add(teacherRecord.madrasaClass);
    (teacherRecord?.madrasaClasses || []).forEach((c) => {
      if (c) merged.add(c);
    });
    return allMadrasaClasses.filter((c) => merged.has(c));
  })();
  const [cls, setCls] = useState(initialCls || availableClasses[0] || '');
  const [date, setDate] = useState(initialDate || todayISO);
  const activeCls = availableClasses.includes(cls) ? cls : availableClasses[0] || '';
  const k = `${activeCls}|${date}`;
  const [draft, setDraft] = useState<Record<string, 'P' | 'A'>>({});
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingMarked, setEditingMarked] = useState(Boolean(initialEdit));
  const savedRecord = db.madrasaAtt?.[k];
  const isAlreadyMarked = Boolean(savedRecord && Object.keys(savedRecord).length > 0);

  useEffect(() => {
    setEditingMarked(Boolean(initialEdit));
  }, [k, initialEdit]);

  useEffect(() => {
    if (initialCls && availableClasses.includes(initialCls)) setCls(initialCls);
  }, [initialCls]);

  useEffect(() => {
    if (initialDate) setDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    const sv = db.madrasaAtt?.[k] || {};
    const next: Record<string, 'P' | 'A'> = {};
    for (const id of Object.keys(sv)) {
      next[id] = sv[id] === 'A' ? 'A' : 'P';
    }
    setDraft(next);
  }, [k, db.madrasaAtt]);

  if (me?.role === 'teacher' && !availableClasses.length) {
    return (
      <>
        <h2 className="t">Madrasa Attendance</h2>
        <p className="mut">
          No Madrasa class has been assigned to you as Class Teacher yet. Please ask Admin to assign your class in Madrasa Teachers.
        </p>
      </>
    );
  }

  if (!allMadrasaClasses.length) {
    return (
      <>
        <h2 className="t">Madrasa Attendance</h2>
        <p className="mut">
          No Madrasa classes added yet. Please add classes in <b>Madrasa Classes</b> first.
        </p>
      </>
    );
  }

  const holiday = holOn(db, date);

  const students = db.students
    .filter((s) => s.status !== 'Archived' && s.madrasaCls === activeCls)
    .sort(byGenderThenRoll);

  const sq = search.trim().toLowerCase();
  const visibleStudents = sq
    ? students.filter(
        (s) => s.name.toLowerCase().includes(sq) || (s.roll || '').toLowerCase().includes(sq)
      )
    : students;

  async function handleSave() {
    if (holiday) {
      onToast('This day is a holiday');
      return;
    }
    const rec: Record<string, 'P' | 'A'> = {};
    students.forEach((s) => {
      rec[s.id] = draft[s.id] === 'A' ? 'A' : 'P';
    });
    setSaving(true);
    try {
      await onUpdateDB((prev) => ({
        ...prev,
        madrasaAtt: { ...prev.madrasaAtt, [k]: rec },
      }));
      onToast('Madrasa attendance saved');
      setEditingMarked(false);
      onAfterSave?.();
    } finally {
      setSaving(false);
    }
  }

  if (holiday) {
    return (
      <>
        <h2 className="t">Madrasa Attendance</h2>
        <div className="fm">
          <select value={activeCls} onChange={(e) => setCls(e.target.value)}>
            {availableClasses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
        </div>
        <div className="demo">
          {date} is a holiday: {holiday.r}. Attendance is not taken on holidays.
        </div>
      </>
    );
  }

  return (
    <>
      <h2 className="t">Madrasa Attendance</h2>
      <div className="fm">
        <select value={activeCls} onChange={(e) => setCls(e.target.value)}>
          {availableClasses.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
      </div>
      {isAlreadyMarked && !editingMarked ? (
        <AlreadyMarkedNotice
          cls={activeCls}
          date={date}
          onUpdate={() => setEditingMarked(true)}
        />
      ) : students.length ? (
        <>
          <div className="fm">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student by name or roll no."
            />
          </div>
          <p className="mut">Everyone starts as Present. Tap a student to mark Absent.</p>
          {visibleStudents.length ? (
            <div className="wl">
              {visibleStudents.map((s) => {
              const ab = draft[s.id] === 'A';
              return (
                <div
                  key={s.id}
                  className={`wa${ab ? ' ab' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, [s.id]: ab ? 'P' : 'A' }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setDraft((prev) => ({ ...prev, [s.id]: ab ? 'P' : 'A' }));
                    }
                  }}
                >
                  <span className="rn">{s.roll || '-'}</span>
                  <span className="av">
                    {s.photo ? <img src={s.photo} alt="" /> : s.name.charAt(0)}
                  </span>
                  <b>{s.name}</b>
                  <small>{ab ? 'Absent' : 'Present'}</small>
                </div>
              );
            })}
            </div>
          ) : (
            <p className="mut">No matching students found.</p>
          )}
          <div
            style={{
              position: 'sticky',
              bottom: 0,
              zIndex: 10,
              background: 'var(--card)',
              border: '1px solid var(--line)',
              borderRadius: 14,
              padding: '12px 16px',
              marginTop: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              boxShadow: '0 -4px 18px rgba(0, 0, 0, 0.22)',
            }}
          >
            <span className="mut" style={{ fontSize: '0.9rem' }}>
              Present: <b>{students.filter((s) => draft[s.id] !== 'A').length}</b> · Absent:{' '}
              <b style={{ color: 'var(--red)' }}>
                {students.filter((s) => draft[s.id] === 'A').length}
              </b>
            </span>
            <button type="button" className="b" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save attendance'}
            </button>
          </div>
        </>
      ) : (
        <p className="mut">No students in this class yet. Register students first.</p>
      )}
    </>
  );
}

export function TeacherAttendanceTab({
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
  const [date, setDate] = useState(todayISO);
  if (me.role !== 'admin') {
    return (
      <>
        <h2 className="t">Teacher Attendance</h2>
        <p className="mut">Only the admin can manage Teacher attendance.</p>
      </>
    );
  }

  const saved = db.tatt?.[date] || {};
  const active = db.teachers.filter((t) => t.status !== 'Archived');
  const marked = Object.keys(saved).length;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const record: Record<string, 'P' | 'A'> = {};
    active.forEach((t) => {
      record[t.id] = fd.get(`status_${t.id}`) === 'A' ? 'A' : 'P';
    });
    await onUpdateDB((prev) => ({
      ...prev,
      tatt: { ...prev.tatt, [date]: record },
    }));
    onToast('Teacher attendance saved');
  }

  return (
    <>
      <h2 className="t">Teacher Attendance</h2>
      <p className="mut">Admin only: mark every Teacher present or absent for the selected date.</p>
      <div className="fm">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
      </div>
      {active.length ? (
        <form key={date} className="fm" style={{ display: 'block' }} onSubmit={handleSubmit}>
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Teacher</th>
                  <th>Email</th>
                  <th>Attendance</th>
                </tr>
                {active.map((t) => (
                  <tr key={t.id}>
                    <td>{t.name}</td>
                    <td>{t.email || '-'}</td>
                    <td>
                      <select name={`status_${t.id}`} defaultValue={saved[t.id] || 'P'}>
                        <option value="P">Present</option>
                        <option value="A">Absent</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="b">Save Teacher attendance</button>
        </form>
      ) : (
        <p className="mut">No Teachers registered yet.</p>
      )}
      <p className="mut">
        {marked} attendance record(s) saved for {date}.
      </p>
    </>
  );
}

export function MyAttendanceTab({ db, me }: { db: SchoolDB; me: SessionUser }) {
  const [month, setMonth] = useState(monthISO);
  if (me.role !== 'teacher') {
    return (
      <>
        <h2 className="t">My attendance</h2>
        <p className="mut">This page is available only to Teacher accounts.</p>
      </>
    );
  }
  const t = db.teachers.find((x) => x.id === me.id);
  if (!t) {
    return (
      <>
        <h2 className="t">My attendance</h2>
        <p className="mut">Teacher account not found.</p>
      </>
    );
  }

  const days = Object.keys(db.tatt || {})
    .filter((d) => d.slice(0, 7) === month && db.tatt[d]?.[me.id])
    .sort()
    .reverse();
  let present = 0;
  let absent = 0;
  days.forEach((d) => (db.tatt[d][me.id] === 'A' ? absent++ : present++));
  const rate = days.length ? Math.round((present / days.length) * 100) : 0;

  return (
    <>
      <h2 className="t">My attendance</h2>
      <p className="mut">
        {t.name} · {t.email || ''}
      </p>
      <div className="fm">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value || monthISO())} />
      </div>
      <div className="stats">
        <div className="stat">
          <b>{present}</b>
          <small>Present days</small>
        </div>
        <div className="stat">
          <b>{absent}</b>
          <small>Absent days</small>
        </div>
        <div className="stat">
          <b>{rate}%</b>
          <small>Attendance percentage</small>
        </div>
      </div>
      <h3>Attendance history</h3>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Date</th>
              <th>Status</th>
            </tr>
            {days.length ? (
              days.map((d) => {
                const st = db.tatt[d][me.id];
                return (
                  <tr key={d}>
                    <td>{d}</td>
                    <td style={{ color: st === 'A' ? 'var(--red)' : 'var(--green-d)' }}>
                      {st === 'A' ? 'Absent' : 'Present'}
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
    </>
  );
}
