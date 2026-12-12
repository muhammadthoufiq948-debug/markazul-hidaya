import type { Holiday, PeriodEntry, PortalKind, SchoolDB, Student, UserRole } from '@/types/school';

export const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const TABS_BY_ROLE: Record<UserRole, string[]> = {
  admin: [
    'Dashboard',
    'Students',
    'Madrasa Students',
    'Teachers',
    'Madrasa Teachers',
    'Classes',
    'Madrasa Classes',
    'Attendance',
    'Teacher Attendance',
    'Madrasa Attendance',
    'Daily Attendance History & Update',
    'Fees',
    'Receipts',
    'Rankings',
    'Notices',
    'Leave',
    'Holidays',
    'Settings',
    'My profile',
    'Marks',
    'Madrasa Marks',
    'Classes and timetable',
    'Profile Requests',
    'Homework',
    'Complaint Box',
    'QR Code & Scanner',
  ],
  teacher: [
    'Dashboard',
    'Students',
    'Madrasa Students',
    'Attendance',
    'My attendance',
    'Madrasa Attendance',
    'Daily Attendance History & Update',
    'My timetable',
    'Notices',
    'Leave',
    'My profile',
    'Marks',
    'Madrasa Marks',
    'Holidays',
    'Rankings',
    'Classes and timetable',
    'Fees',
    'Receipts',
    'Homework',
    'Complaint Box',
    'QR Code & Scanner',
  ],
  student: [
    'My dashboard',
    'Notices',
    'Leave',
    'Marks',
    'Madrasa Marks',
    'Holidays',
    'Attendance',
    'Daily Attendance History & Update',
    'Rankings',
    'Classes and timetable',
    'My profile',
    'Fees',
    'Receipts',
    'Homework',
    'Complaint Box',
    'QR Code & Scanner',
  ],
};

export function getTabsForUser(role: UserRole, portal?: PortalKind): string[] {
  const base = TABS_BY_ROLE[role] || [];
  if (portal !== 'college') return base;
  const filtered = base.filter(
    (tab) =>
      tab !== 'Madrasa Students' &&
      tab !== 'Madrasa Classes' &&
      tab !== 'Madrasa Teachers' &&
      tab !== 'Madrasa Attendance' &&
      tab !== 'Madrasa Marks'
  );
  if (role === 'admin' || role === 'teacher') {
    const idx = filtered.indexOf('Dashboard');
    if (idx >= 0) {
      return [...filtered.slice(0, idx + 1), 'PUC', 'DEGREE', ...filtered.slice(idx + 1)];
    }
  }
  return filtered;
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function todayISO(): string {
  const d = new Date();
  const z = (n: number) => ('0' + n).slice(-2);
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function monthISO(): string {
  return todayISO().slice(0, 7);
}

export function money(n: number): string {
  return '₹' + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN');
}

export function safeDate(s?: string): string {
  if (!s) return '-';
  const d = new Date(String(s).slice(0, 10) + 'T00:00:00');
  return isNaN(d.getTime())
    ? String(s)
    : d.toLocaleDateString('en-IN', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
}

export function shortReceiptDate(v?: string): string {
  if (!v) return '-';
  const d = new Date(String(v).slice(0, 10) + 'T00:00:00');
  return isNaN(d.getTime())
    ? String(v)
    : d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
}

export function currentDateText(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function byRoll(a: Student, b: Student): number {
  const x = parseFloat(a.roll || '');
  const y = parseFloat(b.roll || '');
  const nx = isNaN(x) ? 1e9 : x;
  const ny = isNaN(y) ? 1e9 : y;
  return nx - ny || String(a.name).localeCompare(String(b.name));
}

function genderOrder(gender?: string): number {
  const norm = (gender || '').trim().toLowerCase();
  if (norm === 'male') return 0;
  if (norm === 'female') return 1;
  return 2;
}

/** Sort Male students first, then Female students, ordered by roll number within each group. */
export function byGenderThenRoll(a: Student, b: Student): number {
  const gd = genderOrder(a.gender) - genderOrder(b.gender);
  return gd !== 0 ? gd : byRoll(a, b);
}

export function dayPeriods(db: SchoolDB, cls: string, weekday: number): PeriodEntry[] {
  return (db.tt?.[cls]?.[weekday]) || db.periods?.[cls] || [];
}

export function teacherAssignedClasses(db: SchoolDB, teacherId: string): string[] {
  const found = new Set<string>();
  for (const cls of db.classes || []) {
    for (const p of db.periods?.[cls] || []) {
      if (p && p.t === teacherId) found.add(cls);
    }
    const week = db.tt?.[cls] || {};
    for (const dayKey of Object.keys(week)) {
      for (const p of week[Number(dayKey)] || []) {
        if (p && p.t === teacherId) found.add(cls);
      }
    }
  }
  return Array.from(found);
}

export function holOn(db: SchoolDB, date: string): Holiday | null {
  return (db.hol || []).find((h) => date >= h.from && date <= (h.to || h.from)) || null;
}

export function sumFin(db: SchoolDB, sid: string, type: 'paid' | 'due'): number {
  return (db.fin || [])
    .filter((f) => f.sid === sid && f.type === type)
    .reduce((acc, f) => acc + (Number(f.amt) || 0), 0);
}

export function feeTotal(db: SchoolDB, s?: Student | null): number {
  if (!s) return 0;
  const configured = Number(s.feeTotal);
  if (s.feeTotal !== undefined && s.feeTotal !== null && configured > 0) {
    return Math.max(0, configured);
  }
  const due = sumFin(db, s.id, 'due');
  return due > 0 ? due : Math.max(0, Number(s.monthlyFee) || 0);
}

export function feePaid(db: SchoolDB, s?: Student | null): number {
  if (!s) return 0;
  return sumFin(db, s.id, 'paid');
}

export function feeBalance(db: SchoolDB, s?: Student | null): number {
  return Math.max(0, feeTotal(db, s) - feePaid(db, s));
}

export function monthlyRankings(db: SchoolDB, month: string) {
  return (db.marks || []).filter((x) => x.m === month).sort((a, b) => b.v - a.v);
}

export function yearlyRankings(db: SchoolDB, year: string) {
  const grouped: Record<string, number[]> = {};
  for (const x of db.marks || []) {
    if (x.m.slice(0, 4) === year) {
      grouped[x.sid] = grouped[x.sid] || [];
      grouped[x.sid].push(x.v);
    }
  }
  return Object.keys(grouped)
    .map((sid) => {
      const vals = grouped[sid];
      return { sid, v: vals.reduce((a, b) => a + b, 0) / vals.length };
    })
    .sort((a, b) => b.v - a.v);
}

export function resizeImageToDataURL(
  file: File,
  maxSide: number,
  quality: number,
  asPng = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('Invalid image file'));
      image.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(asPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality));
      };
      image.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function readFileAsDataURL(file: File, maxBytes: number, maxLabel: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes) {
      reject(new Error(`File must be ${maxLabel} or smaller`));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

export function downloadDataURL(dataUrl: string, fileName: string, fileType?: string) {
  const parts = dataUrl.split(',');
  const mime = fileType || 'application/octet-stream';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
