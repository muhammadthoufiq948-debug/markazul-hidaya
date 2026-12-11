'use client';

import { useState } from 'react';
import { byGenderThenRoll, holOn, teacherAssignedClasses, todayISO } from '@/lib/helpers';
import type { AttendanceStatus, SchoolDB, SessionUser } from '@/types/school';

interface DailyAttendanceHistoryTabProps {
  db: SchoolDB;
  me: SessionUser;
  onUpdateAttendance: (cls: string, date: string, portal: 'school' | 'madrasa') => void;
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
}: DailyAttendanceHistoryTabProps) {
  const [histDate, setHistDate] = useState<string>(todayISO);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'A' | 'P'>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const histMonth = histDate.slice(0, 7);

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

  return (
    <>
      <h2 className="t">Daily Attendance History &amp; Update</h2>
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
