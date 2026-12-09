const crypto = require('crypto');

function secret() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured.');
  return crypto.createHash('sha256').update('markazul-hidaya-session:' + process.env.MONGODB_URI).digest();
}
function b64(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}
function sign(user) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ sub: user.id || user.role, role: user.role, name: user.name, iat: now, exp: now + 60 * 60 * 12 });
  const input = head + '.' + body;
  const sig = crypto.createHmac('sha256', secret()).update(input).digest('base64url');
  return input + '.' + sig;
}
function verify(req) {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const input = parts[0] + '.' + parts[1];
  const expected = crypto.createHmac('sha256', secret()).update(input).digest();
  let actual;
  try { actual = Buffer.from(parts[2], 'base64url'); } catch (_) { return null; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { id: payload.sub, role: payload.role, name: payload.name };
  } catch (_) { return null; }
}
function findUser(data, id, password) {
  const login = String(id || '').trim().toLowerCase();
  const pw = String(password || '');
  const settings = data.settings || {};
  const adminEmail = String(settings.adminEmail || 'admin@gmail.com').trim().toLowerCase();
  const adminPassword = String(settings.adminPassword || 'admin123');
  if (login === adminEmail && pw === adminPassword) {
    return { role: 'admin', name: settings.adminName || 'Admin', id: 'admin' };
  }
  const teacher = (data.teachers || []).find((x) => String(x.email || '').trim().toLowerCase() === login && String(x.pw || '') === pw && x.status !== 'Archived');
  if (teacher) return { role: 'teacher', name: teacher.name || 'Teacher', id: String(teacher.id) };
  const student = (data.students || []).find((x) => String(x.phone || '').trim().toLowerCase() === login && String(x.pw || '') === pw && x.status !== 'Archived');
  if (student) return { role: 'student', name: student.name || 'Student', id: String(student.id) };
  return null;
}
module.exports = { sign, verify, findUser };
