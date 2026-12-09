'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  DAYS,
  dayPeriods,
  holOn,
  resizeImageToDataURL,
  teacherAssignedClasses,
  todayISO,
  uid,
} from '@/lib/helpers';
import type { PeriodEntry, SchoolDB, SessionUser, Teacher } from '@/types/school';

interface TeachersTabProps {
  db: SchoolDB;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

export function TeachersTab({ db, onUpdateDB, onToast }: TeachersTabProps) {
  async function handleAddTeacher(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const getStr = (k: string) => String(fd.get(k) || '').trim();
    const email = getStr('email');

    if (db.teachers.some((t) => t.email.toLowerCase() === email.toLowerCase())) {
      onToast('This email is already registered');
      return;
    }

    const photoInput = form.elements.namedItem('photo') as HTMLInputElement | null;
    const photoFile = photoInput?.files?.[0];
    let photo = '';
    if (photoFile) {
      try {
        photo = await resizeImageToDataURL(photoFile, 160, 0.7);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Invalid photo');
        return;
      }
    }

    const teacher: Teacher = {
      id: uid(),
      name: getStr('name'),
      phone: getStr('phone'),
      email,
      pw: getStr('pw'),
      gender: getStr('gender'),
      dob: getStr('dob'),
      address: getStr('address'),
      photo,
    };

    await onUpdateDB((prev) => ({ ...prev, teachers: [...prev.teachers, teacher] }));
    form.reset();
    onToast('Teacher registered');
  }

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>, tid: string) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const photo = await resizeImageToDataURL(file, 160, 0.7);
      await onUpdateDB((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) => (t.id === tid ? { ...t, photo } : t)),
      }));
      onToast('Photo updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update photo');
    }
  }

  async function handleRemoveTeacher(tid: string) {
    if (!window.confirm('Remove this teacher?')) return;
    await onUpdateDB((prev) => ({
      ...prev,
      teachers: prev.teachers.filter((t) => t.id !== tid),
    }));
  }

  return (
    <>
      <h2 className="t">Teachers</h2>
      <form className="fm" onSubmit={handleAddTeacher}>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Teacher name</small>
          <input name="name" required />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Photo</small>
          <input type="file" name="photo" accept="image/*" />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Phone number</small>
          <input name="phone" type="tel" inputMode="tel" />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Email (login ID)</small>
          <input name="email" type="email" required />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Login password</small>
          <input name="pw" type="password" required />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Gender</small>
          <select name="gender">
            <option value="">Select gender</option>
            <option>Male</option>
            <option>Female</option>
            <option>Other</option>
          </select>
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Date of birth</small>
          <input name="dob" type="date" />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <small className="mut">Address</small>
          <textarea name="address" rows={2} />
        </div>
        <button className="b" style={{ alignSelf: 'end' }}>
          Register Teacher
        </button>
      </form>

      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Photo</th>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Gender</th>
              <th>Date of birth</th>
              <th>Address</th>
              <th>Change photo</th>
              <th />
            </tr>
            {db.teachers.length ? (
              db.teachers.map((t) => (
                <tr key={t.id}>
                  <td>
                    <span className="av" style={{ width: 44, height: 44, fontSize: '1.2rem' }}>
                      {t.photo ? <img src={t.photo} alt="" /> : t.name.charAt(0)}
                    </span>
                  </td>
                  <td>{t.name}</td>
                  <td>{t.phone || '-'}</td>
                  <td>{t.email}</td>
                  <td>{t.gender || '-'}</td>
                  <td>{t.dob || '-'}</td>
                  <td>{t.address || '-'}</td>
                  <td>
                    <input type="file" accept="image/*" onChange={(e) => handlePhotoChange(e, t.id)} />
                  </td>
                  <td>
                    <button type="button" className="x" onClick={() => handleRemoveTeacher(t.id)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={9} className="mut">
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

interface ClassesTabProps {
  db: SchoolDB;
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}

export function ClassesTab({ db, onUpdateDB, onToast }: ClassesTabProps) {
  const [selectedCls, setSelectedCls] = useState(db.classes[0] || '');
  const [day, setDay] = useState(() => new Date().getDay());
  const [newClassName, setNewClassName] = useState('');

  const activeCls = db.classes.includes(selectedCls) ? selectedCls : db.classes[0] || '';
  const currentPeriod: PeriodEntry = (activeCls && dayPeriods(db, activeCls, day)[0]) || {};

  const [sub, setSub] = useState(currentPeriod.sub || '');
  const [teacherId, setTeacherId] = useState(currentPeriod.t || '');
  const [startTime, setStartTime] = useState(currentPeriod.s || '');
  const [endTime, setEndTime] = useState(currentPeriod.e || '');

  useEffect(() => {
    const p = (activeCls && dayPeriods(db, activeCls, day)[0]) || {};
    setSub(p.sub || '');
    setTeacherId(p.t || '');
    setStartTime(p.s || '');
    setEndTime(p.e || '');
  }, [activeCls, day, db]);

  async function handleAddClass(e: FormEvent) {
    e.preventDefault();
    const cn = newClassName.trim();
    if (!cn) {
      onToast('Enter a class name');
      return;
    }
    if (db.classes.some((c) => c.toLowerCase() === cn.toLowerCase())) {
      onToast('Class already exists');
      return;
    }
    await onUpdateDB((prev) => ({ ...prev, classes: [...prev.classes, cn] }));
    setSelectedCls(cn);
    setDay(0);
    setNewClassName('');
    onToast('Class added');
  }

  async function handleSaveDay() {
    if (!activeCls) return;
    const entry: PeriodEntry = { sub, t: teacherId, s: startTime, e: endTime };
    await onUpdateDB((prev) => ({
      ...prev,
      periods: { ...prev.periods, [activeCls]: [entry] },
      tt: {
        ...prev.tt,
        [activeCls]: {
          ...(prev.tt[activeCls] || {}),
          [day]: [entry],
        },
      },
    }));
    onToast(`Timetable saved for ${DAYS[day]}`);
  }

  async function handleCopyToAllDays() {
    if (!activeCls) return;
    const entry: PeriodEntry = { sub, t: teacherId, s: startTime, e: endTime };
    const allDays: Record<number, PeriodEntry[]> = {};
    for (let d = 0; d < 7; d++) {
      allDays[d] = [{ ...entry }];
    }
    await onUpdateDB((prev) => ({
      ...prev,
      periods: { ...prev.periods, [activeCls]: [{ ...entry }] },
      tt: { ...prev.tt, [activeCls]: allDays },
    }));
    onToast('Copied to all days');
  }

  async function handleRemoveClass(cls: string) {
    if (db.students.some((s) => s.cls === cls)) {
      onToast('Move or remove the students of this class first');
      return;
    }
    if (db.classes.length < 2) {
      onToast('Keep at least one class');
      return;
    }
    if (!window.confirm(`Remove class ${cls}?`)) return;
    await onUpdateDB((prev) => {
      const nextPeriods = { ...prev.periods };
      const nextTt = { ...prev.tt };
      delete nextPeriods[cls];
      delete nextTt[cls];
      return {
        ...prev,
        classes: prev.classes.filter((c) => c !== cls),
        periods: nextPeriods,
        tt: nextTt,
      };
    });
    if (activeCls === cls) {
      setSelectedCls(db.classes.find((c) => c !== cls) || '');
    }
  }

  return (
    <>
      <h2 className="t">Classes and timetable</h2>
      <form className="fm" onSubmit={handleAddClass}>
        <input
          value={newClassName}
          onChange={(e) => setNewClassName(e.target.value)}
          placeholder="Enter new class name (e.g. BS1)"
          required
        />
        <button className="b">Add class</button>
      </form>

      <div className="fm">
        <select value={activeCls} onChange={(e) => setSelectedCls(e.target.value)}>
          {db.classes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="fm" style={{ gap: 6 }}>
        {DAYS.map((name, idx) => (
          <button
            key={name}
            type="button"
            className="out"
            style={{
              margin: 0,
              flex: '0 0 auto',
              ...(idx === day
                ? { background: 'var(--green)', color: '#fff', borderColor: 'var(--green)' }
                : {}),
            }}
            onClick={() => setDay(idx)}
          >
            {name}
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
              <th>Start</th>
              <th>End</th>
            </tr>
            <tr>
              <td>Period 1</td>
              <td>
                <input
                  value={sub}
                  onChange={(e) => setSub(e.target.value)}
                  placeholder="Subject"
                />
              </td>
              <td>
                <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                  <option value="">Teacher</option>
                  {db.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </td>
              <td>
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="fm">
        <button type="button" className="b" onClick={handleSaveDay}>
          Save {DAYS[day]}
        </button>
        <button
          type="button"
          className="out"
          style={{ margin: 0, flex: '0 0 auto' }}
          onClick={handleCopyToAllDays}
        >
          Copy this day to all days
        </button>
      </div>

      <h3>Classes overview</h3>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Class</th>
              <th>Students</th>
              <th />
            </tr>
            {db.classes.map((c) => (
              <tr key={c}>
                <td>{c}</td>
                <td>{db.students.filter((x) => x.cls === c).length}</td>
                <td>
                  <button type="button" className="x" onClick={() => handleRemoveClass(c)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ClassesTimetableReadOnly({ db, me }: { db: SchoolDB; me: SessionUser }) {
  let classes: string[] = [];
  if (me.role === 'admin') {
    classes = [...(db.classes || [])];
  } else if (me.role === 'teacher') {
    classes = teacherAssignedClasses(db, me.id);
  } else {
    const st = db.students.find((s) => s.id === me.id);
    classes = st ? [st.cls] : [];
  }

  if (!classes.length) {
    return (
      <>
        <h2 className="t">Classes and timetable</h2>
        <p className="mut">No timetable is available for your account yet.</p>
      </>
    );
  }

  const rows: { day: string; cls: string; sub: string; teacher: string; time: string }[] = [];
  for (const c of classes) {
    for (let d = 0; d < 7; d++) {
      const schedule = (db.tt?.[c]?.[d]) || db.periods?.[c] || [];
      const p = schedule[0];
      if (!p || (!p.sub && !p.t && !p.s && !p.e)) continue;
      const teacherName = db.teachers.find((t) => t.id === p.t)?.name || '-';
      rows.push({
        day: DAYS[d],
        cls: c,
        sub: p.sub || '-',
        teacher: teacherName,
        time: `${p.s || '-'} - ${p.e || '-'}`,
      });
    }
  }

  return (
    <>
      <h2 className="t">Classes and timetable</h2>
      <p className="mut">Timetable in English, from Sunday to Saturday.</p>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Day</th>
              <th>Class</th>
              <th>Subject</th>
              <th>Teacher</th>
              <th>Time</th>
            </tr>
            {rows.length ? (
              rows.map((r, i) => (
                <tr key={`${r.day}-${r.cls}-${i}`}>
                  <td>{r.day}</td>
                  <td>{r.cls}</td>
                  <td>{r.sub}</td>
                  <td>{r.teacher}</td>
                  <td>{r.time}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="mut">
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

interface MyTimetableTabProps {
  db: SchoolDB;
  me: SessionUser;
  onGoAttendance: (cls: string, date: string, per: string) => void;
}

export function MyTimetableTab({ db, me, onGoAttendance }: MyTimetableTabProps) {
  const [pday, setPday] = useState(() => new Date().getDay());

  const dateForWeekday = (wd: number) => {
    const d = new Date();
    const z = (n: number) => ('0' + n).slice(-2);
    d.setDate(d.getDate() - ((d.getDay() - wd + 7) % 7));
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };

  const dt = dateForWeekday(pday);
  const isToday = dt === todayISO();
  const hl = holOn(db, dt);
  const now = new Date();
  const hm = `${('0' + now.getHours()).slice(-2)}:${('0' + now.getMinutes()).slice(-2)}`;
  const lab = new Date(dt + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const cards: { c: string; i: number; p: PeriodEntry }[] = [];
  for (const c of db.classes) {
    dayPeriods(db, c, pday).forEach((p, i) => {
      if (p && p.t === me.id) cards.push({ c, i, p });
    });
  }
  cards.sort((a, b) => (a.p.s || '99').localeCompare(b.p.s || '99') || a.i - b.i);

  return (
    <>
      <h2 className="t">My timetable</h2>
      <div className="fm" style={{ gap: 6 }}>
        {DAYS.map((n, i) => (
          <button
            key={n}
            type="button"
            className="out"
            style={{
              margin: 0,
              flex: '0 0 auto',
              ...(i === pday
                ? { background: 'var(--green)', color: '#fff', borderColor: 'var(--green)' }
                : {}),
            }}
            onClick={() => setPday(i)}
          >
            {n.slice(0, 3)}
            {i === new Date().getDay() ? ' •' : ''}
          </button>
        ))}
      </div>

      {!cards.length ? (
        <p className="mut">
          No periods for you on {DAYS[pday]}. The admin sets periods in Classes, and they will appear here.
        </p>
      ) : (
        cards.map((x) => {
          const isNow = isToday && x.p.s && x.p.e && hm >= x.p.s && hm <= x.p.e;
          const done = Boolean(db.att?.[`${x.c}|${dt}|p${x.i}`]);
          return (
            <div
              key={`${x.c}-${x.i}`}
              className="pcard"
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!hl) onGoAttendance(x.c, dt, String(x.i));
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !hl) {
                  e.preventDefault();
                  onGoAttendance(x.c, dt, String(x.i));
                }
              }}
            >
              <div className="pn">{x.i + 1}</div>
              <div className="pi">
                <b>
                  {x.c}
                  {x.p.sub ? ` · ${x.p.sub}` : ''}
                </b>
                <small>
                  {x.p.s ? `${x.p.s} - ${x.p.e || ''}` : 'Time not set'} · {lab}
                </small>
              </div>
              <span className={`pb${isNow ? ' now' : ''}`}>
                {hl ? 'Holiday' : `${isNow ? 'Now · ' : ''}${done ? 'Attendance marked' : 'Take attendance'}`}
              </span>
            </div>
          );
        })
      )}
    </>
  );
}
