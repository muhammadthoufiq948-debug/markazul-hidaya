'use client';

import { useState, type FormEvent } from 'react';
import * as XLSX from 'xlsx';
import {
  monthISO,
  monthlyRankings,
  safeDate,
  teacherAssignedClasses,
  todayISO,
  uid,
  yearlyRankings,
} from '@/lib/helpers';
import type { ExamMark, MonthlyMark, SchoolDB, SessionUser } from '@/types/school';

function CongratsBanner({ db, me, month }: { db: SchoolDB; me: SessionUser; month: string }) {
  const monthsMap: Record<string, true> = {};
  (db.marks || []).forEach((x) => {
    monthsMap[x.m] = true;
  });
  const sortedMonths = Object.keys(monthsMap).sort();
  if (!sortedMonths.length) return null;
  const targetMonth = monthsMap[month] ? month : sortedMonths[sortedMonths.length - 1];
  const top2 = monthlyRankings(db, targetMonth).slice(0, 2);
  if (!top2.length) return null;

  const medals = ['🥇', '🥈'];
  const titles = ['First rank', 'Second rank'];
  const myIndex = me.role === 'student' ? top2.findIndex((x) => x.sid === me.id) : -1;

  return (
    <>
      <div className="cg">
        <div className="conf" aria-hidden="true">
          {Array.from({ length: 26 }, (_, i) => {
            const colors = ['#ffffff', '#f2d58a', '#ff7a7a', '#7ad1ff', '#0a1a33'];
            return (
              <i
                key={i}
                style={{
                  left: `${i * 3.9}%`,
                  background: colors[i % 5],
                  animationDelay: `${(i % 7) * 0.35}s`,
                  animationDuration: `${3 + (i % 5) * 0.6}s`,
                }}
              />
            );
          })}
        </div>
        <h3>Congratulations!</h3>
        <p>Top students of {targetMonth}</p>
        <div className="cgr">
          {top2.map((x, i) => {
            const s = db.students.find((y) => y.id === x.sid);
            return (
              <div key={x.sid} className="cgc">
                <span className="av" style={{ width: 72, height: 72, fontSize: '2rem' }}>
                  {s?.photo ? <img src={s.photo} alt="" /> : (s?.name || '?').charAt(0)}
                </span>
                <div>
                  <div style={{ fontSize: '1.6rem' }}>{medals[i]}</div>
                  <b>{s ? s.name : '(removed)'}</b>
                  <br />
                  <small>
                    {titles[i]} · {Math.round(x.v * 10) / 10} marks
                    {s ? ` · ${s.cls}` : ''}
                  </small>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {myIndex >= 0 && (
        <div className="demo">
          Congratulations {me.name}! You secured {myIndex ? 'second' : 'first'} rank in {targetMonth}. Keep it up!
        </div>
      )}
    </>
  );
}

export function RankingsTab({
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
  const [month, setMonth] = useState(monthISO);
  const [importMonth, setImportMonth] = useState(monthISO);
  const [importMsg, setImportMsg] = useState('');
  const [markSid, setMarkSid] = useState(db.students[0]?.id || '');
  const [markScore, setMarkScore] = useState('');

  if (me.role !== 'admin') {
    const visibleStudents =
      me.role === 'teacher'
        ? (() => {
            const cls = teacherAssignedClasses(db, me.id);
            return db.students.filter((s) => s.status !== 'Archived' && cls.includes(s.cls));
          })()
        : db.students.filter((s) => s.id === me.id);

    const ids = new Set(visibleStudents.map((s) => s.id));
    const monthly = (db.marks || [])
      .filter((x) => ids.has(x.sid))
      .slice()
      .sort((a, b) => String(b.m).localeCompare(String(a.m)));
    const detailed = (db.examMarks || [])
      .filter((x) => ids.has(x.sid))
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    if (me.role === 'student') {
      return (
        <>
          <h2 className="t">My Rankings and Results</h2>
          <CongratsBanner db={db} me={me} month={month} />
          <h3>Monthly scores</h3>
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Month</th>
                  <th>Score</th>
                </tr>
                {monthly.length ? (
                  monthly.map((x, idx) => (
                    <tr key={`${x.m}-${idx}`}>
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
          <h3>Exam results</h3>
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Subject</th>
                  <th>Exam</th>
                  <th>Date</th>
                  <th>Marks</th>
                  <th>Percentage</th>
                </tr>
                {detailed.length ? (
                  detailed.map((x) => {
                    const pct = x.maximum ? Math.round((x.obtained / x.maximum) * 100) : 0;
                    return (
                      <tr key={x.id}>
                        <td>{x.subject}</td>
                        <td>{x.exam}</td>
                        <td>{safeDate(x.date)}</td>
                        <td>
                          {x.obtained} / {x.maximum}
                        </td>
                        <td>{pct}%</td>
                      </tr>
                    );
                  })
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

    return (
      <>
        <h2 className="t">Rankings</h2>
        <CongratsBanner db={db} me={me} month={month} />
        <p className="mut">Results for students in your assigned classes.</p>
        <h3>Monthly scores</h3>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Student</th>
                <th>Month</th>
                <th>Score</th>
              </tr>
              {monthly.length ? (
                monthly.map((x, idx) => {
                  const st = db.students.find((s) => s.id === x.sid);
                  return (
                    <tr key={`${x.sid}-${x.m}-${idx}`}>
                      <td>{st?.name || '-'}</td>
                      <td>{x.m}</td>
                      <td>{x.v}</td>
                    </tr>
                  );
                })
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
        <h3>Exam results</h3>
        <div className="tw">
          <table>
            <tbody>
              <tr>
                <th>Student</th>
                <th>Subject</th>
                <th>Exam</th>
                <th>Date</th>
                <th>Marks</th>
                <th>Percentage</th>
              </tr>
              {detailed.length ? (
                detailed.map((x) => {
                  const st = db.students.find((s) => s.id === x.sid);
                  const pct = x.maximum ? Math.round((x.obtained / x.maximum) * 100) : 0;
                  return (
                    <tr key={x.id}>
                      <td>{st?.name || '-'}</td>
                      <td>{x.subject}</td>
                      <td>{x.exam}</td>
                      <td>{safeDate(x.date)}</td>
                      <td>
                        {x.obtained} / {x.maximum}
                      </td>
                      <td>{pct}%</td>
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

  const activeSid = db.students.some((s) => s.id === markSid) ? markSid : db.students[0]?.id || '';
  const year = month.slice(0, 4);
  const mList = monthlyRankings(db, month);
  const yList = yearlyRankings(db, year);
  const nameOf = (id: string) => db.students.find((x) => x.id === id)?.name || '(removed)';

  async function handleSaveMark(e: FormEvent) {
    e.preventDefault();
    if (!activeSid) return;
    const v = parseFloat(markScore);
    if (isNaN(v) || v < 0 || v > 100) {
      onToast('Enter a valid score (0-100)');
      return;
    }
    await onUpdateDB((prev) => ({
      ...prev,
      marks: [...prev.marks.filter((x) => !(x.sid === activeSid && x.m === month)), { sid: activeSid, m: month, v }],
    }));
    setMarkScore('');
    onToast('Marks saved');
  }

  function handleDownloadTemplate() {
    const lines = ['Adm. no,Name,Class,Marks'];
    db.students.forEach((s) => {
      const cols = [s.adm || '', s.name || '', s.cls || '', ''].map((x) =>
        /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x
      );
      lines.push(cols.join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mark-list-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  async function handleUploadMarks(fileInput: HTMLInputElement | null) {
    const file = fileInput?.files?.[0];
    if (!file) {
      onToast('Choose a file first');
      return;
    }
    if (!importMonth) {
      onToast('Choose the month');
      return;
    }

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = (XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false }) as string[][]).filter(
        (r) => r.some((cell) => String(cell).trim() !== '')
      );
      if (rows.length < 2) {
        setImportMsg('The file has no data rows.');
        return;
      }

      const norm = (x: unknown) => String(x == null ? '' : x).toLowerCase().replace(/[^a-z0-9]/g, '');
      const headers = rows[0].map(norm);
      const ia = headers.findIndex((x) => x.includes('adm'));
      const inm = headers.findIndex((x) => x.includes('name'));
      const im = headers.findIndex((x) => x.includes('mark') || x.includes('score') || x.includes('total'));

      if (im < 0) {
        setImportMsg('Marks column not found. The first row must have a column named Marks.');
        return;
      }
      if (ia < 0 && inm < 0) {
        setImportMsg('Adm. no or Name column not found in the first row.');
        return;
      }

      let saved = 0;
      let blank = 0;
      const bad: string[] = [];
      const miss: string[] = [];
      const additions: MonthlyMark[] = [];

      rows.slice(1).forEach((r, k) => {
        const raw = String(r[im] == null ? '' : r[im]).trim();
        if (raw === '') {
          blank++;
          return;
        }
        const a = ia >= 0 ? String(r[ia] || '').trim().toLowerCase() : '';
        const nm = inm >= 0 ? String(r[inm] || '').trim().toLowerCase() : '';
        let st = a ? db.students.find((x) => String(x.adm || '').trim().toLowerCase() === a) : undefined;
        if (!st && nm) st = db.students.find((x) => String(x.name || '').trim().toLowerCase() === nm);
        const label = `${ia >= 0 && r[ia] ? r[ia] : ''} ${inm >= 0 && r[inm] ? r[inm] : ''}`.trim() || `row ${k + 2}`;
        if (!st) {
          miss.push(label);
          return;
        }
        const v = parseFloat(raw.replace(',', '.'));
        if (isNaN(v) || v < 0 || v > 100) {
          bad.push(`${label} (${raw})`);
          return;
        }
        additions.push({ sid: st.id, m: importMonth, v });
        saved++;
      });

      if (saved) {
        const addIds = new Set(additions.map((x) => x.sid));
        await onUpdateDB((prev) => ({
          ...prev,
          marks: [
            ...prev.marks.filter((x) => !(x.m === importMonth && addIds.has(x.sid))),
            ...additions,
          ],
        }));
        setMonth(importMonth);
      }

      let msg = `${saved} marks saved for ${importMonth}.`;
      if (blank) msg += ` ${blank} blank rows skipped.`;
      if (miss.length) {
        msg += ` Student not found: ${miss.slice(0, 15).join(', ')}${miss.length > 15 ? ` and ${miss.length - 15} more` : ''}.`;
      }
      if (bad.length) msg += ` Marks must be 0 to 100: ${bad.slice(0, 15).join(', ')}.`;
      setImportMsg(msg);
    } catch {
      setImportMsg('Could not read this Excel or CSV file.');
    }
  }

  return (
    <>
      <h2 className="t">Rankings</h2>
      <CongratsBanner db={db} me={me} month={month} />

      {db.students.length ? (
        <form className="fm" onSubmit={handleSaveMark}>
          <select value={activeSid} onChange={(e) => setMarkSid(e.target.value)}>
            {db.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value || monthISO())} required />
          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            value={markScore}
            onChange={(e) => setMarkScore(e.target.value)}
            placeholder="Score (0-100)"
            required
          />
          <button className="b">Save marks</button>
        </form>
      ) : (
        <p className="mut">Register students first.</p>
      )}

      <div className="fm">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value || monthISO())} />
      </div>

      <h3>Upload mark list</h3>
      <p className="mut">
        Upload an Excel (.xlsx) or CSV file. First row: Adm. no, Name, Marks (Adm. no or Name is enough). Choose the month, then upload.
      </p>
      <div className="fm">
        <input
          type="month"
          value={importMonth}
          onChange={(e) => setImportMonth(e.target.value || monthISO())}
        />
        <input type="file" id="mkf" accept=".csv,.xlsx,.xls" />
        <button
          type="button"
          className="b"
          onClick={() => handleUploadMarks(document.getElementById('mkf') as HTMLInputElement | null)}
        >
          Upload marks
        </button>
        <button
          type="button"
          className="out"
          style={{ margin: 0, flex: '0 0 auto' }}
          onClick={handleDownloadTemplate}
        >
          Download template
        </button>
      </div>
      {importMsg && (
        <p className="mut" style={{ margin: '8px 0 16px' }}>
          {importMsg}
        </p>
      )}

      <h3>Monthly ranking ({month})</h3>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Rank</th>
              <th>Student</th>
              <th>Score</th>
            </tr>
            {mList.length ? (
              mList.map((x, i) => (
                <tr key={x.sid} className={i === 0 ? 'top' : undefined}>
                  <td>{i + 1}</td>
                  <td>{nameOf(x.sid)}</td>
                  <td>{Math.round(x.v * 10) / 10}</td>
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

      <h3>Yearly ranking ({year}, average)</h3>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Rank</th>
              <th>Student</th>
              <th>Average</th>
            </tr>
            {yList.length ? (
              yList.map((x, i) => (
                <tr key={x.sid} className={i === 0 ? 'top' : undefined}>
                  <td>{i + 1}</td>
                  <td>{nameOf(x.sid)}</td>
                  <td>{Math.round(x.v * 10) / 10}</td>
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

const MADRASA_SUBJECTS = [
  "Qira'ath Raudha",
  'Nilav',
  'Poonilav',
  'Thadreeb Thilava',
  'Kithabath',
  'Thenilav',
  'Uloomuddeen',
  'Ahkamuthajveed',
  'Masailul Fiqh',
  'Quran Hifz',
  'Duroosu Islam',
  'Al Fiqh Islam',
  'Thazkiyathu Vildan',
] as const;

const STANDARD_EXAMS = ['FA1', 'FA2', 'FA3'] as const;

export function MarksTab({
  db,
  me,
  portal = 'school',
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  me: SessionUser;
  portal?: 'school' | 'madrasa';
  onUpdateDB: (updater: (prev: SchoolDB) => SchoolDB) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const isMadrasa = portal === 'madrasa';
  const canEdit = me.role === 'admin' || me.role === 'teacher';
  const [formClass, setFormClass] = useState('');
  const [markClass, setMarkClass] = useState('');
  const [examFilter, setExamFilter] = useState<'ALL' | 'FA1' | 'FA2' | 'FA3'>('ALL');
  const [editId, setEditId] = useState('');

  const allMarks: ExamMark[] = isMadrasa ? db.madrasaExamMarks || [] : db.examMarks || [];
  const classList = isMadrasa ? db.madrasaClasses || [] : db.classes || [];

  const allPortalStudents = db.students
    .filter((s) => s.status !== 'Archived' && (!isMadrasa || Boolean(s.madrasaCls)))
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const students = formClass
    ? allPortalStudents.filter((s) => (isMadrasa ? s.madrasaCls : s.cls) === formClass)
    : [];

  const editItem = editId ? allMarks.find((x) => x.id === editId) || null : null;

  const [sid, setSid] = useState(editItem?.sid || '');
  const [subject, setSubject] = useState(
    editItem?.subject || (isMadrasa ? MADRASA_SUBJECTS[0] : '')
  );
  const [customSubject, setCustomSubject] = useState('');
  const [exam, setExam] = useState(editItem?.exam || 'FA1');
  const [customExam, setCustomExam] = useState('');
  const [date, setDate] = useState(editItem?.date || todayISO());
  const [obtained, setObtained] = useState(editItem ? String(editItem.obtained) : '');
  const [maximum, setMaximum] = useState(editItem ? String(editItem.maximum) : '100');

  function startEdit(item: ExamMark) {
    const st = db.students.find((s) => s.id === item.sid);
    if (st) {
      setFormClass((isMadrasa ? st.madrasaCls : st.cls) || '');
    }
    setEditId(item.id);
    setSid(item.sid);
    if (isMadrasa && !MADRASA_SUBJECTS.includes(item.subject as (typeof MADRASA_SUBJECTS)[number])) {
      setSubject('__OTHER__');
      setCustomSubject(item.subject);
    } else {
      setSubject(item.subject);
      setCustomSubject('');
    }
    if (!STANDARD_EXAMS.includes(item.exam as (typeof STANDARD_EXAMS)[number])) {
      setExam('__OTHER__');
      setCustomExam(item.exam);
    } else {
      setExam(item.exam);
      setCustomExam('');
    }
    setDate(item.date);
    setObtained(String(item.obtained));
    setMaximum(String(item.maximum));
  }

  function resetForm() {
    setEditId('');
    setSubject(isMadrasa ? MADRASA_SUBJECTS[0] : '');
    setCustomSubject('');
    setExam('FA1');
    setCustomExam('');
    setDate(todayISO());
    setObtained('');
    setMaximum('100');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) {
      onToast('You do not have permission to add marks');
      return;
    }
    const chosenSid = students.some((s) => s.id === sid) ? sid : students[0]?.id || '';
    const resolvedSubject =
      isMadrasa && subject === '__OTHER__' ? customSubject.trim() : subject.trim();
    const resolvedExam = exam === '__OTHER__' ? customExam.trim() : exam.trim();
    const obt = Number(obtained);
    const max = Number(maximum);
    if (!chosenSid) {
      onToast('Choose a student');
      return;
    }
    if (
      !resolvedSubject ||
      !resolvedExam ||
      !date ||
      !isFinite(obt) ||
      !isFinite(max) ||
      max <= 0 ||
      obt < 0 ||
      obt > max
    ) {
      onToast('Check the subject, exam and marks values');
      return;
    }

    const entry: ExamMark = {
      id: editId || uid(),
      sid: chosenSid,
      subject: resolvedSubject,
      exam: resolvedExam,
      date,
      obtained: obt,
      maximum: max,
      by: me.name,
    };

    await onUpdateDB((prev) => {
      const list = (isMadrasa ? prev.madrasaExamMarks : prev.examMarks) || [];
      const nextList =
        editId && list.some((x) => x.id === editId)
          ? list.map((x) => (x.id === editId ? entry : x))
          : [...list, entry];
      return isMadrasa ? { ...prev, madrasaExamMarks: nextList } : { ...prev, examMarks: nextList };
    });

    onToast(editId ? 'Marks updated' : 'Marks saved');
    resetForm();
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this marks entry?')) return;
    await onUpdateDB((prev) => {
      const nextList = ((isMadrasa ? prev.madrasaExamMarks : prev.examMarks) || []).filter(
        (x) => x.id !== id
      );
      return isMadrasa ? { ...prev, madrasaExamMarks: nextList } : { ...prev, examMarks: nextList };
    });
    onToast('Marks deleted');
  }

  const filtered = allMarks
    .filter((x) => {
      const st = db.students.find((s) => s.id === x.sid);
      const stCls = st ? (isMadrasa ? st.madrasaCls : st.cls) : '';
      const matchesClass = !markClass || stCls === markClass;
      const matchesExam =
        examFilter === 'ALL' || x.exam.trim().toUpperCase() === examFilter;
      return matchesClass && matchesExam;
    })
    .slice()
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  return (
    <>
      <h2 className="t">{isMadrasa ? 'Madrasa Marks' : 'Student Marks'}</h2>
      <p className="mut">
        Marks are visible to all signed-in users. Only Admin and Teachers can add, edit or delete marks.
      </p>

      {canEdit && (
        <>
          <h3>{editId ? 'Edit marks' : isMadrasa ? 'Add madrasa marks' : 'Add student marks'}</h3>
          {allPortalStudents.length ? (
            <form className="fm" onSubmit={handleSubmit}>
              <div style={{ flex: '1 1 160px' }}>
                <small className="mut">Class</small>
                <select
                  value={formClass}
                  onChange={(e) => {
                    setFormClass(e.target.value);
                    setSid('');
                  }}
                  required
                >
                  <option value="">Select Class</option>
                  {classList.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ flex: '1 1 190px' }}>
                <small className="mut">Student</small>
                <select
                  value={students.some((s) => s.id === sid) ? sid : students[0]?.id || ''}
                  onChange={(e) => setSid(e.target.value)}
                  required
                  disabled={!formClass || !students.length}
                >
                  {!formClass ? (
                    <option value="">Select class first</option>
                  ) : students.length ? (
                    students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({isMadrasa ? s.madrasaCls : s.cls})
                      </option>
                    ))
                  ) : (
                    <option value="">No students in this class</option>
                  )}
                </select>
              </div>
              <div style={{ flex: '1 1 170px' }}>
                <small className="mut">Subject</small>
                {isMadrasa ? (
                  <>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      required
                    >
                      {MADRASA_SUBJECTS.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                      <option value="__OTHER__">Other (Custom)</option>
                    </select>
                    {subject === '__OTHER__' && (
                      <input
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        required
                        placeholder="Enter subject name"
                        style={{ marginTop: '6px' }}
                      />
                    )}
                  </>
                ) : (
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                    placeholder="e.g. English"
                  />
                )}
              </div>
              <div style={{ flex: '1 1 150px' }}>
                <small className="mut">Exam</small>
                <select value={exam} onChange={(e) => setExam(e.target.value)} required>
                  {STANDARD_EXAMS.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                  <option value="__OTHER__">Other (Custom)</option>
                </select>
                {exam === '__OTHER__' && (
                  <input
                    value={customExam}
                    onChange={(e) => setCustomExam(e.target.value)}
                    required
                    placeholder="e.g. Monthly Test"
                    style={{ marginTop: '6px' }}
                  />
                )}
              </div>
              <div style={{ flex: '1 1 145px' }}>
                <small className="mut">Exam date</small>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div style={{ flex: '1 1 125px' }}>
                <small className="mut">Marks obtained</small>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={obtained}
                  onChange={(e) => setObtained(e.target.value)}
                  required
                  placeholder="Obtained"
                />
              </div>
              <div style={{ flex: '1 1 125px' }}>
                <small className="mut">Maximum marks</small>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={maximum}
                  onChange={(e) => setMaximum(e.target.value)}
                  required
                />
              </div>
              <button className="b" style={{ alignSelf: 'end' }}>
                {editId ? 'Update marks' : 'Save marks'}
              </button>
              {editId && (
                <button
                  type="button"
                  className="out"
                  style={{ margin: 0, alignSelf: 'end' }}
                  onClick={resetForm}
                >
                  Cancel
                </button>
              )}
            </form>
          ) : (
            <p className="mut">
              {isMadrasa
                ? 'Register Madrasa students first to add marks.'
                : 'Register students first to add marks.'}
            </p>
          )}
        </>
      )}

      <h3>{isMadrasa ? 'All madrasa marks' : 'All student marks'}</h3>
      <div className="fm" style={{ alignItems: 'center' }}>
        <select
          value={markClass}
          onChange={(e) => setMarkClass(e.target.value)}
          style={{ flex: '1 1 200px' }}
        >
          <option value="">All classes</option>
          {classList.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {(['ALL', ...STANDARD_EXAMS] as const).map((ex) => (
          <button
            key={ex}
            type="button"
            className={examFilter === ex ? 'b' : 'out'}
            onClick={() => setExamFilter(ex)}
          >
            {ex === 'ALL' ? 'All Exams' : ex}
          </button>
        ))}
      </div>
      <div className="tw">
        <table>
          <tbody>
            <tr>
              <th>Student</th>
              <th>Class</th>
              <th>Subject</th>
              <th>Exam</th>
              <th>Marks</th>
              <th>Percentage</th>
              <th>Date</th>
              {canEdit && <th>Action</th>}
            </tr>
            {filtered.length ? (
              filtered.map((x) => {
                const st = db.students.find((s) => s.id === x.sid);
                const stCls = st ? (isMadrasa ? st.madrasaCls || '-' : st.cls || '-') : '-';
                const pct = x.maximum > 0 ? (Number(x.obtained) / Number(x.maximum)) * 100 : 0;
                return (
                  <tr key={x.id}>
                    <td>{st ? st.name : '(removed student)'}</td>
                    <td>{stCls}</td>
                    <td>{x.subject}</td>
                    <td>{x.exam}</td>
                    <td>
                      {x.obtained} / {x.maximum}
                    </td>
                    <td>{pct.toFixed(1)}%</td>
                    <td>{x.date}</td>
                    {canEdit && (
                      <td>
                        <button type="button" className="b" onClick={() => startEdit(x)}>
                          Edit
                        </button>{' '}
                        <button type="button" className="x" onClick={() => handleDelete(x.id)}>
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={canEdit ? 8 : 7} className="mut">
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
