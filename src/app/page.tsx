'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { AppVersion } from '@/components/AppVersion';
import { InstallButton } from '@/components/InstallButton';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemePicker';
import { ButtonLink } from '@/components/ui';
import { CHARTER } from '@/lib/labels';

export default function Home() {
  const { userId, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && userId) router.replace(routeFor(profile));
  }, [loading, userId, profile, router]);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link href="/connexion" className="text-sm font-semibold text-plum-800 hover:underline">
            Se connecter
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-5 pb-16 pt-10 md:pt-20">
        <p className="mb-4 inline-block rounded-full bg-plum-100 px-3 py-1 text-xs font-semibold text-plum-800">
          France · Belgique · Suisse · Québec · Luxembourg
        </p>
        <h1 className="max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-ink-900 md:text-6xl">
          L’espace des relations multiples <span className="text-plum-700">honnêtes, consenties et durables.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-ink-600">
          Polyamour réunit les personnes polyamoureuses et en non-monogamie éthique qui cherchent du lien : relations durables, trouples,
          relations secondaires, amitiés et une communauté pour échanger. Pas de plans d’un soir : chaque profil est lu et validé par un humain.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/inscription" className="px-7 py-3 text-base">
            Rejoindre Polyamour
          </ButtonLink>
          <ButtonLink href="/charte" variant="secondary" className="px-7 py-3 text-base">
            Lire la charte
          </ButtonLink>
          <InstallButton variant="ghost" className="px-5 py-3 text-base" />
        </div>
      </section>

      <section className="bg-surface py-16">
        <div className="mx-auto grid max-w-5xl gap-6 px-5 md:grid-cols-3">
          {[
            {
              t: 'Des profils validés',
              d: 'Un questionnaire d’intentions, la charte acceptée point par point et une relecture humaine avant d’apparaître. Les profils « juste sexe » restent dehors.',
            },
            {
              t: 'Des rencontres près de chez toi',
              d: 'Découvre les membres par distance et par âge, filtre par intention et par situation. Un match naît d’un intérêt réciproque.',
            },
            {
              t: 'Une vraie communauté',
              d: 'Un fil d’actualité et des groupes : débuter, jalousie et compersion, parentalité, communication, groupes régionaux…',
            },
          ].map((f) => (
            <div key={f.t} className="rounded-2xl bg-plum-50 p-6">
              <h2 className="text-lg font-bold text-plum-900">{f.t}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-700">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-16">
        <h2 className="text-2xl font-bold text-ink-900">Nos cinq engagements</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-5">
          {CHARTER.map((c, i) => (
            <li key={c.title} className="rounded-2xl border border-ink-100 bg-surface p-5">
              <span className="text-sm font-bold text-plum-600">{i + 1}</span>
              <p className="mt-1 font-semibold text-ink-900">{c.title}</p>
              <p className="mt-1 text-sm text-ink-600">{c.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm text-ink-500">
          Ton intimité est protégée : position limitée à la ville, photos jamais publiques, données hébergées dans l’Union européenne, export et
          suppression en un clic.
        </p>
      </section>

      <footer className="border-t border-ink-100 bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-5 py-6 text-sm text-ink-500">
          <span>© {new Date().getFullYear()} Polyamour</span>
          <Link href="/charte" className="hover:underline">Charte</Link>
          <Link href="/cgu" className="hover:underline">CGU</Link>
          <Link href="/confidentialite" className="hover:underline">Confidentialité</Link>
          <Link href="/mentions-legales" className="hover:underline">Mentions légales</Link>
          <AppVersion className="ml-auto self-center" />
        </div>
      </footer>
    </div>
  );
}
