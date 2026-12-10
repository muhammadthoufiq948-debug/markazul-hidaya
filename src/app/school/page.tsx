import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { HomeClient } from '@/components/HomeClient';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getPublicBranding('school');
  return {
    title: branding.name || 'MARKAZ PUBLIC SCHOOL',
  };
}

export default async function SchoolPage() {
  const [user, branding] = await Promise.all([
    getServerSessionUser('school'),
    getPublicBranding('school'),
  ]);
  if (!user) {
    redirect('/login');
  }

  return <HomeClient initialUser={user} initialName={branding.name} initialLogo={branding.logo} />;
}
