import { LegalPage } from '@/components/LegalPage';

export const metadata = { title: 'Conditions générales d’utilisation' };

export default function CGU() {
  return (
    <LegalPage title="Conditions générales d’utilisation" updated="13 décembre 2026">
      <p className="rounded-xl bg-amber-50 p-3 text-sm">
        Modèle à faire relire par un·e juriste avant l’ouverture publique. Les mentions entre crochets sont à compléter.
      </p>
      <h2>1. Objet</h2>
      <p>
        Les présentes conditions encadrent l’utilisation de Polyamour, service en ligne de rencontres et de communauté destiné aux personnes
        majeures polyamoureuses ou en non-monogamie éthique, édité par [nom de l’éditeur].
      </p>
      <h2>2. Inscription</h2>
      <ul>
        <li>Le service est réservé aux personnes âgées de 18 ans ou plus. Toute fausse déclaration entraîne la fermeture du compte.</li>
        <li>L’inscription suppose l’acceptation de la charte, des présentes CGU et un consentement explicite au traitement des données sensibles.</li>
        <li>Chaque profil est examiné par l’équipe de modération, qui peut le valider, demander un complément ou le refuser de façon motivée.</li>
        <li>Un seul compte par personne. Le compte est personnel et ne peut être cédé.</li>
      </ul>
      <h2>3. Règles de conduite</h2>
      <p>
        Chaque membre s’engage à respecter la charte : honnêteté, consentement, respect des refus, bienveillance et discrétion. Sont notamment
        interdits : la recherche de relations uniquement sexuelles, les contenus sexuellement explicites, la prostitution et toute activité
        commerciale, le harcèlement, les propos haineux, l’usurpation d’identité, la diffusion d’informations ou d’images d’autrui sans son
        accord.
      </p>
      <h2>4. Période d’essai</h2>
      <p>Pendant les 14 premiers jours, le nombre de likes et de nouvelles conversations par jour est limité afin de limiter les comptes jetables.</p>
      <h2>5. Modération et sanctions</h2>
      <p>
        Polyamour applique l’échelle de sanctions décrite dans la charte. Toute décision est motivée et notifiée au membre, qui peut la
        contester une fois depuis son espace, conformément au règlement européen sur les services numériques (DSA). Les contenus manifestement
        illicites peuvent être signalés aux autorités.
      </p>
      <h2>6. Signalement de contenus</h2>
      <p>
        Tout membre peut signaler un profil, une photo, un message, une publication ou un commentaire. Les signalements graves sont traités sous
        24 h, les autres sous 72 h. Toute personne, même non membre, peut signaler un contenu illicite à [adresse e-mail de contact].
      </p>
      <h2>7. Responsabilité</h2>
      <p>
        Polyamour met en relation des personnes et n’est pas partie aux relations nouées entre membres. Nous recommandons de faire preuve de
        prudence lors d’une première rencontre : lieu public, prévenir une personne de confiance.
      </p>
      <h2>8. Résiliation</h2>
      <p>Chaque membre peut supprimer son compte à tout moment depuis les paramètres. La suppression est immédiate et définitive.</p>
      <h2>9. Droit applicable</h2>
      <p>Les présentes CGU sont soumises au droit français. [Préciser la juridiction compétente et la médiation de la consommation le cas échéant.]</p>
    </LegalPage>
  );
}
