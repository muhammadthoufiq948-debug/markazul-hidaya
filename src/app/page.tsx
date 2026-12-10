import { PublicHomeView } from '@/components/PublicHomeView';
import { getPublicBranding } from '@/lib/publicBranding';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const branding = await getPublicBranding('school');
  return <PublicHomeView branding={branding} />;
}
