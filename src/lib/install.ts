'use client';
import { useEffect, useState } from 'react';

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

declare global {
  interface Window {
    __installPrompt?: InstallPromptEvent | null;
    __installed?: boolean;
  }
}

/**
 * - installed : l'appli tourne déjà en mode installé ;
 * - prompt : le navigateur propose l'installation (Chrome, Edge, Samsung…) ;
 * - ios : Safari sur iPhone/iPad, installation par Partager → Sur l'écran d'accueil ;
 * - manual : autre navigateur, installation par son menu (ou impossible).
 */
export type InstallState = 'installed' | 'prompt' | 'ios' | 'manual';

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__installPrompt = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    window.__installPrompt = null;
    window.__installed = true;
    notify();
  });
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

function compute(): InstallState {
  if (window.__installed || isStandalone()) return 'installed';
  if (window.__installPrompt) return 'prompt';
  if (isIos()) return 'ios';
  return 'manual';
}

/** null tant que le navigateur n'a pas été interrogé (rendu serveur). */
export function useInstall() {
  const [state, setState] = useState<InstallState | null>(null);
  useEffect(() => {
    const update = () => setState(compute());
    update();
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);
  const install = async () => {
    const e = window.__installPrompt;
    if (!e) return false;
    await e.prompt();
    const { outcome } = await e.userChoice;
    window.__installPrompt = null;
    if (outcome === 'accepted') window.__installed = true;
    setState(compute());
    return outcome === 'accepted';
  };
  return { state, install };
}
