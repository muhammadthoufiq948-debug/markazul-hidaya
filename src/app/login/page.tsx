import { redirect } from 'next/navigation';
import { LoginClient } from '@/components/LoginClient';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';
import type { PortalKind } from '@/types/school';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  searchParams?: Promise<{ portal?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = searchParams ? await searchParams : {};
  const initialPortal: PortalKind = params?.portal === 'college' ? 'college' : 'school';
  const user = await getServerSessionUser(initialPortal);
  if (user) {
    redirect(initialPortal === 'college' ? '/college' : '/');
  }

  const [schoolBranding, collegeBranding] = await Promise.all([
    getPublicBranding('school'),
    getPublicBranding('college'),
  ]);
  return (
    <LoginClient
      branding={schoolBranding}
      collegeBranding={collegeBranding}
      initialPortal={initialPortal}
    />
  );
}
