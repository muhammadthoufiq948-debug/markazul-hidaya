import { HomeClient } from '@/components/HomeClient';
import { PublicHomeView } from '@/components/PublicHomeView';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getServerSessionUser();
  if (!user) {
    return <PublicHomeView />;
  }

  return <HomeClient initialUser={user} />;
}
