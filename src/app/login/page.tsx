import { redirect } from 'next/navigation';
import { LoginClient } from '@/components/LoginClient';
import { getServerSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await getServerSessionUser();
  if (user) {
    redirect('/');
  }

  return <LoginClient />;
}
