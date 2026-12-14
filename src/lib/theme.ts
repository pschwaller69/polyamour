'use client';
import { useEffect, useState } from 'react';
import { THEME_KEY as KEY } from './theme-script';

export type ThemeChoice = 'system' | 'light' | 'dark';

function systemDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function readTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(choice: ThemeChoice) {
  const dark = choice === 'dark' || (choice === 'system' && systemDark());
  document.documentElement.classList.toggle('dark', dark);
}

/** Suit le réglage de l'appareil quand le choix est « automatique ». */
export function useSystemThemeSync() {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (readTheme() === 'system') applyTheme('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
}

/** Enregistre le choix sur l'appareil (et l'applique). */
export function storeTheme(c: ThemeChoice) {
  try {
    if (c === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, c);
  } catch {}
  applyTheme(c);
}

export function useTheme(): [ThemeChoice, (c: ThemeChoice) => void] {
  const [choice, setChoice] = useState<ThemeChoice>('system');
  useEffect(() => setChoice(readTheme()), []);
  const set = (c: ThemeChoice) => {
    storeTheme(c);
    setChoice(c);
  };
  return [choice, set];
}
