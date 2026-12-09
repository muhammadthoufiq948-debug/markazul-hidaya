'use client';

import type { SchoolDB } from '@/types/school';

interface AttendanceChartProps {
  db: SchoolDB;
  filterStudent: (sid: string) => boolean;
}

export function AttendanceChart({ db, filterStudent }: AttendanceChartProps) {
  const byMonth: Record<string, [number, number]> = {};
  for (const key of Object.keys(db.att || {})) {
    const parts = key.split('|');
    const month = (parts[1] || '').slice(0, 7);
    if (!month) continue;
    const record = db.att[key] || {};
    for (const sid of Object.keys(record)) {
      if (!filterStudent(sid)) continue;
      byMonth[month] = byMonth[month] || [0, 0];
      if (record[sid] === 'A') byMonth[month][0]++;
      else if (record[sid] === 'L') byMonth[month][1]++;
    }
  }

  const rows = Object.keys(byMonth)
    .sort()
    .slice(-12)
    .map((m) => ({
      label: `${m.slice(5)}/${m.slice(2, 4)}`,
      absent: byMonth[m][0],
      leave: byMonth[m][1],
    }));

  if (!rows.length) {
    return <p className="mut">No attendance recorded yet.</p>;
  }

  const maxVal = Math.max(1, ...rows.map((r) => r.absent + r.leave));

  return (
    <div className="stat" style={{ overflowX: 'auto' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 14,
          height: 190,
          minWidth: rows.length * 56,
        }}
      >
        {rows.map((r) => (
          <div
            key={r.label}
            style={{
              flex: 1,
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              height: '100%',
            }}
          >
            <small>{r.absent + r.leave}</small>
            <div
              style={{
                height: (r.leave / maxVal) * 130,
                background: '#e0a100',
                borderRadius: '4px 4px 0 0',
              }}
            />
            <div
              style={{
                height: (r.absent / maxVal) * 130,
                background: 'var(--red)',
              }}
            />
            <small className="mut">{r.label}</small>
          </div>
        ))}
      </div>
      <small className="mut">Red = absent, amber = leave (month/year)</small>
    </div>
  );
}
