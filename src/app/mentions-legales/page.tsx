import { LegalPage } from '@/components/LegalPage';

export const metadata = { title: 'Mentions légales' };

export default function Mentions() {
  return (
    <LegalPage title="Mentions légales" updated="13 décembre 2026">
      <h2>Éditeur</h2>
      <p>[Nom ou raison sociale] · [Forme juridique, capital] · [Adresse] · [SIREN / RCS] · [E-mail de contact]</p>
      <p>Directeur ou directrice de la publication : [Nom].</p>
      <h2>Hébergement</h2>
      <p>
        Application et données : O2SWITCH SAS, Chemin des Pardiaux, 63000 Clermont-Ferrand, France · o2switch.fr. Les serveurs sont situés
        en France.
      </p>
      <h2>Signalement de contenus illicites</h2>
      <p>
        Tout contenu illicite peut être signalé depuis l’application ou à [e-mail de contact]. Les contenus pédocriminels, terroristes ou
        haineux peuvent aussi être signalés sur la plateforme officielle Pharos : internet-signalement.gouv.fr.
      </p>
    </LegalPage>
  );
}
