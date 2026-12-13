'use client';
import Link from 'next/link';
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { signedUrls, type Bucket } from '@/lib/photos';

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  const styles = {
    primary: 'bg-plum-700 text-white hover:bg-plum-800 disabled:bg-plum-300',
    secondary: 'bg-white text-plum-800 border border-plum-200 hover:bg-plum-50 disabled:opacity-50',
    ghost: 'text-plum-700 hover:bg-plum-50 disabled:opacity-50',
    danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
  }[variant];
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum-500 disabled:cursor-not-allowed ${styles} ${className}`}
    />
  );
}

export function ButtonLink({ href, children, variant = 'primary', className = '' }: { href: string; children: ReactNode; variant?: 'primary' | 'secondary'; className?: string }) {
  const styles = variant === 'primary' ? 'bg-plum-700 text-white hover:bg-plum-800' : 'bg-white text-plum-800 border border-plum-200 hover:bg-plum-50';
  return (
    <Link href={href} className={`inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition ${styles} ${className}`}>
      {children}
    </Link>
  );
}

export function Field({
  label,
  hint,
  children,
  error,
  group = false,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  error?: string | null;
  /** true quand le champ contient plusieurs boutons (puces) plutôt qu'un seul contrôle */
  group?: boolean;
}) {
  const inner = (
    <>
      <span className="block text-sm font-semibold text-ink-800">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink-500">{hint}</span>}
      {error && <span className="block text-xs text-red-600">{error}</span>}
    </>
  );
  if (group)
    return (
      <div role="group" aria-label={label} className="block space-y-1.5">
        {inner}
      </div>
    );
  return <label className="block space-y-1.5">{inner}</label>;
}

export const inputClass =
  'w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-[15px] text-ink-900 placeholder:text-ink-400 focus:border-plum-500 focus:outline-none focus:ring-2 focus:ring-plum-200';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-ink-100 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}

export function Alert({ kind = 'info', children }: { kind?: 'info' | 'error' | 'success' | 'warning'; children: ReactNode }) {
  const styles = {
    info: 'bg-plum-50 text-plum-900 border-plum-100',
    error: 'bg-red-50 text-red-800 border-red-100',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-100',
    warning: 'bg-amber-50 text-amber-900 border-amber-100',
  }[kind];
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export function Spinner({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-ink-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-plum-200 border-t-plum-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Chip({ children, active, onClick }: { children: ReactNode; active?: boolean; onClick?: () => void }) {
  const cls = `rounded-full border px-3 py-1.5 text-sm transition ${
    active ? 'border-plum-600 bg-plum-600 text-white' : 'border-ink-200 bg-white text-ink-700 hover:border-plum-300'
  }`;
  if (!onClick) return <span className={`inline-block rounded-full bg-plum-50 px-2.5 py-1 text-xs font-medium text-plum-800`}>{children}</span>;
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

export function Badge({ children, tone = 'plum' }: { children: ReactNode; tone?: 'plum' | 'green' | 'amber' | 'red' | 'gray' }) {
  const styles = {
    plum: 'bg-plum-100 text-plum-800',
    green: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-amber-100 text-amber-900',
    red: 'bg-red-100 text-red-800',
    gray: 'bg-ink-100 text-ink-700',
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${styles}`}>{children}</span>;
}

export function VerifiedBadge() {
  return (
    <span title="Profil vérifié par selfie" className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">
      <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
        <path d="M10 1.5l2.2 1.6 2.7-.2.9 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.9 2.6-2.7-.2L10 18.5l-2.2-1.6-2.7.2-.9-2.6L2 12.9l.9-2.6L2 7.7l2.2-1.6.9-2.6 2.7.2L10 1.5zm-1.2 11.3l5-5-1.1-1.1-3.9 3.9-1.8-1.8L5.9 9.9l2.9 2.9z" />
      </svg>
      Vérifié
    </span>
  );
}

/** Image privée servie par lien signé temporaire. */
export function PrivateImage({ bucket = 'photos', path, alt, className = '' }: { bucket?: Bucket; path: string | null; alt: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (!path) return;
    signedUrls(bucket, [path]).then((m) => alive && setUrl(m[path] ?? null));
    return () => {
      alive = false;
    };
  }, [bucket, path]);
  if (!path || !url) return <div className={`bg-gradient-to-br from-plum-100 to-rose-100 ${className}`} aria-label={alt} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={`object-cover ${className}`} loading="lazy" />;
}

export function Avatar({ path, name, size = 40 }: { path: string | null; name: string; size?: number }) {
  return (
    <div className="relative shrink-0 overflow-hidden rounded-full bg-plum-100" style={{ width: size, height: size }}>
      {path ? (
        <PrivateImage path={path} alt={name} className="h-full w-full" />
      ) : (
        <span className="flex h-full w-full items-center justify-center font-semibold text-plum-700" style={{ fontSize: size / 2.4 }}>
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink-200 bg-white/60 px-6 py-12 text-center">
      <p className="font-semibold text-ink-800">{title}</p>
      {children && <div className="mt-2 text-sm text-ink-500">{children}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-ink-900">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1 text-ink-500 hover:bg-ink-100" aria-label="Fermer">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
