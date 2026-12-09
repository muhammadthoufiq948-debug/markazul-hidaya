'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { LoginView } from '@/components/LoginView';
import { normalizeDB } from '@/lib/defaults';
import type { SchoolDB, SessionUser } from '@/types/school';

const TOKEN_KEY = 'mh_token';
const USER_KEY = 'me';

export default function HomePage() {
  const [me, setMe] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string>('');
  const [db, setDb] = useState<SchoolDB | null>(null);
  const [booting, setBooting] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastOpen, setToastOpen] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dbRef = useRef<SchoolDB | null>(null);
  const tokenRef = useRef<string>('');

  dbRef.current = db;
  tokenRef.current = token;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastOpen(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastOpen(false), 2400);
  }, []);

  // Apply theme and document title whenever settings change
  useEffect(() => {
    const theme = db?.settings?.theme || 'soft';
    document.documentElement.setAttribute('data-theme', theme);
    if (db?.settings?.name) {
      document.title = db.settings.name;
    }
  }, [db?.settings?.theme, db?.settings?.name]);

  // Restore active session from cookie / sessionStorage on initial mount
  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      let savedToken = '';
      let savedUser: SessionUser | null = null;
      try {
        savedToken = window.sessionStorage.getItem(TOKEN_KEY) || '';
        const rawUser = window.sessionStorage.getItem(USER_KEY);
        if (rawUser) savedUser = JSON.parse(rawUser) as SessionUser;
      } catch {
        // Ignore storage errors
      }

      try {
        const headers: Record<string, string> = {};
        if (savedToken) headers.Authorization = `Bearer ${savedToken}`;
        const authRes = await fetch('/api/auth', { headers });
        if (!authRes.ok) {
          if (!cancelled) setBooting(false);
          return;
        }
        const authJson = (await authRes.json()) as { user?: SessionUser };
        const user = authJson.user || savedUser;
        if (!user) {
          if (!cancelled) setBooting(false);
          return;
        }

        const dataRes = await fetch('/api/data', { headers });
        if (!dataRes.ok) {
          if (!cancelled) setBooting(false);
          return;
        }
        const dataJson = (await dataRes.json()) as { data?: SchoolDB };
        if (!cancelled && dataJson.data) {
          setMe(user);
          setToken(savedToken);
          setDb(normalizeDB(dataJson.data));
        }
      } catch {
        // Ignore restore failure and show login
      } finally {
        if (!cancelled) setBooting(false);
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoginSuccess = useCallback(
    (payload: { token: string; user: SessionUser; data: SchoolDB; migrated?: boolean }) => {
      try {
        window.sessionStorage.setItem(TOKEN_KEY, payload.token);
        window.sessionStorage.setItem(USER_KEY, JSON.stringify(payload.user));
      } catch {
        // Ignore storage errors
      }
      setToken(payload.token);
      setMe(payload.user);
      setDb(normalizeDB(payload.data));
      if (payload.migrated) {
        showToast('Database initialized in MongoDB');
      }
    },
    [showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.sessionStorage.removeItem(USER_KEY);
    } catch {
      // Ignore storage errors
    }
    await fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
    setMe(null);
    setToken('');
    setDb(null);
  }, []);

  const handleUpdateDB = useCallback(
    async (updater: (prev: SchoolDB) => SchoolDB) => {
      const current = dbRef.current;
      if (!current) return;
      const next = normalizeDB(updater(current));
      setDb(next);
      setSaving(true);

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (tokenRef.current) headers.Authorization = `Bearer ${tokenRef.current}`;
        const res = await fetch('/api/data', {
          method: 'PUT',
          headers,
          body: JSON.stringify({ data: next }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          showToast(payload.error || 'Could not save changes to MongoDB');
          if (res.status === 401) {
            await handleLogout();
          }
        }
      } catch {
        showToast('Network error while saving to MongoDB');
      } finally {
        setSaving(false);
      }
    },
    [handleLogout, showToast]
  );

  return (
    <>
      {booting ? (
        <main className="login" style={{ placeItems: 'center', display: 'grid' }}>
          <div className="box" style={{ textAlign: 'center' }}>
            <h1>Markazul Hidaya</h1>
            <p className="lead" style={{ marginBottom: 0 }}>
              Loading...
            </p>
          </div>
        </main>
      ) : me && db ? (
        <AppShell
          db={db}
          me={me}
          saving={saving}
          onUpdateDB={handleUpdateDB}
          onLogout={handleLogout}
          onToast={showToast}
        />
      ) : (
        <LoginView onLoginSuccess={handleLoginSuccess} />
      )}
      <div id="toast" className={toastOpen ? 'on' : undefined} role="status">
        {toastMsg}
      </div>
    </>
  );
}
