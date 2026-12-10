import { HomeClient } from '@/components/HomeClient';
import { PublicHomeView } from '@/components/PublicHomeView';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [user, branding] = await Promise.all([getServerSessionUser(), getPublicBranding()]);
  if (!user) {
    return <PublicHomeView branding={branding} />;
  }

  return <HomeClient initialUser={user} initialName={branding.name} initialLogo={branding.logo} />;
}
