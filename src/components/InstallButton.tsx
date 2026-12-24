'use client';
import { useState } from 'react';
import { useInstall } from '@/lib/install';
import { Button, Modal } from './ui';

function Steps({ ios }: { ios: boolean }) {
  if (ios)
    return (
      <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-700">
        <li>Ouvre Polyamour dans Safari.</li>
        <li>
          Touche le bouton <strong>Partager</strong> (le carré avec une flèche vers le haut).
        </li>
        <li>
          Choisis <strong>Sur l’écran d’accueil</strong>, puis <strong>Ajouter</strong>.
        </li>
      </ol>
    );
  return (
    <div className="space-y-3 text-sm text-ink-700">
      <p>Ton navigateur ne propose pas l’installation en un clic. Tu peux :</p>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          sur Android, ouvrir le menu du navigateur (⋮) et choisir <strong>Installer l’application</strong> ou{' '}
          <strong>Ajouter à l’écran d’accueil</strong> ;
        </li>
        <li>sur ordinateur, ouvrir Polyamour dans Chrome ou Edge et cliquer sur l’icône d’installation dans la barre d’adresse ;</li>
        <li>
          sur iPhone ou iPad, utiliser Safari : <strong>Partager</strong> → <strong>Sur l’écran d’accueil</strong>.
        </li>
      </ul>
    </div>
  );
}

/**
 * Bouton « Installer l'application ». Ouvre la fenêtre d'installation du
 * navigateur quand elle existe, sinon explique la marche à suivre.
 * Ne s'affiche pas quand l'appli est déjà installée (sauf showInstalled).
 */
export function InstallButton({
  variant = 'primary',
  className = '',
  showInstalled = false,
  iconOnly = false,
}: {
  variant?: 'primary' | 'secondary' | 'ghost';
  className?: string;
  showInstalled?: boolean;
  /** Version compacte (icône seule) pour l'en-tête mobile. */
  iconOnly?: boolean;
}) {
  const { state, install } = useInstall();
  const [help, setHelp] = useState(false);
  if (!state) return null;
  if (state === 'installed')
    return showInstalled ? <p className="text-sm text-ink-600">Polyamour est installée sur cet appareil.</p> : null;
  const onClick = async () => {
    if (state === 'prompt') await install().catch(() => {});
    else setHelp(true);
  };
  const icon = (
    <svg
      viewBox="0 0 24 24"
      className={iconOnly ? 'h-5 w-5' : 'h-4 w-4'}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
    </svg>
  );
  return (
    <>
      {iconOnly ? (
        <button
          type="button"
          onClick={onClick}
          className={`rounded-full p-2 text-plum-700 hover:bg-ink-100 ${className}`}
          aria-label="Installer l’application"
          title="Installer l’application"
        >
          {icon}
        </button>
      ) : (
        <Button variant={variant} className={className} onClick={onClick}>
          {icon}
          Installer l’application
        </Button>
      )}
      <Modal open={help} onClose={() => setHelp(false)} title="Installer Polyamour">
        <Steps ios={state === 'ios'} />
        <p className="mt-4 text-sm text-ink-500">
          L’application s’ouvre ensuite en plein écran depuis ton écran d’accueil, comme une appli classique, et peut recevoir les
          notifications.
        </p>
      </Modal>
    </>
  );
}
