import { NextRequest, NextResponse } from 'next/server';
import { getCollection, MongoConfigError } from '@/lib/mongo';
import { findUser, SESSION_COOKIE, signToken, verifyRequest } from '@/lib/auth';
import { normalizeDB } from '@/lib/defaults';

export const dynamic = 'force-dynamic';

function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  });
}

export async function GET(req: NextRequest) {
  try {
    const user = verifyRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    }
    return NextResponse.json({ user }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Session check failed.';
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { id?: string; password?: string };
    const collection = await getCollection();
    const record = await collection.findOne({ _id: 'main' });

    if (!record || !record.data) {
      return NextResponse.json(
        {
          code: 'DATABASE_EMPTY',
          error:
            'MongoDB has not been initialized. Sign in as the existing Admin to initialize or migrate browser data once.',
        },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const data = normalizeDB(record.data);
    const user = findUser(data, body.id, body.password);
    if (!user) {
      return NextResponse.json(
        { error: 'Email, phone number or password is incorrect.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const token = signToken(user);
    const res = NextResponse.json(
      { token, user, data },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error('MongoDB authentication error:', err);
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Authentication failed.';
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
