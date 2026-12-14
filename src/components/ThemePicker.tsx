'use client';
import { useAuth } from '@/components/AuthProvider';
import { call } from '@/lib/api';
import { useTheme, type ThemeChoice } from '@/lib/theme';

/** Choix du thème, enregistré aussi sur le compte quand on est connecté (il suit alors sur tous les appareils). */
function useAccountTheme(): [ThemeChoice, (c: ThemeChoice) => void] {
  const [choice, setLocal] = useTheme();
  const { userId, profile } = useAuth();
  const set = (c: ThemeChoice) => {
    setLocal(c);
    if (userId && profile) void call('setPreferences', { theme: c === 'system' ? null : c }).catch(() => {});
  };
  return [choice, set];
}

const options: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Automatique' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

export function ThemePicker() {
  const [choice, setChoice] = useAccountTheme();
  return (
    <div role="radiogroup" aria-label="Thème" className="inline-flex rounded-full border border-ink-200 bg-ink-50 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={choice === o.value}
          onClick={() => setChoice(o.value)}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
            choice === o.value ? 'bg-plum-700 text-white shadow-sm' : 'text-ink-600 hover:text-ink-900'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Petit bouton lune/soleil pour basculer vite entre clair et sombre. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const [, setChoice] = useAccountTheme();
  return (
    <button
      type="button"
      onClick={() => setChoice(document.documentElement.classList.contains('dark') ? 'light' : 'dark')}
      className={`rounded-full p-2 text-ink-600 hover:bg-ink-100 ${className}`}
      aria-label="Basculer entre thème clair et sombre"
      title="Thème clair / sombre"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 dark:hidden" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
      </svg>
      <svg viewBox="0 0 24 24" className="hidden h-5 w-5 dark:block" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}
