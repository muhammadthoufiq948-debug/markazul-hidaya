'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoginView } from '@/components/LoginView';
import {
  clearClientSession,
  readClientToken,
  readClientUser,
  saveClientSession,
} from '@/lib/clientSession';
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
  const [savedUser, setSavedUser] = useState<SessionUser | null>(null);
  const [resuming, setResuming] = useState(false);

  useEffect(() => {
    const token = readClientToken(initialPortal);
    const user = readClientUser(initialPortal);
    setSavedUser(token && user ? user : null);
  }, [initialPortal]);

  const handleResume = useCallback(async () => {
    const token = readClientToken(initialPortal);
    if (!token) return;
    setResuming(true);
    try {
      const res = await fetch(`/api/auth?portal=${initialPortal}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        router.replace(initialPortal === 'college' ? '/college' : '/school');
        router.refresh();
      } else {
        clearClientSession(initialPortal);
        setSavedUser(null);
      }
    } finally {
      setResuming(false);
    }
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
    <>
      {savedUser && (
        <div
          style={{
            position: 'fixed',
            top: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 50,
            width: 'min(92vw, 440px)',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <button
            type="button"
            className="b"
            onClick={handleResume}
            disabled={resuming}
            style={{
              width: '100%',
              boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
              padding: '12px 16px',
            }}
          >
            {resuming
              ? 'Opening dashboard...'
              : `Continue as ${savedUser.name} (${savedUser.role})`}
          </button>
        </div>
      )}
      <LoginView
        branding={branding}
        collegeBranding={collegeBranding}
        initialPortal={initialPortal}
        onLoginSuccess={handleLoginSuccess}
      />
    </>
  );
}
