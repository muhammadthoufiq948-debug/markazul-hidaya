'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LoginView } from '@/components/LoginView';
import { clearClientSession, readClientToken, saveClientSession } from '@/lib/clientSession';
import type { PortalKind, PublicBranding, SchoolDB, SessionUser } from '@/types/school';

interface LoginClientProps {
  branding?: PublicBranding;
  collegeBranding?: PublicBranding;
  initialPortal?: PortalKind;
}

/**
 * Client wrapper for the `/login` page that stores the session and redirects to `/`.
 */
export function LoginClient({
  branding,
  collegeBranding,
  initialPortal = 'school',
}: LoginClientProps) {
  const router = useRouter();

  useEffect(() => {
    const savedToken = readClientToken(initialPortal);
    if (!savedToken) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/auth?portal=${initialPortal}`, {
          headers: { Authorization: `Bearer ${savedToken}` },
          credentials: 'include',
          cache: 'no-store',
        });
        if (cancelled) return;
        if (res.ok) {
          router.replace(initialPortal === 'college' ? '/college' : '/school');
          router.refresh();
        } else if (res.status === 401) {
          clearClientSession(initialPortal);
        }
      } catch {
        // Ignore transient network errors on auto-resume
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialPortal, router]);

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
