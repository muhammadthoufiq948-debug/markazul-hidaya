import { redirect } from 'next/navigation';
import { LoginClient } from '@/components/LoginClient';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await getServerSessionUser();
  if (user) {
    redirect('/');
  }

  const branding = await getPublicBranding();
  return <LoginClient branding={branding} />;
}
