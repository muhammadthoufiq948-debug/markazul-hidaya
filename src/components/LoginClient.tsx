'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { LoginView } from '@/components/LoginView';
import { saveClientSession } from '@/lib/clientSession';
import type { PortalKind, PublicBranding, SchoolDB, SessionUser } from '@/types/school';

interface LoginClientProps {
  branding?: PublicBranding;
  collegeBranding?: PublicBranding;
  initialPortal?: PortalKind;
}

/**
 * Client wrapper for the `/login` page that stores the session and redirects to the portal.
 */
export function LoginClient({
  branding,
  collegeBranding,
  initialPortal = 'school',
}: LoginClientProps) {
  const router = useRouter();

  const handleLoginSuccess = useCallback(
    (payload: { token: string; user: SessionUser; data: SchoolDB; migrated?: boolean }) => {
      saveClientSession(payload.token, payload.user, payload.migrated);
      router.replace(payload.user.portal === 'college' ? '/college' : '/school');
      router.refresh();
    },
    [router]
  );

  return (
    <LoginView
      branding={branding}
      collegeBranding={collegeBranding}
      initialPortal={initialPortal}
      onLoginSuccess={handleLoginSuccess}
    />
  );
}
