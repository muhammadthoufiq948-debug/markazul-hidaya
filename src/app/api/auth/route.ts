import { NextRequest, NextResponse } from 'next/server';
import { getCollection, MongoConfigError } from '@/lib/mongo';
import { clearSessionCookie, findUser, setSessionCookie, signToken, verifyRequest } from '@/lib/auth';
import { normalizeDB, portalDocId } from '@/lib/defaults';
import type { PortalKind } from '@/types/school';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const portalParam = req.nextUrl.searchParams.get('portal');
    const portal: PortalKind | undefined =
      portalParam === 'college' ? 'college' : portalParam === 'school' ? 'school' : undefined;
    const user = verifyRequest(req, portal);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    }
    const res = NextResponse.json({ user }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    // Keep persistent cookie synced (e.g. when restored from client localStorage token)
    const header = String(req.headers.get('authorization') || '');
    const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (bearerToken) {
      setSessionCookie(res, bearerToken, req, user.portal === 'college' ? 'college' : 'school');
    }
    return res;
  } catch (err) {
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Session check failed.';
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      id?: string;
      password?: string;
      portal?: PortalKind;
    };
    const portal: PortalKind = body.portal === 'college' ? 'college' : 'school';
    const docId = portalDocId(portal);
    const collection = await getCollection();
    const record = await collection.findOne({ _id: docId });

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

    const data = normalizeDB(record.data, portal);
    const found = findUser(data, body.id, body.password);
    if (!found) {
      return NextResponse.json(
        { error: 'Email, phone number or password is incorrect.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const user = { ...found, portal };
    const token = signToken(user);
    const res = NextResponse.json(
      { token, user, data },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
    setSessionCookie(res, token, req, portal);
    return res;
  } catch (err) {
    console.error('MongoDB authentication error:', err);
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Authentication failed.';
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function DELETE(req: NextRequest) {
  const portalParam = req.nextUrl.searchParams.get('portal');
  const portal: PortalKind = portalParam === 'college' ? 'college' : 'school';
  const res = NextResponse.json({ ok: true }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  clearSessionCookie(res, req, portal);
  return res;
}
