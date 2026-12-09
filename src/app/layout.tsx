import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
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
      <body>{children}</body>
    </html>
  );
}
