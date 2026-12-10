import { NextResponse } from 'next/server';
import { getPublicBranding } from '@/lib/publicBranding';

export const dynamic = 'force-dynamic';

export async function GET() {
  const branding = await getPublicBranding('college');
  const name = branding.name || 'Markazul Hidaya College';
  const shortName = name.length > 18 ? name.slice(0, 18).trim() : name;

  const manifest = {
    id: '/college',
    name,
    short_name: shortName,
    description: `${name} attendance, fees, timetable, and portal application.`,
    start_url: '/college',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0a1a33',
    theme_color: '#0a1a33',
    prefer_related_applications: false,
    icons: [
      {
        src: '/icons/icon-192.png?v=2',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-192.png?v=2',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon-512.png?v=2',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png?v=2',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}
