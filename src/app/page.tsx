import { redirect } from 'next/navigation';
import { HomeClient } from '@/components/HomeClient';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect('/login');
  }

  return <HomeClient initialUser={user} />;
}
