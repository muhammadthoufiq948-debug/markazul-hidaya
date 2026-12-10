'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createDefaultDB } from '@/lib/defaults';
import type { PortalKind, PublicBranding, SchoolDB, SessionUser } from '@/types/school';

interface LoginViewProps {
  branding?: PublicBranding;
  collegeBranding?: PublicBranding;
  initialPortal?: PortalKind;
  onLoginSuccess: (payload: { token: string; user: SessionUser; data: SchoolDB; migrated?: boolean }) => void;
}

export function LoginView({
  branding,
  collegeBranding,
  initialPortal = 'school',
  onLoginSuccess,
}: LoginViewProps) {
  const [portal, setPortal] = useState<PortalKind>(initialPortal);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('admin@gmail.com');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [recoveryNewPw, setRecoveryNewPw] = useState('');
  const [showRecoveryPw, setShowRecoveryPw] = useState(false);

  async function handleRecoverySubmit(e: FormEvent) {
    e.preventDefault();
    if (!recoveryEmail.trim() || !recoveryKey.trim() || !recoveryNewPw) {
      setMessage({
        text: 'Enter Admin email, recovery key, and your new password.',
        isError: true,
      });
      return;
    }

    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/auth/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recoveryEmail.trim(),
          recoveryKey: recoveryKey.trim(),
          newPassword: recoveryNewPw,
          portal,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        setMessage({
          text: payload.error || 'Could not reset Admin password.',
          isError: true,
        });
        setSubmitting(false);
        return;
      }

      setLoginId(recoveryEmail.trim());
      setPassword(recoveryNewPw);
      setRecoveryKey('');
      setRecoveryNewPw('');
      setRecoveryMode(false);
      setMessage({
        text: payload.message || 'Admin password updated. Click Login to sign in.',
        isError: false,
      });
    } catch {
      setMessage({
        text: 'Could not reach the server. Please check your connection and try again.',
        isError: true,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!loginId.trim() || !password) {
      setMessage({ text: 'Enter your email or phone number and your password.', isError: true });
      return;
    }

    setSubmitting(true);
    setMessage(null);

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: loginId.trim(), password, portal }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        code?: string;
        error?: string;
        token?: string;
        user?: SessionUser;
        data?: SchoolDB;
      };

      if (res.status === 404 && payload.code === 'DATABASE_EMPTY') {
        let initialData: Partial<SchoolDB> = createDefaultDB(portal);
        if (portal === 'school') {
          try {
            const legacyRaw = window.localStorage.getItem('cm');
            if (legacyRaw) {
              const parsed = JSON.parse(legacyRaw);
              if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.teachers)) {
                initialData = parsed;
              }
            }
          } catch {
            // Ignore malformed legacy localStorage
          }
        }

        const bootRes = await fetch('/api/bootstrap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: loginId.trim(), password, portal, data: initialData }),
        });
        const bootPayload = (await bootRes.json().catch(() => ({}))) as {
          error?: string;
          token?: string;
          user?: SessionUser;
          data?: SchoolDB;
          migrated?: boolean;
        };

        if (!bootRes.ok || !bootPayload.token || !bootPayload.user || !bootPayload.data) {
          setMessage({
            text: bootPayload.error || 'Could not initialize MongoDB. Sign in as Admin.',
            isError: true,
          });
          setSubmitting(false);
          return;
        }

        onLoginSuccess({
          token: bootPayload.token,
          user: bootPayload.user,
          data: bootPayload.data,
          migrated: true,
        });
        return;
      }

      if (!res.ok || !payload.token || !payload.user || !payload.data) {
        setMessage({
          text: payload.error || 'Email, phone number or password is incorrect.',
          isError: true,
        });
        setSubmitting(false);
        return;
      }

      onLoginSuccess({
        token: payload.token,
        user: payload.user,
        data: payload.data,
      });
    } catch {
      setMessage({
        text: 'Could not reach the server. Please check your connection and try again.',
        isError: true,
      });
      setSubmitting(false);
    }
  }

  const activeBranding = portal === 'college' ? collegeBranding : branding;
  const bgSrc = activeBranding?.loginBg || activeBranding?.bg || '/images/campus-bg.jpg';
  const logoSrc = activeBranding?.logo || '/images/logo.png';
  const institutionName =
    portal === 'college'
      ? activeBranding?.name || 'Markazul Hidaya College'
      : activeBranding?.name || 'Markazul Hidaya Kottampadi';

  return (
    <main id="login" className="login">
      <aside className="side">
        <div className="bg" id="bgSide">
          <img
            src={bgSrc}
            alt=""
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>
        <div className="isl" aria-hidden="true">
          <svg className="a" viewBox="0 0 400 400">
            <rect x="70" y="70" width="260" height="260" />
            <rect x="70" y="70" width="260" height="260" transform="rotate(45 200 200)" />
            <circle cx="200" cy="200" r="150" />
            <rect x="120" y="120" width="160" height="160" />
            <rect x="120" y="120" width="160" height="160" transform="rotate(45 200 200)" />
            <circle cx="200" cy="200" r="60" />
          </svg>
          <svg className="b" viewBox="0 0 400 400">
            <rect x="70" y="70" width="260" height="260" />
            <rect x="70" y="70" width="260" height="260" transform="rotate(45 200 200)" />
            <circle cx="200" cy="200" r="150" />
            <rect x="120" y="120" width="160" height="160" />
            <rect x="120" y="120" width="160" height="160" transform="rotate(45 200 200)" />
            <circle cx="200" cy="200" r="60" />
          </svg>
          <svg className="m" viewBox="0 0 100 100">
            <path d="M62 8A44 44 0 1 0 62 92A36 36 0 1 1 62 8z" />
          </svg>
          <svg className="s" style={{ left: '18%', top: '12%' }} viewBox="0 0 20 20">
            <path d="M10 0L12 8L20 10L12 12L10 20L8 12L0 10L8 8z" />
          </svg>
          <svg className="s" style={{ left: '60%', top: '24%', animationDelay: '1s' }} viewBox="0 0 20 20">
            <path d="M10 0L12 8L20 10L12 12L10 20L8 12L0 10L8 8z" />
          </svg>
          <svg className="s" style={{ left: '36%', top: '46%', animationDelay: '2s' }} viewBox="0 0 20 20">
            <path d="M10 0L12 8L20 10L12 12L10 20L8 12L0 10L8 8z" />
          </svg>
        </div>
        <div className="side-brand">
          <div
            className="crest"
            aria-hidden="true"
            style={
              portal === 'college'
                ? {
                    borderRadius: 14,
                    width: 'auto',
                    maxWidth: 220,
                    height: 84,
                    padding: '8px 16px',
                  }
                : undefined
            }
          >
            <img
              src={logoSrc}
              alt=""
              style={{
                width: portal === 'college' ? 'auto' : '100%',
                height: '100%',
                maxWidth: '100%',
                objectFit: 'contain',
                borderRadius: portal === 'college' ? 6 : '50%',
              }}
            />
          </div>
          <div>
            <h2>{institutionName}</h2>
            <p>Knowledge, character and community, in one place.</p>
          </div>
        </div>
      </aside>

      <div className="formside">
        <div className="box">
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <button
              type="button"
              className={portal === 'school' ? 'b' : 'out'}
              style={{ flex: 1 }}
              onClick={() => {
                setPortal('school');
                setMessage(null);
              }}
            >
              School Portal
            </button>
            <button
              type="button"
              className={portal === 'college' ? 'b' : 'out'}
              style={{ flex: 1 }}
              onClick={() => {
                setPortal('college');
                setMessage(null);
              }}
            >
              College Portal
            </button>
          </div>
          <h1>
            {recoveryMode
              ? 'Password recovery'
              : portal === 'college'
                ? 'College Portal'
                : 'Welcome back'}
          </h1>
          <p className="lead">
            {recoveryMode
              ? 'Teachers & students: ask Admin to reset your password. Admin can reset using the Vercel recovery key.'
              : portal === 'college'
                ? 'Sign in to Markazul Hidaya College (Degree & PUC).'
                : 'Sign in with your registered email or phone number.'}
          </p>
          {recoveryMode ? (
            <form onSubmit={handleRecoverySubmit} noValidate>
              <div className="field">
                <label htmlFor="rec-email">Admin email</label>
                <input
                  id="rec-email"
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  autoComplete="username"
                  placeholder="admin@gmail.com"
                />
              </div>
              <div className="field">
                <label htmlFor="rec-key">Recovery key (ADMIN_RECOVERY_KEY)</label>
                <input
                  id="rec-key"
                  type="password"
                  value={recoveryKey}
                  onChange={(e) => setRecoveryKey(e.target.value)}
                  placeholder="Recovery key from Vercel Environment Variables"
                />
              </div>
              <div className="field">
                <label htmlFor="rec-pw">New password</label>
                <div className="pw">
                  <input
                    id="rec-pw"
                    type={showRecoveryPw ? 'text' : 'password'}
                    value={recoveryNewPw}
                    onChange={(e) => setRecoveryNewPw(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Enter any new password"
                  />
                  <button type="button" onClick={() => setShowRecoveryPw((v) => !v)}>
                    {showRecoveryPw ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setRecoveryMode(false);
                    setMessage(null);
                  }}
                >
                  Back to login
                </button>
              </div>
              <button className="submit" type="submit" disabled={submitting}>
                {submitting ? 'Resetting...' : 'Reset Admin Password'}
              </button>
              {message && (
                <div className={`msg${message.isError ? ' err' : ''}`} role="status">
                  {message.text}
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="id">Email or phone number</label>
                <input
                  id="id"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  autoComplete="username"
                  placeholder="name@example.com or phone"
                />
              </div>
              <div className="field">
                <label htmlFor="pw">Password</label>
                <div className="pw">
                  <input
                    id="pw"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button type="button" onClick={() => setShowPw((v) => !v)}>
                    {showPw ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    if (loginId.includes('@')) setRecoveryEmail(loginId.trim());
                    setRecoveryMode(true);
                    setMessage(null);
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <button className="submit" type="submit" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Login'}
              </button>
              {message && (
                <div className={`msg${message.isError ? ' err' : ''}`} role="status">
                  {message.text}
                </div>
              )}
            </form>
          )}
          <Link href="/" className="back">
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
