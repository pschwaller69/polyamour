import { useId } from 'react';

export function LogoMark({ size = 32 }: { size?: number }) {
  // Identifiant unique : plusieurs logos coexistent sur la page (dont un masqué)
  const id = `pa-g-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b3d8f" />
          <stop offset="1" stopColor="#e0607e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id})`} />
      <circle cx="24" cy="27" r="11" fill="none" stroke="#fff" strokeWidth="4" />
      <circle cx="40" cy="27" r="11" fill="none" stroke="#fff" strokeWidth="4" opacity=".85" />
      <circle cx="32" cy="40" r="11" fill="none" stroke="#fff" strokeWidth="4" opacity=".7" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={34} />
      <span className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-tight text-plum-900">Polyamour</span>
        <span className="mt-0.5 text-xs font-semibold text-plum-700">Aimer à plusieurs</span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-ink-500">Trouples</span>
      </span>
    </span>
  );
}
