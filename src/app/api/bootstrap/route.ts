import { NextRequest, NextResponse } from 'next/server';
import { getCollection, MongoConfigError } from '@/lib/mongo';
import { findUser, setSessionCookie, signToken } from '@/lib/auth';
import { normalizeDB } from '@/lib/defaults';
import type { SchoolDB } from '@/types/school';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      id?: string;
      password?: string;
      data?: Partial<SchoolDB>;
    };

    const rawData = body.data;
    if (
      !rawData ||
      typeof rawData !== 'object' ||
      !Array.isArray(rawData.students) ||
      !Array.isArray(rawData.teachers)
    ) {
      return NextResponse.json(
        { error: 'The initial school data is invalid.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const hasCustomAdmin = Boolean(rawData.settings?.adminPassword);
    const data = normalizeDB(rawData);
    const user = findUser(data, body.id, body.password);
    if (!user || user.role !== 'admin') {
      return NextResponse.json(
        {
          error: hasCustomAdmin
            ? 'Only the existing Admin can initialize MongoDB. Sign in with your current Admin email and password.'
            : 'MongoDB is not initialized yet. Sign in with the Admin login (admin@gmail.com / admin123) to initialize the database.',
        },
        { status: 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const collection = await getCollection();
    const existing = await collection.findOne({ _id: 'main' });
    if (existing && existing.data) {
      return NextResponse.json(
        { error: 'MongoDB has already been initialized. Please sign in again.' },
        { status: 409, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const now = new Date();
    await collection.updateOne(
      { _id: 'main', data: { $exists: false } },
      { $set: { data, createdAt: now, updatedAt: now } },
      { upsert: true }
    );

    const saved = await collection.findOne({ _id: 'main' });
    if (!saved || !saved.data) {
      return NextResponse.json(
        { error: 'Database initialization was already completed by another request.' },
        { status: 409, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const token = signToken(user);
    const res = NextResponse.json(
      { token, user, data: normalizeDB(saved.data), migrated: true },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
    setSessionCookie(res, token, req);
    return res;
  } catch (err) {
    console.error('MongoDB bootstrap error:', err);
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Could not initialize MongoDB.';
    return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}
