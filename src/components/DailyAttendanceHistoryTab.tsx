'use client';

import { useState } from 'react';
import { byGenderThenRoll, holOn, teacherAssignedClasses, todayISO } from '@/lib/helpers';
import {
  buildClassMonthlyRegisterHTML,
  buildStudentAttendanceDetailHTML,
  openHtmlWindow,
} from '@/lib/printables';
import type { AttendanceStatus, SchoolDB, SessionUser } from '@/types/school';

interface DailyAttendanceHistoryTabProps {
  db: SchoolDB;
  me: SessionUser;
  onUpdateAttendance: (cls: string, date: string, portal: 'school' | 'madrasa') => void;
  onToast?: (msg: string) => void;
}

interface ClassRow {
  key: string;
  cls: string;
  portal: 'School' | 'Madrasa';
}

function getMonthWorkingDates(
  db: SchoolDB,
  cls: string,
  portal: 'School' | 'Madrasa',
  month: string
): string[] {
  const dates = new Set<string>();
  const source = portal === 'Madrasa' ? db.madrasaAtt || {} : db.att || {};
  for (const k of Object.keys(source)) {
    const [c, d] = k.split('|');
    if ((c || '').trim() === cls.trim() && d && d.startsWith(month) && Object.keys(source[k] || {}).length) {
      dates.add(d);
    }
  }
  return Array.from(dates).sort().reverse();
}

function getRecordForDate(
  db: SchoolDB,
  cls: string,
  portal: 'School' | 'Madrasa',
  date: string
): Record<string, AttendanceStatus> | undefined {
  if (portal === 'Madrasa') {
    return db.madrasaAtt?.[`${cls}|${date}`];
  }
  const prefix = `${cls}|${date}`;
  const matchingKey = Object.keys(db.att || {}).find(
    (k) => k === prefix || k.startsWith(`${prefix}|`)
  );
  return matchingKey ? db.att[matchingKey] : undefined;
}

export function DailyAttendanceHistoryTab({
  db,
  me,
  onUpdateAttendance,
  onToast,
}: DailyAttendanceHistoryTabProps) {
  const [histDate, setHistDate] = useState<string>(todayISO);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'A' | 'P'>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [lookupClassKey, setLookupClassKey] = useState<string>('ALL');
  const [lookupQuery, setLookupQuery] = useState<string>('');
  const [lookupStudentId, setLookupStudentId] = useState<string>('');
  const [lookupMonth, setLookupMonth] = useState<string>('');
  const histMonth = histDate.slice(0, 7);
  const activeLookupMonth = lookupMonth || histMonth;

  const activeStudents = (db.students || []).filter((st) => st.status !== 'Archived');
  const canEdit = me.role === 'admin' || me.role === 'teacher';

  if (me.role === 'student') {
    const st = (db.students || []).find((x) => x.id === me.id);
    if (!st) {
      return (
        <>
          <h2 className="t">Daily Attendance History</h2>
          <p className="mut">Student account not found.</p>
        </>
      );
    }

    const studentClasses: ClassRow[] = [
      ...(st.cls ? [{ key: `school-${st.cls}`, cls: st.cls, portal: 'School' as const }] : []),
      ...(st.madrasaCls
        ? [{ key: `madrasa-${st.madrasaCls}`, cls: st.madrasaCls, portal: 'Madrasa' as const }]
        : []),
    ];

    const studentHistoryRows = studentClasses.flatMap((row) => {
      const dates = getMonthWorkingDates(db, row.cls, row.portal, histMonth);
      return dates.map((d) => {
        const rec = getRecordForDate(db, row.cls, row.portal, d);
        const status = rec?.[st.id];
        return {
          key: `${row.key}-${d}`,
          date: d,
          cls: row.cls,
          portal: row.portal,
          status: status === 'A' ? 'Absent' : status === 'P' ? 'Present' : '-',
          isAbsent: status === 'A',
          isPresent: status === 'P',
        };
      });
    });

    const workingDaysSet = new Set(studentHistoryRows.map((r) => `${r.portal}-${r.date}`));
    const workingDays = workingDaysSet.size;
    const presentCount = studentHistoryRows.filter((r) => r.isPresent).length;
    const absentCount = studentHistoryRows.filter((r) => r.isAbsent).length;
    const totalMarked = presentCount + absentCount;
    const pct = totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0;
    const histHoliday = holOn(db, histDate);

    return (
      <>
        <h2 className="t">Daily Attendance History</h2>
        <div className="fm" style={{ alignItems: 'center' }}>
          <input
            type="date"
            value={histDate}
            onChange={(e) => setHistDate(e.target.value || todayISO())}
            aria-label="Attendance history date"
            style={{ flex: '0 1 200px' }}
          />
        </div>
        {histHoliday && (
          <div className="demo">
            {histDate} is a holiday: {histHoliday.r}.
          </div>
        )}
        <div className="stats">
          <div className="stat">
            <b>{workingDays}</b>
            <small>Working days ({histMonth})</small>
          </div>
          <div className="stat">
            <b>{presentCount}</b>
            <small>Present count</small>
          </div>
          <div className="stat">
            <b>{absentCount}</b>
            <small>Absent count</small>
          </div>
          <div className="stat">
            <b>{pct}%</b>
            <small>Attendance %</small>
          </div>
        </div>

        <h3>Daily History ({histMonth})</h3>
        {studentHistoryRows.length ? (
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Date</th>
                  <th>Class</th>
                  <th>Status</th>
                </tr>
                {studentHistoryRows.map((r) => (
                  <tr key={r.key}>
                    <td>{r.date}</td>
                    <td>
                      {r.cls}
                      {r.portal === 'Madrasa' ? ' (Madrasa)' : ''}
                    </td>
                    <td
                      style={{
                        color: r.isAbsent ? 'var(--red)' : r.isPresent ? 'var(--green)' : undefined,
                        fontWeight: 600,
                      }}
                    >
                      {r.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mut">No attendance recorded for {histMonth} yet.</p>
        )}
      </>
    );
  }

  let schoolClasses: string[] = [];
  let madrasaClasses: string[] = [];

  if (me.role === 'admin') {
    schoolClasses = db.classes || [];
    madrasaClasses = me.portal === 'college' ? [] : db.madrasaClasses || [];
  } else {
    schoolClasses = teacherAssignedClasses(db, me.id);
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
    madrasaClasses = (db.madrasaClasses || []).filter((c) => madrasaSet.has(c));
  }

  const classRows: ClassRow[] = [
    ...schoolClasses.map((cls) => ({
      key: `school-${cls}`,
      cls,
      portal: 'School' as const,
    })),
    ...madrasaClasses.map((cls) => ({
      key: `madrasa-${cls}`,
      cls,
      portal: 'Madrasa' as const,
    })),
  ];

  const histHoliday = holOn(db, histDate);

  const recentDateSet = new Set<string>();
  const monthWorkingDateSet = new Set<string>();
  for (const row of classRows) {
    const dates = getMonthWorkingDates(db, row.cls, row.portal, histMonth);
    for (const d of dates) {
      monthWorkingDateSet.add(d);
      recentDateSet.add(d);
    }
  }
  // Also include recent dates from earlier months if current month has fewer than 7
  for (const row of classRows) {
    const source = row.portal === 'Madrasa' ? db.madrasaAtt || {} : db.att || {};
    for (const k of Object.keys(source)) {
      const [c, d] = k.split('|');
      if ((c || '').trim() === row.cls.trim() && d && Object.keys(source[k] || {}).length) {
        recentDateSet.add(d);
      }
    }
  }
  const recentDates = Array.from(recentDateSet).sort().reverse().slice(0, 7);

  const dailySummaries = classRows.map((row) => {
    const clsStudents = activeStudents
      .filter((st) => (row.portal === 'Madrasa' ? st.madrasaCls === row.cls : st.cls === row.cls))
      .sort(byGenderThenRoll);

    const workingDays = getMonthWorkingDates(db, row.cls, row.portal, histMonth).length;
    const rec = getRecordForDate(db, row.cls, row.portal, histDate);

    let present = 0;
    let absent = 0;
    if (rec) {
      for (const st of clsStudents) {
        const v = rec[st.id];
        if (v === 'A') absent++;
        else if (v === 'P') present++;
      }
    }

    const totalMarked = present + absent;
    const pct = totalMarked > 0 ? Math.round((present / totalMarked) * 100) : 0;

    return {
      ...row,
      totalStudents: clsStudents.length,
      workingDays,
      marked: Boolean(rec && Object.keys(rec).length),
      present,
      absent,
      pct,
      clsStudents,
      rec,
    };
  });

  const totalWorkingDays = monthWorkingDateSet.size;
  const totalPresent = dailySummaries.reduce((acc, s) => acc + s.present, 0);
  const totalAbsent = dailySummaries.reduce((acc, s) => acc + s.absent, 0);
  const totalMarkedAll = totalPresent + totalAbsent;
  const overallPct = totalMarkedAll > 0 ? Math.round((totalPresent / totalMarkedAll) * 100) : 0;

  // All marked entries in the selected month (e.g. from Dec 1 onwards)
  const monthHistoryEntries = classRows
    .flatMap((row) => {
      const clsStudents = activeStudents.filter((st) =>
        row.portal === 'Madrasa' ? st.madrasaCls === row.cls : st.cls === row.cls
      );
      const dates = getMonthWorkingDates(db, row.cls, row.portal, histMonth);
      return dates.map((d) => {
        const rec = getRecordForDate(db, row.cls, row.portal, d);
        let present = 0;
        let absent = 0;
        if (rec) {
          for (const st of clsStudents) {
            const v = rec[st.id];
            if (v === 'A') absent++;
            else if (v === 'P') present++;
          }
        }
        const totalMarked = present + absent;
        const pct = totalMarked > 0 ? Math.round((present / totalMarked) * 100) : 0;
        return {
          key: `${row.key}-${d}`,
          date: d,
          cls: row.cls,
          portal: row.portal,
          present,
          absent,
          pct,
        };
      });
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.cls.localeCompare(b.cls)));

  const activeClassFilter = classRows.some((r) => r.key === classFilter) ? classFilter : 'ALL';
  const detailsSummaries =
    activeClassFilter === 'ALL'
      ? dailySummaries
      : dailySummaries.filter((sum) => sum.key === activeClassFilter);
  const detailsPresent = detailsSummaries.reduce((acc, s) => acc + s.present, 0);
  const detailsAbsent = detailsSummaries.reduce((acc, s) => acc + s.absent, 0);
  const detailsMarkedAll = detailsPresent + detailsAbsent;

  const dailyDetails = detailsSummaries.flatMap((sum) => {
    if (!sum.rec) return [];
    const monthDates = getMonthWorkingDates(db, sum.cls, sum.portal, histMonth);
    const monthRecords = monthDates.map((d) => getRecordForDate(db, sum.cls, sum.portal, d));
    return sum.clsStudents
      .filter((st) => {
        const status = sum.rec?.[st.id];
        if (status !== 'A' && status !== 'P') return false;
        if (statusFilter === 'A') return status === 'A';
        if (statusFilter === 'P') return status === 'P';
        return true;
      })
      .map((st) => {
        let monthPresent = 0;
        let monthAbsent = 0;
        for (const rec of monthRecords) {
          const v = rec?.[st.id];
          if (v === 'P') monthPresent++;
          else if (v === 'A') monthAbsent++;
        }
        return {
          id: `${sum.key}-${st.id}`,
          roll: st.roll || '-',
          name: st.name,
          cls: sum.cls,
          status: sum.rec?.[st.id] as AttendanceStatus,
          monthPresent,
          monthAbsent,
        };
      });
  });

  const activeLookupClassKey = classRows.some((r) => r.key === lookupClassKey)
    ? lookupClassKey
    : 'ALL';
  const lookupClassRows =
    activeLookupClassKey === 'ALL'
      ? classRows
      : classRows.filter((r) => r.key === activeLookupClassKey);

  const lookupPoolMap = new Map<string, (typeof activeStudents)[number]>();
  for (const row of lookupClassRows) {
    for (const st of activeStudents) {
      const matches = row.portal === 'Madrasa' ? st.madrasaCls === row.cls : st.cls === row.cls;
      if (matches && !lookupPoolMap.has(st.id)) {
        lookupPoolMap.set(st.id, st);
      }
    }
  }
  const lq = lookupQuery.trim().toLowerCase();
  const lookupStudents = Array.from(lookupPoolMap.values())
    .sort(byGenderThenRoll)
    .filter((st) =>
      lq ? st.name.toLowerCase().includes(lq) || (st.roll || '').toLowerCase().includes(lq) : true
    );
  const selectedLookupStudent =
    lookupStudents.find((st) => st.id === lookupStudentId) ||
    (lq && lookupStudents.length === 1 ? lookupStudents[0] : undefined);

  const studentLookupRows = selectedLookupStudent
    ? lookupClassRows
        .filter((row) =>
          row.portal === 'Madrasa'
            ? selectedLookupStudent.madrasaCls === row.cls
            : selectedLookupStudent.cls === row.cls
        )
        .map((row) => {
          const monthDates = getMonthWorkingDates(db, row.cls, row.portal, activeLookupMonth);
          let present = 0;
          let absent = 0;
          for (const d of monthDates) {
            const rec = getRecordForDate(db, row.cls, row.portal, d);
            const v = rec?.[selectedLookupStudent.id];
            if (v === 'P') present++;
            else if (v === 'A') absent++;
          }
          const source = row.portal === 'Madrasa' ? db.madrasaAtt || {} : db.att || {};
          const allMonthsSet = new Set<string>();
          for (const k of Object.keys(source)) {
            const [c, d] = k.split('|');
            if ((c || '').trim() === row.cls.trim() && d && Object.keys(source[k] || {}).length) {
              allMonthsSet.add(d.slice(0, 7));
            }
          }
          const monthBreakdown = Array.from(allMonthsSet)
            .sort()
            .reverse()
            .map((m) => {
              const mDates = getMonthWorkingDates(db, row.cls, row.portal, m);
              let mp = 0;
              let ma = 0;
              for (const d of mDates) {
                const rec = getRecordForDate(db, row.cls, row.portal, d);
                const v = rec?.[selectedLookupStudent.id];
                if (v === 'P') mp++;
                else if (v === 'A') ma++;
              }
              const mTotal = mp + ma;
              return {
                key: `${row.key}-${m}`,
                rowKey: row.key,
                month: m,
                cls: row.cls,
                portal: row.portal,
                workingDays: mDates.length,
                present: mp,
                absent: ma,
                pct: mTotal > 0 ? Math.round((mp / mTotal) * 100) : 0,
              };
            });
          return {
            key: row.key,
            cls: row.cls,
            portal: row.portal,
            workingDays: monthDates.length,
            present,
            absent,
            monthBreakdown,
          };
        })
    : [];

  const lookupWorkingDays = studentLookupRows.reduce((acc, r) => acc + r.workingDays, 0);
  const lookupPresent = studentLookupRows.reduce((acc, r) => acc + r.present, 0);
  const lookupAbsent = studentLookupRows.reduce((acc, r) => acc + r.absent, 0);
  const lookupMarked = lookupPresent + lookupAbsent;
  const lookupPct = lookupMarked > 0 ? Math.round((lookupPresent / lookupMarked) * 100) : 0;
  const lookupMonthBreakdown = studentLookupRows
    .flatMap((r) => r.monthBreakdown)
    .sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : a.cls.localeCompare(b.cls)));

  function getStudentDateEntries(month: string, filterRowKey?: string) {
    if (!selectedLookupStudent) return [];
    const targetRows = filterRowKey
      ? lookupClassRows.filter((r) => r.key === filterRowKey)
      : lookupClassRows.filter((row) =>
          row.portal === 'Madrasa'
            ? selectedLookupStudent.madrasaCls === row.cls
            : selectedLookupStudent.cls === row.cls
        );
    const entries: { date: string; classLabel: string; status: 'Present' | 'Absent' | 'Leave' }[] =
      [];
    for (const row of targetRows) {
      const mDates = getMonthWorkingDates(db, row.cls, row.portal, month);
      for (const d of mDates) {
        const rec = getRecordForDate(db, row.cls, row.portal, d);
        const v = rec?.[selectedLookupStudent.id];
        if (v === 'P' || v === 'A' || v === 'L') {
          entries.push({
            date: d,
            classLabel: `${row.cls}${row.portal === 'Madrasa' ? ' (Madrasa)' : ''}`,
            status: v === 'A' ? 'Absent' : v === 'L' ? 'Leave' : 'Present',
          });
        }
      }
    }
    return entries.sort(
      (a, b) => a.date.localeCompare(b.date) || a.classLabel.localeCompare(b.classLabel)
    );
  }

  const lookupDateEntries = getStudentDateEntries(activeLookupMonth);

  function handlePrintStudentPDF(month: string, filterRowKey?: string) {
    if (!selectedLookupStudent) return;
    const entries = getStudentDateEntries(month, filterRowKey);
    const html = buildStudentAttendanceDetailHTML(db, selectedLookupStudent, month, entries);
    if (!openHtmlWindow(html, true)) {
      onToast?.('Please allow pop-ups to print or save PDF');
    }
  }

  function handlePrintClassRegisterPDF(row: ClassRow, month: string) {
    const monthDates = getMonthWorkingDates(db, row.cls, row.portal, month).sort();
    const clsStudents = activeStudents
      .filter((st) => (row.portal === 'Madrasa' ? st.madrasaCls === row.cls : st.cls === row.cls))
      .sort(byGenderThenRoll);
    const recordsByDate: Record<string, Record<string, AttendanceStatus> | undefined> = {};
    for (const d of monthDates) {
      recordsByDate[d] = getRecordForDate(db, row.cls, row.portal, d);
    }
    const html = buildClassMonthlyRegisterHTML(
      db,
      row.cls,
      row.portal,
      month,
      monthDates,
      clsStudents,
      recordsByDate
    );
    if (!openHtmlWindow(html, true)) {
      onToast?.('Please allow pop-ups to print or save PDF');
    }
  }

  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '12px',
        }}
      >
        <h2 className="t" style={{ margin: 0 }}>
          Daily Attendance History &amp; Update
        </h2>
        {classRows.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <select
              value={activeLookupClassKey}
              onChange={(e) => {
                setLookupClassKey(e.target.value);
                setLookupStudentId('');
              }}
              aria-label="Select class for student attendance lookup"
              style={{ width: 'auto', minWidth: '150px' }}
            >
              <option value="ALL">All Classes</option>
              {classRows.map((row) => (
                <option key={row.key} value={row.key}>
                  {row.cls}
                  {row.portal === 'Madrasa' ? ' (Madrasa)' : ''}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => {
                setLookupQuery(e.target.value);
                setLookupStudentId('');
              }}
              placeholder="Search student name..."
              aria-label="Search student by name or roll"
              style={{ width: 'auto', minWidth: '170px' }}
            />
            <select
              value={selectedLookupStudent?.id || ''}
              onChange={(e) => setLookupStudentId(e.target.value)}
              aria-label="Select student for attendance summary"
              style={{ width: 'auto', minWidth: '190px' }}
            >
              <option value="">Select Student ({lookupStudents.length})</option>
              {lookupStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.roll ? `${st.roll} · ` : ''}
                  {st.name}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={activeLookupMonth}
              onChange={(e) => setLookupMonth(e.target.value || histMonth)}
              aria-label="Select month for student attendance"
              style={{ width: 'auto' }}
            />
            {activeLookupClassKey !== 'ALL' && lookupClassRows[0] && (
              <button
                type="button"
                className="b"
                onClick={() => handlePrintClassRegisterPDF(lookupClassRows[0], activeLookupMonth)}
              >
                Class Register PDF
              </button>
            )}
          </div>
        )}
      </div>

      {selectedLookupStudent && (
        <div
          className="tw"
          style={{
            padding: '16px',
            marginBottom: '18px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: '12px',
            }}
          >
            <div>
              <b style={{ fontSize: '1.05rem' }}>
                {selectedLookupStudent.roll ? `${selectedLookupStudent.roll} · ` : ''}
                {selectedLookupStudent.name}
              </b>
              <div className="mut" style={{ fontSize: '0.88rem' }}>
                {[
                  selectedLookupStudent.cls ? `School: ${selectedLookupStudent.cls}` : '',
                  selectedLookupStudent.madrasaCls
                    ? `Madrasa: ${selectedLookupStudent.madrasaCls}`
                    : '',
                  `Month: ${activeLookupMonth}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="b"
                onClick={() => handlePrintStudentPDF(activeLookupMonth)}
              >
                Print / Save as PDF
              </button>
              <button
                type="button"
                className="out"
                onClick={() => {
                  setLookupStudentId('');
                  setLookupQuery('');
                }}
              >
                Clear
              </button>
            </div>
          </div>

          <div className="stats" style={{ marginBottom: '12px' }}>
            <div className="stat">
              <b>{lookupWorkingDays}</b>
              <small>Working days ({activeLookupMonth})</small>
            </div>
            <div className="stat">
              <b style={{ color: 'var(--green)' }}>{lookupPresent}</b>
              <small>Present</small>
            </div>
            <div className="stat">
              <b style={{ color: 'var(--red)' }}>{lookupAbsent}</b>
              <small>Absent</small>
            </div>
            <div className="stat">
              <b>{lookupPct}%</b>
              <small>Attendance %</small>
            </div>
          </div>

          {lookupMonthBreakdown.length > 0 && (
            <div className="tw" style={{ marginBottom: '12px' }}>
              <table>
                <tbody>
                  <tr>
                    <th>Month</th>
                    <th>Class</th>
                    <th>Working days</th>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>Percentage</th>
                    <th>PDF</th>
                  </tr>
                  {lookupMonthBreakdown.map((m) => (
                    <tr key={m.key}>
                      <td>{m.month}</td>
                      <td>
                        {m.cls}
                        {m.portal === 'Madrasa' ? ' (Madrasa)' : ''}
                      </td>
                      <td>{m.workingDays}</td>
                      <td style={{ color: 'var(--green)', fontWeight: 600 }}>{m.present}</td>
                      <td
                        style={{
                          color: m.absent > 0 ? 'var(--red)' : undefined,
                          fontWeight: 600,
                        }}
                      >
                        {m.absent}
                      </td>
                      <td>{m.pct}%</td>
                      <td>
                        <button
                          type="button"
                          className="b"
                          onClick={() => handlePrintStudentPDF(m.month, m.rowKey)}
                        >
                          Print PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {lookupDateEntries.length > 0 && (
            <div className="tw">
              <table>
                <tbody>
                  <tr>
                    <th>Date ({activeLookupMonth})</th>
                    <th>Class</th>
                    <th>Status</th>
                  </tr>
                  {lookupDateEntries.map((entry, idx) => (
                    <tr key={`${entry.date}-${entry.classLabel}-${idx}`}>
                      <td>{entry.date}</td>
                      <td>{entry.classLabel}</td>
                      <td
                        style={{
                          color:
                            entry.status === 'Absent'
                              ? 'var(--red)'
                              : entry.status === 'Leave'
                                ? '#b7791f'
                                : 'var(--green)',
                          fontWeight: 600,
                        }}
                      >
                        {entry.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <div className="fm" style={{ alignItems: 'center' }}>
        <input
          type="date"
          value={histDate}
          onChange={(e) => setHistDate(e.target.value || todayISO())}
          aria-label="Attendance history date"
          style={{ flex: '0 1 200px' }}
        />
        {recentDates.map((d) => (
          <button
            key={d}
            type="button"
            className={histDate === d ? 'b' : 'out'}
            onClick={() => setHistDate(d)}
          >
            {d}
          </button>
        ))}
      </div>

      {histHoliday ? (
        <div className="demo">
          {histDate} is a holiday: {histHoliday.r}. Attendance is not taken on holidays.
        </div>
      ) : null}

      {classRows.length ? (
        <>
          <div className="stats">
            <div className="stat">
              <b>{totalWorkingDays}</b>
              <small>Working days ({histMonth})</small>
            </div>
            <div className="stat">
              <b>{totalPresent}</b>
              <small>Present count</small>
            </div>
            <div className="stat">
              <b>{totalAbsent}</b>
              <small>Absent count</small>
            </div>
            <div className="stat">
              <b>{overallPct}%</b>
              <small>Attendance %</small>
            </div>
          </div>

          {!histHoliday && (
            <>
              <h3>Class-wise Daily Count &amp; Percentage ({histDate})</h3>
              <div className="tw">
                <table>
                  <tbody>
                    <tr>
                      <th>Class</th>
                      <th>Total</th>
                      <th>Working days</th>
                      <th>Present</th>
                      <th>Absent</th>
                      <th>Percentage</th>
                      <th>Status</th>
                      <th>Register PDF</th>
                      {canEdit && <th>Action</th>}
                    </tr>
                    {dailySummaries.map((sum) => (
                      <tr key={sum.key}>
                        <td>
                          {sum.cls}
                          {sum.portal === 'Madrasa' ? ' (Madrasa)' : ''}
                        </td>
                        <td>{sum.totalStudents}</td>
                        <td>{sum.workingDays}</td>
                        <td>{sum.marked ? sum.present : '-'}</td>
                        <td>{sum.marked ? sum.absent : '-'}</td>
                        <td>{sum.marked ? `${sum.pct}%` : '-'}</td>
                        <td>{sum.marked ? 'Marked' : 'Not marked'}</td>
                        <td>
                          <button
                            type="button"
                            className="out"
                            onClick={() =>
                              handlePrintClassRegisterPDF(
                                { key: sum.key, cls: sum.cls, portal: sum.portal },
                                histMonth
                              )
                            }
                          >
                            Print Sheet
                          </button>
                        </td>
                        {canEdit && (
                          <td>
                            <button
                              type="button"
                              className="b"
                              onClick={() =>
                                onUpdateAttendance(
                                  sum.cls,
                                  histDate,
                                  sum.portal === 'Madrasa' ? 'madrasa' : 'school'
                                )
                              }
                            >
                              {sum.marked ? 'Update' : 'Mark'}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <h3>Daily Attendance History ({histMonth})</h3>
          {monthHistoryEntries.length ? (
            <div className="tw">
              <table>
                <tbody>
                  <tr>
                    <th>Date</th>
                    <th>Class</th>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>Percentage</th>
                    {canEdit && <th>Action</th>}
                  </tr>
                  {monthHistoryEntries.map((entry) => (
                    <tr key={entry.key}>
                      <td>{entry.date}</td>
                      <td>
                        {entry.cls}
                        {entry.portal === 'Madrasa' ? ' (Madrasa)' : ''}
                      </td>
                      <td>{entry.present}</td>
                      <td>{entry.absent}</td>
                      <td>{entry.pct}%</td>
                      {canEdit && (
                        <td>
                          <button
                            type="button"
                            className="b"
                            onClick={() =>
                              onUpdateAttendance(
                                entry.cls,
                                entry.date,
                                entry.portal === 'Madrasa' ? 'madrasa' : 'school'
                              )
                            }
                          >
                            Update
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mut">No attendance recorded for {histMonth} yet.</p>
          )}

          {!histHoliday && totalMarkedAll > 0 && (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  margin: '18px 0 8px',
                }}
              >
                <h3 style={{ margin: 0 }}>Student Attendance Details ({histDate})</h3>
                <select
                  value={activeClassFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  aria-label="Filter student attendance details by class"
                  style={{ width: 'auto', minWidth: '180px' }}
                >
                  <option value="ALL">All Classes</option>
                  {classRows.map((row) => (
                    <option key={row.key} value={row.key}>
                      {row.cls}
                      {row.portal === 'Madrasa' ? ' (Madrasa)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fm">
                <button
                  type="button"
                  className={statusFilter === 'ALL' ? 'b' : 'out'}
                  onClick={() => setStatusFilter('ALL')}
                >
                  All ({detailsMarkedAll})
                </button>
                <button
                  type="button"
                  className={statusFilter === 'A' ? 'b' : 'out'}
                  onClick={() => setStatusFilter('A')}
                >
                  Absent ({detailsAbsent})
                </button>
                <button
                  type="button"
                  className={statusFilter === 'P' ? 'b' : 'out'}
                  onClick={() => setStatusFilter('P')}
                >
                  Present ({detailsPresent})
                </button>
              </div>
              <div className="tw">
                <table>
                  <tbody>
                    <tr>
                      <th>Roll</th>
                      <th>Student</th>
                      <th>Class</th>
                      <th>Status</th>
                      <th>Present ({histMonth})</th>
                      <th>Absent ({histMonth})</th>
                    </tr>
                    {dailyDetails.length ? (
                      dailyDetails.map((d) => (
                        <tr key={d.id}>
                          <td>{d.roll}</td>
                          <td>{d.name}</td>
                          <td>{d.cls}</td>
                          <td
                            style={{
                              color: d.status === 'A' ? 'var(--red)' : 'var(--green)',
                              fontWeight: 600,
                            }}
                          >
                            {d.status === 'A' ? 'Absent' : 'Present'}
                          </td>
                          <td style={{ color: 'var(--green)', fontWeight: 600 }}>
                            {d.monthPresent}
                          </td>
                          <td
                            style={{
                              color: d.monthAbsent > 0 ? 'var(--red)' : undefined,
                              fontWeight: 600,
                            }}
                          >
                            {d.monthAbsent}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="mut">
                          No students match this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : (
        <p className="mut">No classes are assigned to you yet.</p>
      )}
    </>
  );
}
