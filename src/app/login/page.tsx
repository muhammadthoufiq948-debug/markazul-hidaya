import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginClient } from '@/components/LoginClient';
import { getPublicBranding } from '@/lib/publicBranding';
import { getServerSessionUser } from '@/lib/session';
import type { PortalKind } from '@/types/school';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  searchParams?: Promise<{ portal?: string }>;
}

export async function generateMetadata({ searchParams }: LoginPageProps): Promise<Metadata> {
  const params = searchParams ? await searchParams : {};
  if (params?.portal !== 'college') {
    return {};
  }
  const branding = await getPublicBranding('college');
  const title = branding.name || 'Markazul Hidaya College';
  return {
    title,
    manifest: '/college/manifest.webmanifest',
    appleWebApp: {
      capable: true,
      title,
      statusBarStyle: 'black-translucent',
    },
  };
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = searchParams ? await searchParams : {};
  const initialPortal: PortalKind = params?.portal === 'college' ? 'college' : 'school';

  const existingUser = await getServerSessionUser(initialPortal);
  if (existingUser) {
    redirect(initialPortal === 'college' ? '/college' : '/school');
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
