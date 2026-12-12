'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import QRCode from 'qrcode';
import { openHtmlWindow } from '@/lib/printables';
import type { PortalKind, SchoolDB } from '@/types/school';

interface QrScannerTabProps {
  db: SchoolDB;
  portal?: PortalKind;
  onToast: (msg: string) => void;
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
    // Not a valid URL
  }
  return null;
}

export function QrScannerTab({ db, portal, onToast }: QrScannerTabProps) {
  const [origin, setOrigin] = useState('https://markazul-hidayaattendance.vercel.app');
  const [targetPath, setTargetPath] = useState(
    portal === 'college' ? '/college' : portal === 'school' ? '/school' : '/'
  );
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scannedText, setScannedText] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const pathOptions =
    portal === 'college'
      ? [{ value: '/college', label: `College Portal (${origin}/college)` }]
      : portal === 'school'
        ? [{ value: '/school', label: `School Portal (${origin}/school)` }]
        : [
            { value: '/', label: `Main Website (${origin}/)` },
            { value: '/login', label: `Login Page (${origin}/login)` },
          ];

  const activePath = pathOptions.some((o) => o.value === targetPath)
    ? targetPath
    : pathOptions[0].value;
  const targetUrl = `${origin}${activePath}`;
  const institutionName = db.settings.name || 'MARKAZ PUBLIC SCHOOL';
  const logoSrc = db.settings.logo || '/images/logo.png';

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(targetUrl, {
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
  }, [targetUrl]);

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
    return () => {
      stopScanner();
    };
  }, []);

  function handleDetectedValue(raw: string) {
    const clean = raw.trim();
    if (!clean) return;
    stopScanner();
    setScannedText(clean);
    const navUrl = resolveNavigableUrl(clean);
    if (navUrl) {
      onToast('QR scanned! Opening website...');
      window.location.assign(navUrl);
    } else {
      onToast('QR scanned');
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
        'Live camera QR scanning is not supported in this browser. Use your phone camera app to scan the QR code, or upload a QR image below.'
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
      setScanError(
        'QR image scanning is not supported in this browser. Please scan using your phone camera.'
      );
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const found = await detector.detect(bitmap);
      bitmap.close?.();
      const raw = found?.[0]?.rawValue;
      if (raw) {
        handleDetectedValue(raw);
      } else {
        setScanError('No QR code found in that image.');
      }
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

  function handlePrintPoster() {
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
      <div class="url">${escapeHtml(targetUrl)}</div>
    </div><script>window.onload=function(){setTimeout(function(){window.print()},250)}</script></body></html>`;
    openHtmlWindow(html);
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(targetUrl);
      onToast('Website link copied');
    } catch {
      onToast(targetUrl);
    }
  }

  const scannedNavUrl = scannedText ? resolveNavigableUrl(scannedText) : null;

  return (
    <>
      <h2 className="t">QR Code &amp; Scanner</h2>
      <p className="mut">
        Share or print the website QR code below. Scanning it with any phone camera opens our
        website directly.
      </p>

      <div className="fm" style={{ alignItems: 'center' }}>
        <select
          value={activePath}
          onChange={(e) => setTargetPath(e.target.value)}
          aria-label="Website destination for QR code"
        >
          {pathOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <button type="button" className="b" onClick={handleDownloadQr} disabled={!qrDataUrl}>
          Download QR
        </button>
        <button type="button" className="b" onClick={handlePrintPoster} disabled={!qrDataUrl}>
          Print QR Poster
        </button>
        <button type="button" className="out" onClick={() => void handleCopyUrl()}>
          Copy Link
        </button>
      </div>

      {qrDataUrl && (
        <div
          className="tw"
          style={{
            padding: 20,
            textAlign: 'center',
            maxWidth: 360,
            marginBottom: 20,
          }}
        >
          <img
            src={qrDataUrl}
            alt="Website QR Code"
            style={{
              width: 240,
              height: 240,
              borderRadius: 12,
              background: '#fff',
              padding: 8,
              display: 'block',
              margin: '0 auto 10px',
            }}
          />
          <b style={{ display: 'block', marginBottom: 4 }}>{institutionName}</b>
          <small className="mut" style={{ wordBreak: 'break-all' }}>
            {targetUrl}
          </small>
        </div>
      )}

      <h3>QR Scanner</h3>
      <p className="mut">
        Scan any website QR code using your camera or by choosing a QR image to open it directly.
      </p>
      <div className="fm" style={{ alignItems: 'center' }}>
        {!scanning ? (
          <button type="button" className="b" onClick={() => void startCameraScanner()}>
            Start Camera Scanner
          </button>
        ) : (
          <button type="button" className="x" onClick={stopScanner}>
            Stop Scanner
          </button>
        )}
        <label className="out" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span>Scan QR from Image</span>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => void handleImageUpload(e)}
            style={{ maxWidth: 200 }}
          />
        </label>
      </div>

      {scanning && (
        <div style={{ marginTop: 12, maxWidth: 360 }}>
          <video
            ref={videoRef}
            playsInline
            muted
            style={{
              width: '100%',
              borderRadius: 14,
              border: '1px solid var(--line)',
              background: '#000',
            }}
          />
        </div>
      )}

      {scanError && (
        <div className="demo" style={{ marginTop: 10 }}>
          {scanError}
        </div>
      )}

      {scannedText && (
        <div className="tw" style={{ padding: 14, marginTop: 12 }}>
          <div>
            <b>Scanned Result:</b> {scannedText}
          </div>
          {scannedNavUrl && (
            <div style={{ marginTop: 8 }}>
              <a className="b" href={scannedNavUrl}>
                Open Website
              </a>
            </div>
          )}
        </div>
      )}
    </>
  );
}
