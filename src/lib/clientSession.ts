'use client';

import { useCallback, useRef, useState } from 'react';
import type { PortalKind, SessionUser } from '@/types/school';

const MIGRATED_KEY = 'mh_migrated';

function tokenKey(portal: PortalKind = 'school'): string {
  return portal === 'college' ? 'mh_token_college' : 'mh_token_school';
}

function userKey(portal: PortalKind = 'school'): string {
  return portal === 'college' ? 'me_college' : 'me_school';
}

export function readClientToken(portal: PortalKind = 'school'): string {
  try {
    return (
      window.sessionStorage.getItem(tokenKey(portal)) ||
      window.localStorage.getItem(tokenKey(portal)) ||
      ''
    );
  } catch {
    return '';
  }
}

export function readClientUser(portal: PortalKind = 'school'): SessionUser | null {
  try {
    const raw =
      window.sessionStorage.getItem(userKey(portal)) ||
      window.localStorage.getItem(userKey(portal));
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export function saveClientSession(token: string, user: SessionUser, migrated?: boolean): void {
  const portal: PortalKind = user.portal === 'college' ? 'college' : 'school';
  try {
    window.sessionStorage.setItem(tokenKey(portal), token);
    window.sessionStorage.setItem(userKey(portal), JSON.stringify(user));
    window.localStorage.setItem(tokenKey(portal), token);
    window.localStorage.setItem(userKey(portal), JSON.stringify(user));
    if (migrated) {
      window.sessionStorage.setItem(MIGRATED_KEY, '1');
    }
  } catch {
    // Ignore storage errors
  }
}

export function consumeMigratedFlag(): boolean {
  try {
    const hasFlag = window.sessionStorage.getItem(MIGRATED_KEY) === '1';
    if (hasFlag) window.sessionStorage.removeItem(MIGRATED_KEY);
    return hasFlag;
  } catch {
    return false;
  }
}

export function clearClientSession(portal: PortalKind = 'school'): void {
  try {
    window.localStorage.removeItem(tokenKey(portal));
    window.localStorage.removeItem(userKey(portal));
    window.sessionStorage.removeItem(tokenKey(portal));
    window.sessionStorage.removeItem(userKey(portal));
    if (portal === 'school') {
      window.sessionStorage.removeItem('mh_token');
      window.sessionStorage.removeItem('me');
    }
    window.sessionStorage.removeItem(MIGRATED_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function useToast() {
  const [toastMsg, setToastMsg] = useState('');
  const [toastOpen, setToastOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastOpen(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToastOpen(false), 2400);
  }, []);

  return { toastMsg, toastOpen, showToast };
}
