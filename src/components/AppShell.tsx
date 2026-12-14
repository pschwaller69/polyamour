'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { call } from '@/lib/api';
import { isUsable, routeFor, useAuth } from './AuthProvider';
import { AppVersion } from './AppVersion';
import { InstallButton } from './InstallButton';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemePicker';
import { Spinner } from './ui';

const icons = {
  discover:
    'M12 21s-7.5-4.6-9.3-9.4C1.4 8 3.6 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.7 1.2-1.6 2.8-2.7 4.8-2.7 3.6 0 5.8 3.5 4.5 7.1C19.5 16.4 12 21 12 21z',
  messages: 'M4 5h16v11H8l-4 4V5z',
  community:
    'M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM2 19c0-3 2.7-5 6-5s6 2 6 5M12.5 14.5c1-.3 2.2-.5 3.5-.5 3.3 0 6 2 6 5',
  profile: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9c0-4 3.6-7 8-7s8 3 8 7',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z',
};

function NavIcon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}

export function AppShell({ children, requireTeam = false }: { children: ReactNode; requireTeam?: boolean }) {
  const { userId, profile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [notices, setNotices] = useState(0);

  const usable = isUsable(profile);
  const isTeam = profile?.role === 'moderator' || profile?.role === 'admin';

  useEffect(() => {
    if (loading) return;
    if (!userId) router.replace(`/connexion?suite=${encodeURIComponent(pathname)}`);
    else if (!usable) router.replace(routeFor(profile));
    else if (requireTeam && !isTeam) router.replace('/decouvrir');
  }, [loading, userId, usable, profile, requireTeam, isTeam, router, pathname]);

  useEffect(() => {
    if (!usable || !profile) return;
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      const b = await call<{ unread: number; notices: number }>('badges').catch(() => null);
      if (!b) return;
      setUnread(b.unread);
      setNotices(b.notices);
    };
    void load();
    const interval = setInterval(load, 20_000);
    const onVisible = () => void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [usable, profile, pathname]);

  if (loading || !userId || !usable || (requireTeam && !isTeam)) return <Spinner />;

  const items = [
    { href: '/decouvrir', label: 'Découvrir', icon: icons.discover, badge: 0 },
    { href: '/messages', label: 'Messages', icon: icons.messages, badge: unread },
    { href: '/communaute', label: 'Communauté', icon: icons.community, badge: 0 },
    { href: '/profil', label: 'Profil', icon: icons.profile, badge: notices },
    ...(isTeam ? [{ href: '/moderation', label: 'Modération', icon: icons.shield, badge: 0 }] : []),
  ];

  return (
    <div className="min-h-dvh pb-24 md:pb-0 md:pl-60">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink-100 bg-surface/90 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/decouvrir">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <InstallButton iconOnly />
          <ThemeToggle />
          <Link href="/parametres" className="rounded-full p-2 text-ink-600 hover:bg-ink-100" aria-label="Paramètres">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
            </svg>
          </Link>
        </div>
      </header>

      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-ink-100 bg-surface px-4 py-6 md:flex">
        <Link href="/decouvrir" className="mb-8 px-2">
          <Logo />
        </Link>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Navigation principale">
          {items.map((it) => {
            const active = pathname.startsWith(it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${active ? 'bg-plum-50 text-plum-800' : 'text-ink-600 hover:bg-ink-50'}`}
              >
                <NavIcon d={it.icon} />
                {it.label}
                {it.badge > 0 && <span className="ml-auto rounded-full bg-rose-500 px-2 text-xs text-white">{it.badge}</span>}
              </Link>
            );
          })}
        </nav>
        <InstallButton variant="secondary" className="mb-3 w-full" />
        <div className="flex items-center justify-between">
          <Link href="/parametres" className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-600 hover:bg-ink-50">
            Paramètres
          </Link>
          <ThemeToggle />
        </div>
        <Link href="/charte" className="rounded-xl px-3 py-2 text-sm font-semibold text-ink-600 hover:bg-ink-50">
          La charte
        </Link>
        <AppVersion className="mt-2 px-3" />
      </aside>

      <main className="mx-auto w-full max-w-3xl px-4 py-6">{children}</main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-ink-100 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Navigation principale"
      >
        {items.map((it) => {
          const active = pathname.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${active ? 'text-plum-700' : 'text-ink-500'}`}
            >
              <NavIcon d={it.icon} />
              {it.label}
              {it.badge > 0 && (
                <span className="absolute right-[calc(50%-20px)] top-1 min-w-[18px] rounded-full bg-rose-500 px-1 text-center text-[10px] leading-[18px] text-white">
                  {it.badge > 9 ? '9+' : it.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
