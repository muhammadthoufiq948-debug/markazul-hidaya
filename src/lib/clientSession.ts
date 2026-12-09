'use client';

import { useCallback, useRef, useState } from 'react';
import type { SessionUser } from '@/types/school';

const TOKEN_KEY = 'mh_token';
const USER_KEY = 'me';
const MIGRATED_KEY = 'mh_migrated';

export function readClientToken(): string {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveClientSession(token: string, user: SessionUser, migrated?: boolean): void {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
    window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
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

export function clearClientSession(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(USER_KEY);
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
