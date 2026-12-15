'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { openHtmlWindow } from '@/lib/printables';
import { readClientToken, readClientUser } from '@/lib/clientSession';
import type { PublicBranding, SessionUser } from '@/types/school';

const ABOUT_CARDS = [
  {
    title: 'Vision and Mission',
    body: 'The main vision of Markazul Hidaya is to provide quality education along with strong moral and ethical values. It believes that education is not only about acquiring academic knowledge but also about developing good character, discipline, responsibility, and respect for others. Its mission is to guide students towards a successful and meaningful life.',
  },
  {
    title: 'Islamic Education',
    body: 'Islamic education is one of the important foundations of Markazul Hidaya. The institution gives importance to the Holy Qur’an, Hadith, Islamic history, Fiqh, and other areas of Islamic knowledge. Students are encouraged to follow Islamic teachings in their daily lives and develop qualities such as honesty, kindness, patience, discipline, and respect.',
  },
  {
    title: 'Academic Excellence',
    body: 'Markazul Hidaya gives importance to academic development and modern education. It encourages students to improve their knowledge, communication skills, creativity, and critical thinking. Through proper guidance and educational activities, students are motivated to achieve their academic goals and prepare themselves for future opportunities.',
  },
  {
    title: 'Character Development',
    body: 'Character development is an essential part of the educational journey at Markazul Hidaya. The institution focuses on building students with good manners, self-confidence, leadership qualities, and social responsibility. Students are encouraged to respect teachers, parents, elders, and fellow students. The values of Iman, Taqwa, Adab, and Akhlaq remain important in shaping their personalities.',
  },
  {
    title: 'Co-Curricular Activities',
    body: 'Apart from academic education, Markazul Hidaya encourages students to participate in various co-curricular and extracurricular activities. Cultural programmes, competitions, debates, speeches, sports, arts, and literary activities provide opportunities for students to discover their talents. These activities help them develop teamwork, creativity, confidence, and leadership skills.',
  },
  {
    title: 'Social Responsibility',
    body: 'Markazul Hidaya believes that educated individuals should have a positive impact on society. It encourages students to understand social issues, help others, maintain unity, and develop a spirit of service. The institution aims to produce responsible citizens who respect humanity, promote peace, and work for the welfare of their communities.',
  },
] as const;

interface PublicHomeViewProps {
  branding?: PublicBranding;
  initialSessionUser?: SessionUser | null;
}

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcode[]>;
}

type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveNavigableUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && typeof window !== 'undefined') {
    return `${window.location.origin}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Not a URL
  }
  return null;
}

export function PublicHomeView({ branding, initialSessionUser = null }: PublicHomeViewProps) {
  const bgSrc = branding?.bg || '/images/campus-bg.jpg';
  const logoSrc = branding?.logo || '/images/logo.png';
  const institutionName = branding?.name || 'Markazul Hidaya Kottampadi';
  const customVisionMission = [branding?.vision, branding?.mission].filter(Boolean).join(' ');

  const [sessionUser, setSessionUser] = useState<SessionUser | null>(initialSessionUser);

  const [qrOpen, setQrOpen] = useState(false);
  const [siteOrigin, setSiteOrigin] = useState('https://markazul-hidayaattendance.vercel.app');

  useEffect(() => {
    if (sessionUser) return;
    const localToken = readClientToken('school');
    const localUser = readClientUser('school');
    if (localToken && localUser) {
      setSessionUser(localUser);
    }
  }, [sessionUser]);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scannedText, setScannedText] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setSiteOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!qrOpen) return;
    let cancelled = false;
    QRCode.toDataURL(siteOrigin, {
      width: 320,
      margin: 2,
      color: { dark: '#0a1a33', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [qrOpen, siteOrigin]);

  function stopScanner() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  }

  useEffect(() => {
    return () => stopScanner();
  }, []);

  function closeModal() {
    stopScanner();
    setScanError('');
    setQrOpen(false);
  }

  function handleDetectedValue(raw: string) {
    const clean = raw.trim();
    if (!clean) return;
    stopScanner();
    setScannedText(clean);
    const navUrl = resolveNavigableUrl(clean);
    if (navUrl) {
      window.location.assign(navUrl);
    }
  }

  async function startCameraScanner() {
    setScanError('');
    setScannedText('');
    const BarcodeDetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;

    if (!BarcodeDetectorCtor) {
      setScanError(
        'Live camera scanning is not supported in this browser. Use your phone camera app to scan the QR code, or upload a QR image below.'
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError('Camera access is not available on this device/browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });

      window.setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        timerRef.current = window.setInterval(async () => {
          const video = videoRef.current;
          if (!video || video.readyState < 2) return;
          try {
            const found = await detector.detect(video);
            const raw = found?.[0]?.rawValue;
            if (raw) handleDetectedValue(raw);
          } catch {
            // Keep scanning
          }
        }, 350);
      }, 60);
    } catch (err) {
      stopScanner();
      setScanError(
        err instanceof Error
          ? err.message
          : 'Could not start camera. Please allow camera permission.'
      );
    }
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanError('');
    const BarcodeDetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;

    if (!BarcodeDetectorCtor) {
      setScanError('QR image scanning is not supported in this browser.');
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const found = await detector.detect(bitmap);
      bitmap.close?.();
      const raw = found?.[0]?.rawValue;
      if (raw) handleDetectedValue(raw);
      else setScanError('No QR code found in that image.');
    } catch {
      setScanError('Could not read QR code from that image.');
    }
  }

  function handleDownloadQr() {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'markaz-website-qr.png';
    link.click();
  }

  function handlePrintQr() {
    if (!qrDataUrl) return;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(
      institutionName
    )} - Website QR</title><style>
      body{font-family:Arial,sans-serif;margin:0;padding:32px;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff;color:#0a1a33}
      .card{border:2px solid #0a1a33;border-radius:18px;padding:32px 36px;text-align:center;max-width:420px;width:100%}
      .logo{width:78px;height:78px;object-fit:contain;border-radius:50%;margin-bottom:10px}
      h1{font-size:22px;margin:0 0 6px}
      p{margin:6px 0;color:#334155;font-size:14px}
      .qr{width:280px;height:280px;margin:18px auto;display:block}
      .url{font-size:12px;color:#0f766e;word-break:break-all;font-weight:700}
      @media print{body{padding:0}.card{border-width:1px}}
    </style></head><body><div class="card">
      <img class="logo" src="${escapeHtml(logoSrc)}" alt="">
      <h1>${escapeHtml(institutionName)}</h1>
      <p>Scan this QR code with your phone camera to open our website directly</p>
      <img class="qr" src="${qrDataUrl}" alt="Website QR Code">
      <div class="url">${escapeHtml(siteOrigin)}</div>
    </div><script>window.onload=function(){setTimeout(function(){window.print()},250)}</script></body></html>`;
    openHtmlWindow(html);
  }

  const scannedNavUrl = scannedText ? resolveNavigableUrl(scannedText) : null;

  return (
    <main id="home" className="hero">
      <button
        type="button"
        onClick={() => setQrOpen(true)}
        aria-label="Website QR and Scanner"
        style={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 30,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 14px',
          borderRadius: 999,
          background: 'rgba(10, 26, 51, 0.78)',
          border: '1px solid rgba(255, 255, 255, 0.28)',
          color: '#fff',
          backdropFilter: 'blur(10px)',
          cursor: 'pointer',
          fontSize: '0.88rem',
          fontWeight: 600,
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <path d="M14 14h3v3h-3zM17 17h4v4h-4zM14 20h3" />
        </svg>
        <span>QR / Scanner</span>
      </button>
      <div className="bg" id="bgHome">
        <img
          src={bgSrc}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
      <div className="shade" />

      <div className="wrap">
        <div className="crest intro" aria-hidden="true">
          <img
            src={logoSrc}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              objectPosition: 'center',
              borderRadius: '50%',
              display: 'block',
            }}
          />
        </div>
        <h1 className="intro">{institutionName}</h1>
        <p className="sub intro">
          A Legacy of Knowledge and Excellence: Blending Islamic values with modern education for
          tomorrow’s leaders.
        </p>
        <div className="btns intro">
          {sessionUser ? (
            <Link
              href="/school"
              className="btn p"
              onClick={async (e) => {
                const localToken = readClientToken('school');
                if (localToken) {
                  e.preventDefault();
                  await fetch('/api/auth?portal=school', {
                    headers: { Authorization: `Bearer ${localToken}` },
                    credentials: 'include',
                    cache: 'no-store',
                  }).catch(() => {});
                  window.location.href = '/school';
                }
              }}
            >
              Open Dashboard ({sessionUser.name})
            </Link>
          ) : null}
          <Link href="/login" className={sessionUser ? 'btn o' : 'btn p'}>
            {sessionUser ? 'Switch Account' : 'Login'}
          </Link>
          <button type="button" className="btn o" id="apply">
            Apply now
          </button>
        </div>

        <section className="glass control-card" aria-label="Control">
          <img
            src="/images/coordinator.jpg"
            alt="Muhammad Salik Saquafi"
            className="control-photo"
          />
          <div className="control-info">
            <span className="control-tag">Control</span>
            <h2>MUHAMMAD SALIK SAQUAFI</h2>
            <p>Coordinator, Markazul Hidaya Group of Institutions</p>
          </div>
        </section>

        <h2 className="abt">About Markazul Hidaya</h2>
        <div className="cards abc">
          {ABOUT_CARDS.map((card, index) => (
            <section key={card.title} className="glass">
              <h2>{card.title}</h2>
              <p>{index === 0 && customVisionMission ? customVisionMission : card.body}</p>
            </section>
          ))}
        </div>

        <section
          className="glass control-card"
          aria-label="Web Created By"
          style={{ marginTop: '28px' }}
        >
          <img src="/images/developer.jpg" alt="Muhammad Thoufiq" className="control-photo" />
          <div className="control-info">
            <span className="control-tag">Web Created By</span>
            <h2>MUHAMMAD THOUFIQ</h2>
            <p>
              Passionate about modern web technology, digital innovation, and building smart,
              user-friendly software solutions for education.{' '}
              <a href="tel:7558997293" className="dev-phone">
                7558997293
              </a>
            </p>
          </div>
        </section>
      </div>

      {qrOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Website QR and Scanner"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            background: 'rgba(5, 13, 28, 0.72)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            style={{
              background: '#0d2240',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 18,
              padding: 20,
              width: '100%',
              maxWidth: 400,
              maxHeight: '90vh',
              overflowY: 'auto',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <b style={{ fontSize: '1.08rem' }}>Website QR &amp; Scanner</b>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.25)',
                  color: '#fff',
                  borderRadius: 999,
                  width: 32,
                  height: 32,
                  cursor: 'pointer',
                  fontSize: '1.1rem',
                }}
              >
                ×
              </button>
            </div>

            {qrDataUrl && (
              <>
                <img
                  src={qrDataUrl}
                  alt="Website QR Code"
                  style={{
                    width: 210,
                    height: 210,
                    borderRadius: 12,
                    background: '#fff',
                    padding: 8,
                    margin: '0 auto 10px',
                    display: 'block',
                  }}
                />
                <div style={{ fontSize: '0.82rem', opacity: 0.85, wordBreak: 'break-all', marginBottom: 12 }}>
                  {siteOrigin}
                </div>
              </>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 14 }}>
              <button type="button" className="btn p" onClick={handlePrintQr} disabled={!qrDataUrl}>
                Print QR
              </button>
              <button type="button" className="btn o" onClick={handleDownloadQr} disabled={!qrDataUrl}>
                Download QR
              </button>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.14)', margin: '12px 0' }} />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {!scanning ? (
                <button type="button" className="btn p" onClick={() => void startCameraScanner()}>
                  Scan QR (Camera)
                </button>
              ) : (
                <button type="button" className="btn o" onClick={stopScanner}>
                  Stop Camera
                </button>
              )}
              <label
                className="btn o"
                style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
              >
                Scan Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageUpload(e)}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {scanning && (
              <video
                ref={videoRef}
                playsInline
                muted
                style={{
                  width: '100%',
                  marginTop: 12,
                  borderRadius: 12,
                  background: '#000',
                }}
              />
            )}

            {scanError && (
              <p style={{ color: '#fca5a5', fontSize: '0.84rem', marginTop: 10 }}>{scanError}</p>
            )}

            {scannedText && (
              <div style={{ marginTop: 10, fontSize: '0.88rem', wordBreak: 'break-all' }}>
                <div>Scanned: {scannedText}</div>
                {scannedNavUrl && (
                  <a href={scannedNavUrl} className="btn p" style={{ marginTop: 8, display: 'inline-block' }}>
                    Open Website
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
