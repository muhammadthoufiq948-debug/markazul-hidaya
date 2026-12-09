'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { LoginView } from '@/components/LoginView';
import { saveClientSession } from '@/lib/clientSession';
import type { SchoolDB, SessionUser } from '@/types/school';

/**
 * Client wrapper for the `/login` page that stores the session and redirects to `/`.
 */
export function LoginClient() {
  const router = useRouter();

  const handleLoginSuccess = useCallback(
    (payload: { token: string; user: SessionUser; data: SchoolDB; migrated?: boolean }) => {
      saveClientSession(payload.token, payload.user, payload.migrated);
      router.replace('/');
      router.refresh();
    },
    [router]
  );

  return <LoginView onLoginSuccess={handleLoginSuccess} />;
}
