import { NextRequest, NextResponse } from 'next/server';
import { getCollection, MongoConfigError } from '@/lib/mongo';
import { verifyRequest } from '@/lib/auth';
import { normalizeDB, portalDocId } from '@/lib/defaults';
import type { PortalKind, SchoolDB } from '@/types/school';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const portalParam = req.nextUrl.searchParams.get('portal');
    const requestedPortal: PortalKind | undefined =
      portalParam === 'college' ? 'college' : portalParam === 'school' ? 'school' : undefined;
    const user = verifyRequest(req, requestedPortal);
    if (!user || (requestedPortal && user.portal !== requestedPortal)) {
      return NextResponse.json(
        { error: 'Your session has expired. Please sign in again.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const portal: PortalKind = user.portal === 'college' ? 'college' : 'school';
    const docId = portalDocId(portal);
    const collection = await getCollection();
    const record = await collection.findOne({ _id: docId });
    if (!record || !record.data) {
      return NextResponse.json(
        { error: 'Portal data not found.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { data: normalizeDB(record.data, portal), updatedAt: record.updatedAt || null },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('MongoDB data GET error:', err);
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'MongoDB request failed.';
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const portalParam = req.nextUrl.searchParams.get('portal');
    const requestedPortal: PortalKind | undefined =
      portalParam === 'college' ? 'college' : portalParam === 'school' ? 'school' : undefined;
    const user = verifyRequest(req, requestedPortal);
    if (!user || (requestedPortal && user.portal !== requestedPortal)) {
      return NextResponse.json(
        { error: 'Your session has expired. Please sign in again.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const body = (await req.json().catch(() => ({}))) as { data?: Partial<SchoolDB> };
    const data = body.data;
    if (
      !data ||
      typeof data !== 'object' ||
      !Array.isArray(data.students) ||
      !Array.isArray(data.teachers)
    ) {
      return NextResponse.json(
        { error: 'Invalid portal data payload.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const portal: PortalKind = user.portal === 'college' ? 'college' : 'school';
    const docId = portalDocId(portal);
    const normalized = normalizeDB(data, portal);
    const collection = await getCollection();
    const now = new Date();
    const result = await collection.updateOne(
      { _id: docId },
      { $set: { data: normalized, updatedAt: now, updatedBy: { id: user.id, role: user.role } } },
      { upsert: false }
    );

    if (!result.matchedCount) {
      return NextResponse.json(
        { error: 'School database is not initialized.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { ok: true, updatedAt: now.toISOString() },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('MongoDB data PUT error:', err);
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'MongoDB request failed.';
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}
