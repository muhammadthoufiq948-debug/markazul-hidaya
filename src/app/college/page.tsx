import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { HomeClient } from '@/components/HomeClient';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getPublicBranding('college');
  return {
    title: branding.name || 'Markazul Hidaya College',
  };
}

export default async function CollegePage() {
  const [user, branding] = await Promise.all([
    getServerSessionUser('college'),
    getPublicBranding('college'),
  ]);
  if (!user) {
    redirect('/login?portal=college');
  }

  return <HomeClient initialUser={user} initialName={branding.name} initialLogo={branding.logo} />;
}
