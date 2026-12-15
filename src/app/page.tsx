import { PublicHomeView } from '@/components/PublicHomeView';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [branding, sessionUser] = await Promise.all([
    getPublicBranding('school'),
    getServerSessionUser('school'),
  ]);
  return <PublicHomeView branding={branding} initialSessionUser={sessionUser} />;
}
