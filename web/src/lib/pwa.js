import { useCallback, useEffect, useState } from 'react';

let deferredInstallPrompt = null;
const promptListeners = new Set();

function notifyPromptListeners() {
  promptListeners.forEach((listener) => listener(deferredInstallPrompt));
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    notifyPromptListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    notifyPromptListeners();
  });
}

export function detectStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
    window.navigator.standalone === true
  );
}

export function detectIosSafari() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isOtherBrowser = /CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  return !isOtherBrowser && /Safari/i.test(ua);
}

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;

  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Silent no-op when browser or sandbox blocks Service Worker registration
      });
    },
    { once: true }
  );
}

export function usePwaInstall() {
  const [promptEvent, setPromptEvent] = useState(deferredInstallPrompt);
  const [isStandalone, setIsStandalone] = useState(detectStandaloneMode);
  const [isIosSafari] = useState(detectIosSafari);

  useEffect(() => {
    promptListeners.add(setPromptEvent);
    const mql = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayChange = () => setIsStandalone(detectStandaloneMode());
    mql?.addEventListener?.('change', onDisplayChange);

    const onInstalled = () => setIsStandalone(true);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      promptListeners.delete(setPromptEvent);
      mql?.removeEventListener?.('change', onDisplayChange);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const canInstall = !isStandalone && (Boolean(promptEvent) || isIosSafari);

  const triggerInstall = useCallback(async () => {
    if (isStandalone) return { status: 'already-installed' };

    if (promptEvent) {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice.catch(() => ({ outcome: 'dismissed' }));
      if (choice?.outcome === 'accepted') {
        deferredInstallPrompt = null;
        notifyPromptListeners();
      }
      return { status: choice?.outcome || 'dismissed', mode: 'native' };
    }

    if (isIosSafari) {
      return { status: 'instructions', mode: 'ios' };
    }

    return { status: 'unavailable' };
  }, [isStandalone, isIosSafari, promptEvent]);

  return {
    canInstall,
    isIosSafari,
    isStandalone,
    triggerInstall
  };
}
