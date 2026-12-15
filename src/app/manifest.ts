import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'MARKAZ PUBLIC SCHOOL',
    short_name: 'Markaz School',
    description:
      'Markaz Public School attendance, fees, timetable, and portal application.',
    start_url: '/school',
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
}
