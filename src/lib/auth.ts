import crypto from 'crypto';
import type { NextRequest, NextResponse } from 'next/server';
import type { SchoolDB, SessionUser } from '@/types/school';

export const SESSION_COOKIE = 'mh_session';
const SESSION_MAX_AGE = 60 * 60 * 12;

function isSecureRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  return req.nextUrl.protocol === 'https:' || forwardedProto === 'https';
}

export function setSessionCookie(res: NextResponse, token: string, req: NextRequest): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSessionCookie(res: NextResponse, req: NextRequest): void {
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
    maxAge: 0,
  });
}

function getSecret(): Buffer {
  const seed = process.env.AUTH_SECRET || process.env.MONGODB_URI;
  if (!seed) {
    throw new Error('MONGODB_URI is not configured.');
  }
  return crypto.createHash('sha256').update('markazul-hidaya-session:' + seed).digest();
}

function b64(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export function signToken(user: SessionUser): string {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({
    sub: user.id || user.role,
    role: user.role,
    name: user.name,
    portal: user.portal === 'college' ? 'college' : 'school',
    iat: now,
    exp: now + 60 * 60 * 12,
  });
  const input = `${head}.${body}`;
  const sig = crypto.createHmac('sha256', getSecret()).update(input).digest('base64url');
  return `${input}.${sig}`;
}

export function verifyToken(token: string): SessionUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const input = `${parts[0]}.${parts[1]}`;
    const expected = crypto.createHmac('sha256', getSecret()).update(input).digest();
    const actual = Buffer.from(parts[2], 'base64url');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      id: String(payload.sub),
      role: payload.role,
      name: String(payload.name),
      portal: payload.portal === 'college' ? 'college' : 'school',
    };
  } catch {
    return null;
  }
}

export function verifyRequest(req: NextRequest): SessionUser | null {
  const header = String(req.headers.get('authorization') || '');
  const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const cookieToken = req.cookies.get(SESSION_COOKIE)?.value || '';
  return verifyToken(bearerToken || cookieToken);
}

export function findUser(data: Partial<SchoolDB>, id: unknown, password: unknown): SessionUser | null {
  const login = String(id || '').trim().toLowerCase();
  const pw = String(password || '');
  if (!login || !pw) return null;

  const settings = data.settings || {};
  const adminEmail = String(
    settings.adminEmail || process.env.ADMIN_EMAIL || 'admin@gmail.com'
  )
    .trim()
    .toLowerCase();
  const adminPassword = String(
    settings.adminPassword || process.env.ADMIN_PASSWORD || 'admin123'
  );
  if (login === adminEmail && pw === adminPassword) {
    return { role: 'admin', name: settings.adminName || 'Admin', id: 'admin' };
  }

  const teacher = (data.teachers || []).find(
    (x) =>
      String(x.email || '').trim().toLowerCase() === login &&
      String(x.pw || '') === pw &&
      x.status !== 'Archived'
  );
  if (teacher) {
    return { role: 'teacher', name: teacher.name || 'Teacher', id: String(teacher.id) };
  }

  const student = (data.students || []).find(
    (x) =>
      (String(x.phone || '').trim().toLowerCase() === login ||
        String(x.email || '').trim().toLowerCase() === login) &&
      String(x.pw || '') === pw &&
      x.status !== 'Archived'
  );
  if (student) {
    return { role: 'student', name: student.name || 'Student', id: String(student.id) };
  }

  return null;
}
