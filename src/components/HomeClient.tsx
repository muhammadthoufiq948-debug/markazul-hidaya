'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import {
  clearClientSession,
  consumeMigratedFlag,
  readClientToken,
  useToast,
} from '@/lib/clientSession';
import { normalizeDB } from '@/lib/defaults';
import type { SchoolDB, SessionUser } from '@/types/school';

interface HomeClientProps {
  initialUser: SessionUser;
  initialName?: string;
  initialLogo?: string;
}

/**
 * Authenticated home dashboard loader and state container.
 * Redirects to `/login` when the session is missing or expired.
 */
export function HomeClient({ initialUser, initialName, initialLogo }: HomeClientProps) {
  const router = useRouter();
  const [me] = useState<SessionUser>(initialUser);
  const portal = me.portal === 'college' ? 'college' : 'school';
  const displayName =
    initialName || (portal === 'college' ? 'Markazul Hidaya College' : 'MARKAZ PUBLIC SCHOOL');
  const logoSrc = initialLogo || '/images/logo.png';
  const [token, setToken] = useState<string>('');
  const [db, setDb] = useState<SchoolDB | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const { toastMsg, toastOpen, showToast } = useToast();
  const dbRef = useRef<SchoolDB | null>(null);
  const tokenRef = useRef<string>('');
  const savingRef = useRef(false);

  dbRef.current = db;
  tokenRef.current = token;

  // Apply theme and document title whenever settings change
  useEffect(() => {
    let theme = db?.settings?.theme || 'soft';
    if (portal === 'college') {
      try {
        const savedDark = window.localStorage.getItem('college-dark-mode');
        if (savedDark === '1') theme = 'dark';
        else if (savedDark === '0' && theme === 'dark') theme = 'soft';
      } catch {
        // Ignore storage errors
      }
    }
    document.documentElement.setAttribute('data-theme', theme);
    if (db?.settings?.name) {
      document.title = db.settings.name;
    }
  }, [db?.settings?.theme, db?.settings?.name, portal]);

  const handleLogout = useCallback(async () => {
    clearClientSession(portal);
    await fetch(`/api/auth?portal=${portal}`, { method: 'DELETE' }).catch(() => {});
    router.replace(portal === 'college' ? '/login?portal=college' : '/login');
    router.refresh();
  }, [portal, router]);

  const loadSchoolData = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    const savedToken = readClientToken(portal);
    const headers: Record<string, string> = {};
    if (savedToken) headers.Authorization = `Bearer ${savedToken}`;

    try {
      let dataRes = await fetch(`/api/data?portal=${portal}`, {
        headers,
        credentials: 'include',
        cache: 'no-store',
      });
      if (dataRes.status === 401 && savedToken) {
        clearClientSession(portal);
        setToken('');
        dataRes = await fetch(`/api/data?portal=${portal}`, {
          credentials: 'include',
          cache: 'no-store',
        });
      }
      if (dataRes.status === 401) {
        await handleLogout();
        return;
      }
      const dataJson = (await dataRes.json().catch(() => ({}))) as {
        data?: SchoolDB;
        error?: string;
      };
      if (!dataRes.ok || !dataJson.data) {
        setLoadError(dataJson.error || 'Could not load school data.');
        return;
      }

      setToken(savedToken);
      setDb(normalizeDB(dataJson.data, portal));
      if (consumeMigratedFlag()) {
        showToast('Database initialized in MongoDB');
      }
    } catch {
      setLoadError('Could not reach the server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [handleLogout, portal, showToast]);

  useEffect(() => {
    void loadSchoolData();
  }, [loadSchoolData]);

  // Silently sync latest MongoDB data when the user returns to this browser tab
  useEffect(() => {
    async function syncOnFocus() {
      if (document.visibilityState !== 'visible' || savingRef.current || !dbRef.current) return;
      try {
        const headers: Record<string, string> = {};
        if (tokenRef.current) headers.Authorization = `Bearer ${tokenRef.current}`;
        const res = await fetch(`/api/data?portal=${portal}`, {
          headers,
          credentials: 'include',
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = (await res.json().catch(() => ({}))) as { data?: SchoolDB };
        if (json.data && !savingRef.current) {
          setDb(normalizeDB(json.data, portal));
        }
      } catch {
        // Ignore transient sync errors
      }
    }
    window.addEventListener('focus', syncOnFocus);
    document.addEventListener('visibilitychange', syncOnFocus);
    return () => {
      window.removeEventListener('focus', syncOnFocus);
      document.removeEventListener('visibilitychange', syncOnFocus);
    };
  }, [portal]);

  const handleUpdateDB = useCallback(
    async (updater: (prev: SchoolDB) => SchoolDB) => {
      const current = dbRef.current;
      if (!current) return;
      savingRef.current = true;
      setSaving(true);

      try {
        const authHeaders: Record<string, string> = {};
        if (tokenRef.current) authHeaders.Authorization = `Bearer ${tokenRef.current}`;

        // Fetch latest DB before applying update so stale tabs never overwrite other users' saves
        let base = current;
        try {
          const latestRes = await fetch(`/api/data?portal=${portal}`, {
            headers: authHeaders,
            credentials: 'include',
            cache: 'no-store',
          });
          if (latestRes.ok) {
            const latestJson = (await latestRes.json().catch(() => ({}))) as { data?: SchoolDB };
            if (latestJson.data) {
              base = normalizeDB(latestJson.data, portal);
            }
          }
        } catch {
          // Fall back to in-memory snapshot if pre-fetch fails
        }

        const next = normalizeDB(updater(base), portal);
        setDb(next);

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          ...authHeaders,
        };
        const res = await fetch(`/api/data?portal=${portal}`, {
          method: 'PUT',
          headers,
          credentials: 'include',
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
        savingRef.current = false;
        setSaving(false);
      }
    },
    [handleLogout, portal, showToast]
  );

  return (
    <>
      {loading ? (
        <main className="login" style={{ placeItems: 'center', display: 'grid' }}>
          <div className="box" style={{ textAlign: 'center' }}>
            <img
              src={logoSrc}
              alt=""
              style={{
                height: 56,
                width: 'auto',
                maxWidth: 160,
                objectFit: 'contain',
                margin: '0 auto 12px',
                display: 'block',
                borderRadius: portal === 'college' ? 0 : '50%',
              }}
            />
            <h1>{displayName}</h1>
            <p className="lead" style={{ marginBottom: 0 }}>
              Loading...
            </p>
          </div>
        </main>
      ) : db ? (
        <AppShell
          db={db}
          me={me}
          saving={saving}
          onUpdateDB={handleUpdateDB}
          onLogout={handleLogout}
          onToast={showToast}
        />
      ) : (
        <main className="login" style={{ placeItems: 'center', display: 'grid' }}>
          <div className="box" style={{ textAlign: 'center' }}>
            <h1>{displayName}</h1>
            <p className="lead">{loadError || 'Unable to load your dashboard.'}</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="submit" style={{ width: 'auto', paddingInline: '20px' }} onClick={() => void loadSchoolData()}>
                Retry
              </button>
              <button type="button" className="link" onClick={() => void handleLogout()}>
                Sign out
              </button>
            </div>
          </div>
        </main>
      )}
      <div id="toast" className={toastOpen ? 'on' : undefined} role="status">
        {toastMsg}
      </div>
    </>
  );
}
