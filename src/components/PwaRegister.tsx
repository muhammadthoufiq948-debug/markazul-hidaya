'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type PlatformKind = 'ios-chrome' | 'ios-safari' | 'android-inapp' | 'android' | 'other';

function detectPlatform(): PlatformKind {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) {
    return /CriOS/.test(ua) ? 'ios-chrome' : 'ios-safari';
  }
  if (/Android/i.test(ua)) {
    if (/FBAN|FBAV|Instagram|WhatsApp|wv\b/i.test(ua)) return 'android-inapp';
    return 'android';
  }
  return 'other';
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function PwaRegister() {
  const pathname = usePathname();
  const [isCollege, setIsCollege] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<PlatformKind>('other');
  const [installed, setInstalled] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const collegeRoute =
      pathname?.startsWith('/college') ||
      new URLSearchParams(window.location.search).get('portal') === 'college';
    setIsCollege(Boolean(collegeRoute));

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    if (isStandaloneMode()) {
      setInstalled(true);
      return;
    }

    setInstalled(false);
    setPlatform(detectPlatform());

    const dismissKey = collegeRoute ? 'pwa-install-dismissed-college' : 'pwa-install-dismissed';
    try {
      setDismissed(sessionStorage.getItem(dismissKey) === '1');
    } catch {
      // Ignore storage errors
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [pathname]);

  const canShowButton =
    !installed && !dismissed && (Boolean(deferredPrompt) || platform !== 'other');

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowGuide(true);
  }

  function handleDismiss() {
    setDismissed(true);
    const dismissKey = isCollege ? 'pwa-install-dismissed-college' : 'pwa-install-dismissed';
    try {
      sessionStorage.setItem(dismissKey, '1');
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <>
      {canShowButton && (
        <div className="pwa-install-wrap">
          <button type="button" className="pwa-install-btn" onClick={() => void handleInstallClick()}>
            Install App
          </button>
          <button
            type="button"
            className="pwa-install-close"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
          >
            ×
          </button>
        </div>
      )}

      {showGuide && (
        <div
          className="pwa-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div className="pwa-modal" onClick={(e) => e.stopPropagation()}>
            <h3 id="pwa-guide-title">
              {isCollege ? 'Install College App' : 'Install Markaz School App'}
            </h3>
            {platform === 'ios-chrome' && (
              <ol>
                <li>
                  Tap the <b>Share</b> icon (square with ↑ arrow) in the top-right address bar.
                </li>
                <li>
                  Scroll down and tap <b>Add to Home Screen</b>.
                </li>
                <li>
                  Tap <b>Add</b>. (If <b>Add to Home Screen</b> is not shown in Chrome on your iOS
                  version, open this page in <b>Safari</b> and tap Share ↑ → <b>Add to Home Screen</b>.)
                </li>
              </ol>
            )}
            {platform === 'ios-safari' && (
              <ol>
                <li>
                  Tap the <b>Share</b> button (square with ↑ arrow) at the bottom of Safari.
                </li>
                <li>
                  Scroll down and tap <b>Add to Home Screen</b>.
                </li>
                <li>
                  Tap <b>Add</b> to install the app icon on your home screen.
                </li>
              </ol>
            )}
            {platform === 'android-inapp' && (
              <ol>
                <li>
                  Tap the menu (<b>⋮</b>) in the top corner and select <b>Open in Chrome</b>.
                </li>
                <li>
                  In Chrome, tap <b>Install App</b> or open menu (<b>⋮</b>) → <b>Install app</b> /{' '}
                  <b>Add to Home screen</b>.
                </li>
              </ol>
            )}
            {(platform === 'android' || platform === 'other') && (
              <ol>
                <li>
                  Tap your browser menu (<b>⋮</b>) in the top-right corner.
                </li>
                <li>
                  Select <b>Install app</b> or <b>Add to Home screen</b>.
                </li>
              </ol>
            )}
            <button type="button" className="b" onClick={() => setShowGuide(false)}>
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
