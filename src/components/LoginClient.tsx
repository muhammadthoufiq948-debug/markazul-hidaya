'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { LoginView } from '@/components/LoginView';
import { saveClientSession } from '@/lib/clientSession';
import type { PublicBranding, SchoolDB, SessionUser } from '@/types/school';

interface LoginClientProps {
  branding?: PublicBranding;
}

/**
 * Client wrapper for the `/login` page that stores the session and redirects to `/`.
 */
export function LoginClient({ branding }: LoginClientProps) {
  const router = useRouter();

  const handleLoginSuccess = useCallback(
    (payload: { token: string; user: SessionUser; data: SchoolDB; migrated?: boolean }) => {
      saveClientSession(payload.token, payload.user, payload.migrated);
      router.replace('/');
      router.refresh();
    },
    [router]
  );

  return <LoginView branding={branding} onLoginSuccess={handleLoginSuccess} />;
}
