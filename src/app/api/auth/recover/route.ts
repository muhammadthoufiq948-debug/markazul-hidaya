import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCollection, MongoConfigError } from '@/lib/mongo';
import { normalizeDB, portalDocId } from '@/lib/defaults';
import type { PortalKind } from '@/types/school';

export const dynamic = 'force-dynamic';

function keysMatch(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const expectedKey = (
      process.env.ADMIN_RECOVERY_KEY ||
      process.env.AUTH_SECRET ||
      process.env.SESSION_SECRET ||
      ''
    ).trim();
    if (!expectedKey) {
      return NextResponse.json(
        {
          error:
            'Set ADMIN_RECOVERY_KEY (or AUTH_SECRET / SESSION_SECRET) in Vercel Environment Variables to enable in-app Admin password recovery, or update data.settings.adminPassword in MongoDB Atlas.',
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      email?: string;
      recoveryKey?: string;
      newPassword?: string;
      portal?: PortalKind;
    };

    const portal: PortalKind = body.portal === 'college' ? 'college' : 'school';
    const docId = portalDocId(portal);
    const email = String(body.email || '').trim().toLowerCase();
    const recoveryKey = String(body.recoveryKey || '').trim();
    const newPassword = String(body.newPassword || '');

    if (!email || !recoveryKey || !newPassword) {
      return NextResponse.json(
        { error: 'Enter admin email, recovery key, and new password.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (!keysMatch(recoveryKey, expectedKey)) {
      return NextResponse.json(
        { error: 'Invalid recovery key.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const collection = await getCollection();
    const record = await collection.findOne({ _id: docId });
    if (!record || !record.data) {
      return NextResponse.json(
        { error: 'Database has not been initialized yet.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const data = normalizeDB(record.data, portal);
    const currentAdminEmail = String(
      data.settings.adminEmail || process.env.ADMIN_EMAIL || 'admin@gmail.com'
    )
      .trim()
      .toLowerCase();

    if (email !== currentAdminEmail) {
      return NextResponse.json(
        { error: 'Admin email does not match the saved Admin email.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const updated = normalizeDB(
      {
        ...data,
        settings: {
          ...data.settings,
          adminEmail: currentAdminEmail,
          adminPassword: newPassword,
        },
      },
      portal
    );

    await collection.updateOne(
      { _id: docId },
      { $set: { data: updated, updatedAt: new Date(), updatedBy: { id: 'admin', role: 'admin-recovery' } } }
    );

    return NextResponse.json(
      { ok: true, message: 'Admin password updated. You can now sign in with your new password.' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Admin password recovery error:', err);
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Password recovery failed.';
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}
