'use client';

import { useState } from 'react';
import { byGenderThenRoll, holOn, teacherAssignedClasses, todayISO } from '@/lib/helpers';
import type { AttendanceStatus, SchoolDB, SessionUser } from '@/types/school';

interface DailyAttendanceHistoryTabProps {
  db: SchoolDB;
  me: SessionUser;
  onUpdateAttendance: (cls: string, date: string, portal: 'school' | 'madrasa') => void;
}

export function DailyAttendanceHistoryTab({
  db,
  me,
  onUpdateAttendance,
}: DailyAttendanceHistoryTabProps) {
  const [histDate, setHistDate] = useState<string>(todayISO);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'A' | 'P'>('ALL');

  const activeStudents = (db.students || []).filter((st) => st.status !== 'Archived');
  const schoolAssigned = teacherAssignedClasses(db, me.id);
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
  const madrasaAssigned = (db.madrasaClasses || []).filter((c) => madrasaSet.has(c));

  const classRows: Array<{
    key: string;
    cls: string;
    portal: 'School' | 'Madrasa';
  }> = [
    ...schoolAssigned.map((cls) => ({
      key: `school-${cls}`,
      cls,
      portal: 'School' as const,
    })),
    ...madrasaAssigned.map((cls) => ({
      key: `madrasa-${cls}`,
      cls,
      portal: 'Madrasa' as const,
    })),
  ];

  const histHoliday = holOn(db, histDate);

  const recentDateSet = new Set<string>();
  for (const k of Object.keys(db.att || {})) {
    const [c, d] = k.split('|');
    if (d && schoolAssigned.includes(c)) recentDateSet.add(d);
  }
  for (const k of Object.keys(db.madrasaAtt || {})) {
    const [c, d] = k.split('|');
    if (d && madrasaAssigned.includes(c)) recentDateSet.add(d);
  }
  const recentDates = Array.from(recentDateSet).sort().reverse().slice(0, 7);

  const dailySummaries = classRows.map((row) => {
    const clsStudents = activeStudents
      .filter((st) => (row.portal === 'Madrasa' ? st.madrasaCls === row.cls : st.cls === row.cls))
      .sort(byGenderThenRoll);

    let rec: Record<string, AttendanceStatus> | undefined;
    if (row.portal === 'Madrasa') {
      rec = db.madrasaAtt?.[`${row.cls}|${histDate}`];
    } else {
      const prefix = `${row.cls}|${histDate}`;
      const matchingKey = Object.keys(db.att || {}).find(
        (k) => k === prefix || k.startsWith(`${prefix}|`)
      );
      if (matchingKey) rec = db.att[matchingKey];
    }

    let present = 0;
    let absent = 0;
    let leave = 0;
    if (rec) {
      for (const st of clsStudents) {
        const v = rec[st.id];
        if (v === 'A') absent++;
        else if (v === 'L') leave++;
        else if (v === 'P') present++;
      }
    }

    const totalMarked = present + absent + leave;
    const pct = totalMarked > 0 ? Math.round((present / totalMarked) * 100) : 0;

    return {
      ...row,
      totalStudents: clsStudents.length,
      marked: Boolean(rec && Object.keys(rec).length),
      present,
      absent,
      leave,
      pct,
      clsStudents,
      rec,
    };
  });

  const totalPresent = dailySummaries.reduce((acc, s) => acc + s.present, 0);
  const totalAbsent = dailySummaries.reduce((acc, s) => acc + s.absent, 0);
  const totalLeave = dailySummaries.reduce((acc, s) => acc + s.leave, 0);
  const totalMarkedAll = totalPresent + totalAbsent + totalLeave;
  const overallPct = totalMarkedAll > 0 ? Math.round((totalPresent / totalMarkedAll) * 100) : 0;

  const dailyDetails = dailySummaries.flatMap((sum) => {
    if (!sum.rec) return [];
    return sum.clsStudents
      .filter((st) => {
        const status = sum.rec?.[st.id];
        if (!status) return false;
        if (statusFilter === 'A') return status === 'A';
        if (statusFilter === 'P') return status === 'P';
        return true;
      })
      .map((st) => ({
        id: `${sum.key}-${st.id}`,
        roll: st.roll || '-',
        name: st.name,
        cls: sum.cls,
        status: sum.rec?.[st.id] as AttendanceStatus,
      }));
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
      ) : classRows.length ? (
        <>
          <div className="stats">
            <div className="stat">
              <b>{totalPresent}</b>
              <small>Present count</small>
            </div>
            <div className="stat">
              <b>{totalAbsent}</b>
              <small>Absent count</small>
            </div>
            <div className="stat">
              <b>{totalLeave}</b>
              <small>Leave count</small>
            </div>
            <div className="stat">
              <b>{overallPct}%</b>
              <small>Attendance %</small>
            </div>
          </div>

          <h3>Class-wise Daily Count &amp; Percentage</h3>
          <div className="tw">
            <table>
              <tbody>
                <tr>
                  <th>Class</th>
                  <th>Total</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Leave</th>
                  <th>Percentage</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
                {dailySummaries.map((sum) => (
                  <tr key={sum.key}>
                    <td>
                      {sum.cls}
                      {sum.portal === 'Madrasa' ? ' (Madrasa)' : ''}
                    </td>
                    <td>{sum.totalStudents}</td>
                    <td>{sum.marked ? sum.present : '-'}</td>
                    <td>{sum.marked ? sum.absent : '-'}</td>
                    <td>{sum.marked ? sum.leave : '-'}</td>
                    <td>{sum.marked ? `${sum.pct}%` : '-'}</td>
                    <td>{sum.marked ? 'Marked' : 'Not marked'}</td>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalMarkedAll > 0 && (
            <>
              <h3>Student Attendance Details ({histDate})</h3>
              <div className="fm">
                <button
                  type="button"
                  className={statusFilter === 'ALL' ? 'b' : 'out'}
                  onClick={() => setStatusFilter('ALL')}
                >
                  All ({totalMarkedAll})
                </button>
                <button
                  type="button"
                  className={statusFilter === 'A' ? 'b' : 'out'}
                  onClick={() => setStatusFilter('A')}
                >
                  Absent ({totalAbsent})
                </button>
                <button
                  type="button"
                  className={statusFilter === 'P' ? 'b' : 'out'}
                  onClick={() => setStatusFilter('P')}
                >
                  Present ({totalPresent})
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
                    </tr>
                    {dailyDetails.length ? (
                      dailyDetails.map((d) => (
                        <tr key={d.id}>
                          <td>{d.roll}</td>
                          <td>{d.name}</td>
                          <td>{d.cls}</td>
                          <td
                            style={{
                              color:
                                d.status === 'A'
                                  ? 'var(--red)'
                                  : d.status === 'L'
                                    ? '#e0a100'
                                    : 'var(--green)',
                              fontWeight: 600,
                            }}
                          >
                            {d.status === 'A' ? 'Absent' : d.status === 'L' ? 'Leave' : 'Present'}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="mut">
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
