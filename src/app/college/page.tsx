import { redirect } from 'next/navigation';
import { HomeClient } from '@/components/HomeClient';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function CollegePage() {
  const [user, branding] = await Promise.all([
    getServerSessionUser('college'),
    getPublicBranding('college'),
  ]);
  if (!user) {
    redirect('/login?portal=college');
  }

  return <HomeClient initialUser={user} initialName={branding.name} />;
}
