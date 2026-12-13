'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { Logo } from '@/components/Logo';
import { PhotoManager, VerificationPanel } from '@/components/PhotoManager';
import { draftFromProfile, draftProblems, draftToRow, emptyDraft, IdentityFields, IntentionFields, type Draft } from '@/components/ProfileFields';
import { Alert, Button, Card, Chip, Spinner } from '@/components/ui';
import { CHARTER } from '@/lib/labels';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Photo } from '@/lib/types';

const STEPS = ['Charte', 'Intentions', 'Profil', 'Photos', 'Vérification', 'Envoi'];

export default function Onboarding() {
  const router = useRouter();
  const { session, userId, profile, loading, refresh, signOut } = useAuth();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(emptyDraft);
  const [charter, setCharter] = useState<boolean[]>(CHARTER.map(() => false));
  const [terms, setTerms] = useState(false);
  const [consent, setConsent] = useState(false);
  const [sexOnly, setSexOnly] = useState<null | boolean>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [init, setInit] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace('/connexion?suite=/bienvenue');
      return;
    }
    if (profile && !['draft', 'needs_info'].includes(profile.status)) {
      router.replace(routeFor(profile));
      return;
    }
    if (!init) {
      if (profile) {
        setD(draftFromProfile(profile));
        const accepted = !!profile.charter_accepted_at;
        setCharter(CHARTER.map(() => accepted));
        setTerms(!!profile.terms_accepted_at);
        setConsent(!!profile.sensitive_data_consent_at);
        setSexOnly(accepted ? false : null);
        setStep(profile.status === 'needs_info' ? 1 : accepted ? 3 : 0);
      }
      setInit(true);
    }
  }, [loading, session, profile, router, init]);

  const set = useCallback((patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch })), []);
  const onPhotos = useCallback((list: Photo[]) => setPhotos(list), []);

  if (loading || !session || !init) return <Spinner />;

  const go = (n: number) => {
    setProblems([]);
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  const next = async () => {
    if (step === 0) {
      const p: string[] = [];
      if (!charter.every(Boolean)) p.push('Accepte chacun des cinq engagements.');
      if (!terms) p.push('Accepte les conditions générales d’utilisation.');
      if (!consent) p.push('Le consentement au traitement de tes données relationnelles est nécessaire pour utiliser Polyamour.');
      if (p.length) return setProblems(p);
      return go(1);
    }
    if (step === 1) {
      if (sexOnly === null) return setProblems(['Réponds à la dernière question.']);
      if (sexOnly) return setProblems([]);
      const p = draftProblems(d, 'intentions');
      if (p.length) return setProblems(p);
      return go(profile ? 2 : 2);
    }
    if (step === 2) {
      const p = draftProblems(d, 'identity');
      if (p.length) return setProblems(p);
      setBusy(true);
      const now = new Date().toISOString();
      const row = {
        id: userId,
        ...draftToRow(d),
        charter_accepted_at: profile?.charter_accepted_at ?? now,
        terms_accepted_at: profile?.terms_accepted_at ?? now,
        sensitive_data_consent_at: profile?.sensitive_data_consent_at ?? now,
      };
      const { error } = profile
        ? await supabase().from('profiles').update(row).eq('id', userId!)
        : await supabase().from('profiles').insert(row);
      setBusy(false);
      if (error) return setProblems([errorMessage(error)]);
      await refresh();
      return go(3);
    }
    if (step === 3) {
      if (!photos.some((p) => p.status !== 'rejected')) return setProblems(['Ajoute au moins une photo où ton visage est visible.']);
      return go(4);
    }
    if (step === 4) return go(5);
    if (step === 5) {
      setBusy(true);
      const { error } = await supabase()
        .from('profiles')
        .update({ ...draftToRow(d), status: 'pending' })
        .eq('id', userId!);
      setBusy(false);
      if (error) return setProblems([errorMessage(error)]);
      const p = await refresh();
      router.replace(routeFor(p));
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <button onClick={() => signOut().then(() => router.replace('/'))} className="text-sm text-ink-500 hover:underline">
          Se déconnecter
        </button>
      </div>

      <ol className="mb-6 flex gap-1" aria-label="Étapes">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <div className={`h-1.5 rounded-full ${i <= step ? 'bg-plum-600' : 'bg-ink-200'}`} />
            <span className={`mt-1 hidden text-[11px] sm:block ${i === step ? 'font-semibold text-plum-800' : 'text-ink-400'}`}>{s}</span>
          </li>
        ))}
      </ol>

      {profile?.status === 'needs_info' && profile.moderator_message && (
        <div className="mb-6">
          <Alert kind="warning">
            <strong>L’équipe de modération te demande un complément :</strong>
            <br />
            {profile.moderator_message}
          </Alert>
        </div>
      )}

      <Card className="space-y-6 p-6">
        {step === 0 && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-ink-900">Bienvenue sur Polyamour</h1>
              <p className="mt-2 text-ink-600">
                Polyamour est l’espace des relations multiples honnêtes, consenties et durables, pas un site de plans d’un soir. Avant d’aller plus
                loin, lis et accepte chacun de nos engagements.
              </p>
            </div>
            <ul className="space-y-3">
              {CHARTER.map((c, i) => (
                <li key={c.title}>
                  <label className="flex items-start gap-3 rounded-2xl border border-ink-100 p-4 hover:bg-plum-50/50">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-plum-700"
                      checked={charter[i]}
                      onChange={(e) => setCharter((x) => x.map((v, j) => (j === i ? e.target.checked : v)))}
                    />
                    <span>
                      <span className="block font-semibold text-ink-900">
                        {i + 1}. {c.title}
                      </span>
                      <span className="text-sm text-ink-600">{c.text}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-sm text-ink-600">
              Sont refusés : les profils qui cherchent uniquement du sexe, les annonces de « plans », l’échangisme et le libertinage, le contenu
              sexuellement explicite, la tromperie, la prostitution, le harcèlement, la haine, les faux profils et les mineurs.{' '}
              <Link href="/charte" target="_blank" className="font-semibold text-plum-700 underline">
                Lire la charte complète
              </Link>
            </p>
            <label className="flex items-start gap-3 text-sm text-ink-700">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-plum-700" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
              <span>
                J’accepte les{' '}
                <Link href="/cgu" target="_blank" className="underline">
                  conditions générales d’utilisation
                </Link>
                .
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-2xl bg-plum-50 p-4 text-sm text-ink-800">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-plum-700" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>
                <strong>Consentement explicite (article 9 du RGPD).</strong> J’accepte que Polyamour traite des données révélant ma vie relationnelle
                et, si je l’indique, mon orientation sexuelle, dans le seul but de faire fonctionner le service. Je peux retirer ce consentement à
                tout moment en supprimant mon compte.{' '}
                <Link href="/confidentialite" target="_blank" className="underline">
                  En savoir plus
                </Link>
              </span>
            </label>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-ink-900">Tes intentions</h1>
              <p className="mt-2 text-ink-600">Ces réponses aident l’équipe à s’assurer que chacun·e partage les valeurs de Polyamour.</p>
            </div>
            <IntentionFields d={d} set={set} />
            <div className="space-y-2">
              <p className="text-sm font-semibold text-ink-800">8. Cherches-tu avant tout des rencontres sexuelles, sans lien affectif ?</p>
              <div className="flex gap-2">
                <Chip active={sexOnly === false} onClick={() => setSexOnly(false)}>
                  Non
                </Chip>
                <Chip active={sexOnly === true} onClick={() => setSexOnly(true)}>
                  Oui
                </Chip>
              </div>
              {sexOnly && (
                <Alert kind="warning">
                  Merci pour ta franchise. Polyamour est pensé pour des relations affectives et durables : ce n’est probablement pas le bon endroit
                  pour ce que tu cherches. Si tu changes d’avis, tu peux modifier ta réponse.
                </Alert>
              )}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-ink-900">Ton profil</h1>
              <p className="mt-2 text-ink-600">Sur Polyamour, les profils sont centrés sur le texte : prends le temps de te présenter.</p>
            </div>
            <IdentityFields d={d} set={set} lockBirthdate={!!profile && profile.status !== 'draft'} />
          </>
        )}

        {step === 3 && userId && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-ink-900">Tes photos</h1>
            </div>
            <PhotoManager userId={userId} onChange={onPhotos} />
          </>
        )}

        {step === 4 && userId && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-ink-900">Selfie de vérification</h1>
              <p className="mt-2 text-ink-600">Facultatif, mais fortement recommandé. Tu peux aussi le faire plus tard depuis ton profil.</p>
            </div>
            <VerificationPanel userId={userId} />
          </>
        )}

        {step === 5 && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-ink-900">Prêt·e à envoyer ton dossier ?</h1>
              <p className="mt-2 text-ink-600">
                Un·e modérateur·rice va lire tes réponses et ton profil. Tu recevras une réponse sous 48 h en général : validation, demande de
                complément ou refus motivé.
              </p>
            </div>
            <ul className="space-y-1 text-sm text-ink-700">
              <li>✓ Charte et consentement acceptés</li>
              <li>✓ Questionnaire d’intentions complété</li>
              <li>✓ Profil de {d.display_name || '…'} à {d.place?.name ?? '…'}</li>
              <li>✓ {photos.filter((p) => p.status !== 'rejected').length} photo(s)</li>
            </ul>
          </>
        )}

        {problems.length > 0 && (
          <Alert kind="error">
            <ul className="space-y-1">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Alert>
        )}

        <div className="flex gap-3">
          {step > 0 && (
            <Button variant="secondary" onClick={() => go(step - 1)} disabled={busy}>
              Retour
            </Button>
          )}
          <Button onClick={next} disabled={busy || (step === 1 && sexOnly === true)} className="flex-1">
            {busy ? 'Enregistrement…' : step === 5 ? 'Envoyer mon dossier' : step === 4 ? 'Continuer' : 'Suivant'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
