import type {
  AttendanceStatus,
  FinanceEntry,
  SchoolDB,
  Student,
  TeacherSubmission,
  TeacherSubmissionTask,
} from '@/types/school';
import { feePaid, feeTotal, money, shortReceiptDate, todayISO, uid } from './helpers';

function esc(v: unknown): string {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[c] || c;
  });
}

export function openHtmlWindow(html: string, autoPrint = false): boolean {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  if (autoPrint) {
    w.focus();
    setTimeout(() => {
      try {
        w.print();
      } catch {
        // Ignore blocked print
      }
    }, 350);
  }
  return true;
}

export function downloadHtmlFile(html: string, filename: string) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function buildClassMonthlyRegisterHTML(
  db: SchoolDB,
  cls: string,
  portal: 'School' | 'Madrasa',
  month: string,
  dates: string[],
  students: Student[],
  recordsByDate: Record<string, Record<string, AttendanceStatus> | undefined>
): string {
  const sortedDates = [...dates].sort();
  const dateHeaders = sortedDates.map((d) => `<th>${esc(d.slice(8, 10))}</th>`).join('');
  const bodyRows = students
    .map((st) => {
      let p = 0;
      let a = 0;
      const cells = sortedDates
        .map((d) => {
          const v = recordsByDate[d]?.[st.id];
          if (v === 'P') {
            p++;
            return '<td class="p">P</td>';
          }
          if (v === 'A') {
            a++;
            return '<td class="a">A</td>';
          }
          if (v === 'L') {
            return '<td class="l">L</td>';
          }
          return '<td class="m">-</td>';
        })
        .join('');
      const tot = p + a;
      const pct = tot > 0 ? Math.round((p / tot) * 100) : 0;
      return `<tr><td>${esc(st.roll || '-')}</td><td class="nm">${esc(st.name)}</td>${cells}<td class="p">${p}</td><td class="a">${a}</td><td><b>${pct}%</b></td></tr>`;
    })
    .join('');

  const classLabel = `${cls}${portal === 'Madrasa' ? ' (Madrasa)' : ''}`;
  return (
    '<!doctype html><html><head><meta charset="utf-8"><title>Attendance Register - ' +
    esc(classLabel) +
    ' (' +
    esc(month) +
    ')</title><style>' +
    '*{box-sizing:border-box}body{font-family:Arial,sans-serif;padding:16px;color:#17243a}h1,h2{text-align:center;margin:2px}p{text-align:center;color:#526079;margin:4px 0 12px;font-size:12px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #cbd5e1;padding:5px 4px;text-align:center;white-space:nowrap}th{background:#eef2f7;font-weight:700}td.nm{text-align:left;padding:5px 7px;white-space:normal;min-width:130px}td.p{color:#14805a;font-weight:700}td.a{color:#d93a3a;font-weight:700;background:#fdecec}td.l{color:#b7791f;font-weight:700}td.m{color:#94a3b8}.legend{margin-top:10px;font-size:11px;color:#526079;display:flex;justify-content:space-between}.print{display:block;margin:14px auto 0;border:0;border-radius:7px;background:#17365d;color:#fff;padding:10px 22px;font-weight:700;cursor:pointer}@page{size:A4 landscape;margin:8mm}@media print{body{padding:0}.print{display:none}}' +
    '</style></head><body><h1>' +
    esc((db.settings && db.settings.name) || 'Markazul Hidaya') +
    '</h1><h2>Monthly Class Attendance Register</h2><p>Class: <b>' +
    esc(classLabel) +
    '</b> · Month: <b>' +
    esc(month) +
    '</b> · Working Days: <b>' +
    sortedDates.length +
    '</b> · Students: <b>' +
    students.length +
    '</b></p><table><thead><tr><th>Roll</th><th>Student Name</th>' +
    dateHeaders +
    '<th>P</th><th>A</th><th>%</th></tr></thead><tbody>' +
    (bodyRows || `<tr><td colspan="${sortedDates.length + 5}">No students or attendance records for this month.</td></tr>`) +
    '</tbody></table><div class="legend"><span>P = Present · A = Absent · L = Leave</span><span>Generated on ' +
    esc(todayISO()) +
    '</span></div><button class="print" onclick="window.print()">Print / Save as PDF</button></body></html>'
  );
}

export function buildStudentAttendanceDetailHTML(
  db: SchoolDB,
  st: Student,
  month: string,
  entries: { date: string; classLabel: string; status: 'Present' | 'Absent' | 'Leave' }[]
): string {
  const sorted = [...entries].sort(
    (a, b) => a.date.localeCompare(b.date) || a.classLabel.localeCompare(b.classLabel)
  );
  const present = sorted.filter((x) => x.status === 'Present').length;
  const absent = sorted.filter((x) => x.status === 'Absent').length;
  const total = present + absent;
  const pct = total > 0 ? Math.round((present / total) * 100) : 0;
  const classText = [
    st.cls ? `School: ${st.cls}` : '',
    st.madrasaCls ? `Madrasa: ${st.madrasaCls}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const rows = sorted
    .map((x) => {
      const color = x.status === 'Absent' ? '#d93a3a' : x.status === 'Leave' ? '#b7791f' : '#14805a';
      return `<tr><td>${esc(x.date)}</td><td>${esc(x.classLabel)}</td><td style="color:${color};font-weight:700">${esc(x.status)}</td></tr>`;
    })
    .join('');

  return (
    '<!doctype html><html><head><meta charset="utf-8"><title>Student Attendance - ' +
    esc(st.name) +
    ' (' +
    esc(month) +
    ')</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#17243a}h1,h2{text-align:center;margin:4px}p{text-align:center;color:#526079}.summary{display:flex;justify-content:center;flex-wrap:wrap;gap:24px;margin:20px 0;padding:12px;background:#f4f7fb;border:1px solid #cbd5e1;border-radius:8px}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left}th{background:#eef2f7}@page{size:A4 portrait;margin:14mm}@media print{body{padding:0}}</style></head><body><h1>' +
    esc((db.settings && db.settings.name) || 'Markazul Hidaya') +
    '</h1><h2>Student Attendance Report (' +
    esc(month) +
    ')</h2><p>' +
    esc((st.roll ? `${st.roll} · ` : '') + st.name) +
    (classText ? ' · ' + esc(classText) : '') +
    '</p><div class="summary"><span>Working Days: <b>' +
    sorted.length +
    '</b></span><span>Present: <b style="color:#14805a">' +
    present +
    '</b></span><span>Absent: <b style="color:#d93a3a">' +
    absent +
    '</b></span><span>Attendance: <b>' +
    pct +
    '%</b></span></div><table><thead><tr><th>Date</th><th>Class</th><th>Status</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="3">No attendance records for this month.</td></tr>') +
    '</tbody></table></body></html>'
  );
}

export function buildMonthlyAttendanceHTML(db: SchoolDB, st: Student, month: string): string {
  const entries = Object.keys(db.att || {})
    .filter((k) => {
      const p = k.split('|');
      return p[0] === st.cls && (p[1] || '').slice(0, 7) === month && db.att[k] && db.att[k][st.id];
    })
    .map((k) => {
      const p = k.split('|');
      const v = db.att[k][st.id];
      return {
        date: p[1] || '',
        period: p[2] ? 'Period ' + (Number(String(p[2]).replace(/\D/g, '')) + 1) : 'Daily',
        status: v === 'A' ? 'Absent' : v === 'L' ? 'Leave' : 'Present',
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.period.localeCompare(b.period));

  const present = entries.filter((x) => x.status === 'Present').length;
  const absent = entries.filter((x) => x.status === 'Absent').length;
  const leave = entries.filter((x) => x.status === 'Leave').length;
  const rows = entries
    .map((x) => `<tr><td>${esc(x.date)}</td><td>${esc(x.period)}</td><td>${esc(x.status)}</td></tr>`)
    .join('');

  return (
    '<!doctype html><html><head><meta charset="utf-8"><title>Monthly Attendance - ' +
    esc(st.name) +
    '</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#17243a}h1,h2{text-align:center;margin:4px}p{text-align:center;color:#526079}.summary{display:flex;justify-content:center;gap:28px;margin:22px 0}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left}th{background:#eef2f7}@page{size:A4 portrait;margin:14mm}@media print{body{padding:0}}</style></head><body><h1>' +
    esc((db.settings && db.settings.name) || 'Markazul Hidaya') +
    '</h1><h2>Monthly Attendance History</h2><p>' +
    esc(st.name) +
    ' · ' +
    esc(st.cls) +
    ' · ' +
    esc(month) +
    '</p><div class="summary"><span>Present: <b>' +
    present +
    '</b></span><span>Absent: <b>' +
    absent +
    '</b></span><span>Leave: <b>' +
    leave +
    '</b></span></div><table><thead><tr><th>Date</th><th>Session</th><th>Status</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="3">No attendance records for this month.</td></tr>') +
    '</tbody></table></body></html>'
  );
}

export function buildSchoolFeeReceiptHTML(db: SchoolDB, tx: FinanceEntry): string {
  const st = (db.students || []).find((x) => x.id === tx.sid);
  if (!st || !tx) return '';

  const school = db.settings.receiptSchoolName || 'MARKAZ PUBLIC SCHOOL';
  const logo = db.settings.logo || '';
  const style = ['classic', 'modern', 'minimal'].includes(db.settings.receiptStyle || '')
    ? db.settings.receiptStyle!
    : 'classic';
  const customTemplate = db.settings.receiptTemplate || '';
  const total = tx.totalFeeAtPayment !== undefined ? Number(tx.totalFeeAtPayment) : feeTotal(db, st);
  const paid = tx.paidAfter !== undefined ? Number(tx.paidAfter) : feePaid(db, st);
  const pending =
    tx.balanceAfter !== undefined ? Number(tx.balanceAfter) : Math.max(0, total - paid);
  const name = tx.receiptName || st.name;
  const phone = tx.receiptPhone || st.phone || '-';
  let monthText = tx.feeMonth || '';
  if (monthText) {
    const md = new Date(monthText + '-01T00:00:00');
    if (!isNaN(md.getTime())) {
      monthText = md.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    }
  }
  const logoHTML = logo
    ? `<img class="logo" src="${esc(logo)}" alt="School logo">`
    : '<div class="logo-empty">MPS</div>';
  const rno = tx.receiptNo || `MPS-${todayISO().replace(/-/g, '')}-${uid().toUpperCase()}`;
  const receiptHeading = customTemplate
    ? `<div class="uploaded-design"><img src="${esc(customTemplate)}" alt="Uploaded receipt design"></div>`
    : `<header class="head">${logoHTML}<div class="school"><h1>${esc(school)}</h1><p>${esc(
        db.settings.address || ''
      )}${
        db.settings.phone ? ' · ' + esc(db.settings.phone) : ''
      }</p><div class="sub">SCHOOL FEE RECEIPT</div></div><div></div></header>`;

  return (
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fee Receipt ' +
    esc(rno) +
    '</title><style>' +
    '*{box-sizing:border-box}body{margin:0;padding:24px;background:#edf1f6;color:#17243a;font-family:Arial,Helvetica,sans-serif}.receipt{width:100%;max-width:760px;margin:0 auto;background:#fff;padding:30px;position:relative}.head{display:grid;grid-template-columns:82px 1fr 20px;align-items:center;gap:12px;padding:9px 0 18px;border-bottom:2px solid #17365d}.logo{width:72px;height:72px;max-width:72px;max-height:72px;object-fit:contain}.logo-empty{width:68px;height:68px;border:2px solid #c9a45c;border-radius:50%;display:grid;place-items:center;color:#17365d;font-weight:800}.school{text-align:center}.school h1{font-size:26px;margin:0 0 6px;letter-spacing:.8px;color:#17365d}.school p{margin:0;font-size:11px;color:#65748a}.school .sub{text-align:center;font-size:12px;font-weight:800;letter-spacing:2px;color:#b18b42;margin-top:8px}' +
    '.top-meta{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:14px 0 18px}.receipt-no{padding:9px 12px;font-size:12px}.paid-date{text-align:right;font-size:12px;color:#536278}.paid-date b{display:block;font-size:14px;color:#17243a;margin-top:3px}.section-title{font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:#b18b42;font-weight:800;margin:18px 0 8px}' +
    '.student-grid,.fee-info{display:grid;grid-template-columns:1fr 1fr;gap:9px}.fee-info{margin-top:9px}.field{border:1px solid #dce3eb;border-radius:5px;padding:9px 11px;min-height:48px}.label{display:block;color:#7a8798;font-size:9px;text-transform:uppercase;letter-spacing:.9px;margin-bottom:5px}.value{font-size:13px;font-weight:700;overflow-wrap:anywhere}.fee-table{width:100%;border-collapse:collapse;margin:18px 0 12px}.fee-table th{background:#17365d;color:#fff;text-align:left;padding:11px;font-size:11px}.fee-table td{border:1px solid #dce3eb;padding:12px;font-size:13px}.fee-table td:last-child{text-align:right;font-weight:700}' +
    '.amount-band{display:flex;justify-content:space-between;align-items:center;padding:13px 15px;background:#f4f7fa;border:1px solid #dce3eb}.amount-band span{font-size:12px;color:#65748a;font-weight:700;text-transform:uppercase}.amount-band strong{font-size:23px;color:#11764f}.summary{margin:14px 0 0 auto;width:100%;max-width:350px;border-collapse:collapse}.summary td{padding:7px 10px;border-bottom:1px solid #e4e9ef;font-size:12px}.summary td:last-child{text-align:right;font-weight:700}.summary tr:last-child td{font-weight:800;font-size:14px}' +
    '.foot{display:grid;grid-template-columns:1fr 1fr;gap:26px;align-items:end;margin-top:38px;padding-top:12px;border-top:1px dashed #bfc9d6}.seal-area,.sign-area{text-align:center;min-height:115px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}.stamp-circle{width:78px;height:78px;border:1.5px dashed #9aa8ba;border-radius:50%;display:grid;place-items:center;color:#8996a8;font-size:10px;font-weight:700}.sign-line{width:190px;height:69px;border-bottom:1px solid #526278}.caption{font-size:10px;font-weight:800;letter-spacing:1px;color:#536278;margin-top:8px}.thanks{text-align:center;color:#7a8798;font-size:10px;margin-top:19px;padding-top:12px;border-top:1px solid #e7ebf0}.print{display:block;margin:20px auto 0;border:0;border-radius:7px;background:#17365d;color:#fff;padding:12px 25px;font-weight:700;cursor:pointer}' +
    '.uploaded-design{width:100%;text-align:center;margin:0 auto 18px}.uploaded-design img{display:block;width:100%;max-height:220px;object-fit:contain;margin:auto}.receipt.custom-template-mode{border:1px solid #d8e0e9}' +
    '.receipt.modern{border:1px solid #cbd5e1;border-top:8px solid #17365d;box-shadow:0 12px 30px rgba(17,39,70,.12)}.receipt.modern .head{border-bottom:3px solid #c9a45c}.receipt.classic{border:3px double #b18b42;outline:1px solid #17365d;outline-offset:-9px}.receipt.classic .receipt-no{border:1px solid #d9c48d;background:#fffaf0}.receipt.minimal{border:1px solid #d8e0e9}.receipt.minimal .head{border-bottom:1px solid #d8e0e9}.receipt.minimal .school h1{color:#222}.receipt.minimal .section-title{color:#555}.receipt.minimal .fee-table th{background:#f0f2f5;color:#222}.receipt.minimal .amount-band{background:#fff;border:1px solid #bbb}' +
    '@media(max-width:560px){body{padding:8px}.receipt{padding:19px}.head{grid-template-columns:55px 1fr 10px;gap:7px}.logo{width:52px;height:52px}.logo-empty{width:48px;height:48px}.school h1{font-size:18px}.field{padding:8px}.value{font-size:11px}.stamp-circle{width:65px;height:65px}.sign-line{width:140px;height:60px}}@page{size:A5 portrait;margin:7mm}@media print{body{padding:0;background:#fff}.receipt{max-width:none;width:100%;margin:0 auto;padding:19px;box-shadow:none}.print{display:none}}' +
    '</style></head><body><main class="receipt ' +
    style +
    (customTemplate ? ' custom-template-mode' : '') +
    '">' +
    receiptHeading +
    '<div class="top-meta"><div class="receipt-no">RECEIPT NO. <b>' +
    esc(rno) +
    '</b></div><div class="paid-date">DATE PAID<b>' +
    esc(shortReceiptDate(tx.date)) +
    '</b></div></div>' +
    '<div class="section-title">Student details</div><div class="student-grid"><div class="field"><span class="label">Student name</span><span class="value">' +
    esc(name) +
    '</span></div><div class="field"><span class="label">Phone number</span><span class="value">' +
    esc(phone) +
    '</span></div><div class="field"><span class="label">Class</span><span class="value">' +
    esc(st.cls || '-') +
    '</span></div><div class="field"><span class="label">Admission number</span><span class="value">' +
    esc(st.adm || '-') +
    '</span></div></div>' +
    '<div class="fee-info"><div class="field"><span class="label">Fee month</span><span class="value">' +
    esc(monthText || '-') +
    '</span></div><div class="field"><span class="label">Payment mode</span><span class="value">' +
    esc(tx.paymentMode || 'Cash') +
    '</span></div></div>' +
    '<table class="fee-table"><tr><th>PARTICULARS</th><th style="text-align:right">AMOUNT (INR)</th></tr><tr><td>' +
    esc(tx.desc || 'Monthly tuition fee') +
    '</td><td>' +
    esc(money(tx.amt)) +
    '</td></tr></table>' +
    '<div class="amount-band"><span>Amount received</span><strong>' +
    esc(money(tx.amt)) +
    '</strong></div><table class="summary"><tr><td>Previously paid</td><td>' +
    esc(money(tx.previouslyPaid !== undefined ? tx.previouslyPaid : Math.max(0, paid - Number(tx.amt || 0)))) +
    '</td></tr><tr><td>This payment</td><td>' +
    esc(money(tx.amt)) +
    '</td></tr><tr><td>Total paid</td><td>' +
    esc(money(paid)) +
    '</td></tr><tr><td>Pending balance</td><td>' +
    esc(money(pending)) +
    '</td></tr></table>' +
    '<div class="foot"><div class="seal-area"><div class="stamp-circle">SEAL</div><div class="caption">SCHOOL SEAL</div></div><div class="sign-area"><div class="sign-line"></div><div class="caption">PRINCIPAL SIGNATURE</div></div></div>' +
    '<div class="thanks">Received with thanks. Please keep this receipt for your records.</div><button class="print" onclick="window.print()">Print Receipt</button></main></body></html>'
  );
}

export function buildTeacherSubmissionReceiptHTML(
  db: SchoolDB,
  item: TeacherSubmission,
  task?: TeacherSubmissionTask | null
): string {
  const title = task ? task.title : 'Teacher Submission';
  const details = task ? task.details : '';
  return (
    '<!doctype html><html><head><meta charset="utf-8"><title>Submission Receipt ' +
    esc(item.receiptNo) +
    '</title><style>' +
    'body{font-family:Arial,sans-serif;color:#17243a;padding:28px;background:#f2f5f9}.paper{max-width:700px;margin:auto;padding:34px;background:#fff;border:2px solid #1e3a5f}.top{text-align:center;border-bottom:2px solid #1e3a5f;padding-bottom:18px}.top h1{margin:0;color:#17365d}.sub{text-align:center;letter-spacing:2px;font-weight:bold;margin-top:8px}.meta{display:flex;justify-content:space-between;gap:12px;margin:22px 0}.field{border:1px solid #d6dfeb;padding:13px;margin:10px 0}.label{font-size:10px;color:#64748b;text-transform:uppercase;display:block;margin-bottom:5px}.value{font-weight:bold;font-size:15px}.stamp{display:flex;justify-content:space-between;gap:20px;margin-top:60px}.stamp div{width:45%;text-align:center;border-top:1px solid #65748b;padding-top:8px}.print{display:block;margin:22px auto 0;padding:12px 26px;background:#17365d;color:white;border:0;border-radius:8px;font-weight:bold;cursor:pointer}@media print{body{padding:0;background:white}.paper{border:1px solid #222;max-width:none}.print{display:none}}' +
    '</style></head><body><main class="paper"><header class="top"><h1>' +
    esc((db.settings && db.settings.receiptSchoolName) || 'MARKAZUL HIDAYA') +
    '</h1><div class="sub">TEACHER SUBMISSION RECEIPT</div></header>' +
    '<div class="meta"><div>RECEIPT NO.<br><b>' +
    esc(item.receiptNo || '-') +
    '</b></div><div style="text-align:right">SUBMISSION DATE<br><b>' +
    esc(item.date || '-') +
    '</b></div></div>' +
    '<div class="field"><span class="label">Teacher Name</span><span class="value">' +
    esc(item.teacherName || '-') +
    '</span></div>' +
    '<div class="field"><span class="label">Submission / Task</span><span class="value">' +
    esc(title) +
    '</span></div>' +
    '<div class="field"><span class="label">Task Details</span>' +
    esc(details || '-') +
    '</div>' +
    '<div class="field"><span class="label">Teacher Note</span>' +
    esc(item.note || '-') +
    '</div>' +
    '<div class="field"><span class="label">Uploaded File</span>' +
    esc(item.fileName || 'No file attached') +
    '</div>' +
    '<div class="field"><span class="label">Status</span><span class="value">SUBMITTED</span></div>' +
    '<div class="stamp"><div>Teacher Signature</div><div>Office / Admin</div></div>' +
    '<button class="print" onclick="window.print()">Print Receipt</button></main></body></html>'
  );
}
