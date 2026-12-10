import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import { PwaRegister } from '@/components/PwaRegister';
import { getPublicBranding } from '@/lib/publicBranding';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-serif',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getPublicBranding();
  const title = branding.name || 'MARKAZ PUBLIC SCHOOL';
  return {
    title,
    description:
      `${title}: a legacy of knowledge and excellence, blending Islamic values with modern education for tomorrow’s leaders.`,
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [
        { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
      apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
    appleWebApp: {
      capable: true,
      title,
      statusBarStyle: 'black-translucent',
    },
    openGraph: {
      title,
      description:
        'A legacy of knowledge and excellence, blending Islamic values with modern education.',
      type: 'website',
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0a1a33',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="soft" className={`${cormorant.variable} ${manrope.variable}`}>
      <body>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
