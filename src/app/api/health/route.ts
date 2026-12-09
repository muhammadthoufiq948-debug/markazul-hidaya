import { NextResponse } from 'next/server';
import { getCollection, MongoConfigError } from '@/lib/mongo';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const collection = await getCollection();
    const record = await collection.findOne({ _id: 'main' }, { projection: { _id: 1, updatedAt: 1 } });
    return NextResponse.json(
      {
        ok: true,
        connected: true,
        initialized: Boolean(record),
        updatedAt: record?.updatedAt || null,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const status = err instanceof MongoConfigError ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Database connection check failed.';
    return NextResponse.json(
      { ok: false, connected: false, error: message },
      { status, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
