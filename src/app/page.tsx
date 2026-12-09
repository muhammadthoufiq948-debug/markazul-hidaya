import { HomeClient } from '@/components/HomeClient';
import { PublicHomeView } from '@/components/PublicHomeView';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getServerSessionUser();
  if (!user) {
    const branding = await getPublicBranding();
    return <PublicHomeView branding={branding} />;
  }

  return <HomeClient initialUser={user} />;
}
