import { LegalPage } from '@/components/LegalPage';

export const metadata = { title: 'Politique de confidentialité' };

export default function Privacy() {
  return (
    <LegalPage title="Politique de confidentialité" updated="13 décembre 2026">
      <p className="rounded-xl bg-amber-50 p-3 text-sm">
        Modèle à faire relire par un·e juriste. Une analyse d’impact (AIPD) et un registre des traitements doivent être réalisés avant
        l’ouverture publique, vu la nature sensible des données.
      </p>
      <h2>Responsable du traitement</h2>
      <p>[Nom de l’éditeur, adresse, e-mail de contact pour les données personnelles].</p>
      <h2>Des données sensibles</h2>
      <p>
        Le simple fait d’être inscrit·e sur Polyamour révèle ta vie relationnelle et, si tu l’indiques, ton orientation sexuelle. Ce sont des
        données sensibles au sens de l’article 9 du RGPD. Nous ne les traitons qu’avec ton <strong>consentement explicite</strong>, recueilli
        séparément des CGU, et que tu peux retirer à tout moment en supprimant ton compte.
      </p>
      <h2>Données collectées et finalités</h2>
      <ul>
        <li><strong>Compte</strong> : adresse e-mail et mot de passe chiffré, pour te connecter.</li>
        <li><strong>Profil</strong> : pseudo, date de naissance (seul l’âge est affiché), genre, orientation facultative, présentation, ville, intentions et situation relationnelle, photos : pour te présenter aux autres membres.</li>
        <li><strong>Questionnaire d’intentions</strong> : lu uniquement par l’équipe de modération pour valider ton inscription.</li>
        <li><strong>Selfie de vérification</strong> : comparé à tes photos par un·e modérateur·rice, puis supprimé dès la décision. Il n’est jamais publié.</li>
        <li><strong>Activité</strong> : likes, matchs, messages, publications, commentaires, signalements : pour faire fonctionner le service et assurer la sécurité.</li>
      </ul>
      <h2>Minimisation et sécurité</h2>
      <ul>
        <li>Pas de nom de famille ni de téléphone. Ta position est réduite au centre de ta ville et les distances sont arrondies à 5 km.</li>
        <li>Les métadonnées des photos (dont la position GPS) sont supprimées avant envoi.</li>
        <li>Les photos ne sont jamais publiques : le serveur vérifie à chaque affichage que la personne qui les demande est un membre validé·e.</li>
        <li>Données hébergées en France (o2switch, Clermont-Ferrand), chiffrées en transit (HTTPS). Mots de passe stockés sous forme d’empreinte (scrypt). Accès de l’équipe de modération limité au nécessaire.</li>
        <li>Notifications sans contenu, et aucune connexion aux réseaux sociaux.</li>
      </ul>
      <h2>Sous-traitants</h2>
      <ul>
        <li>o2switch (hébergement de l’application, de la base de données, des photos et des e-mails), France.</li>
        <li>Services de notification de ton navigateur (Google, Mozilla, Apple), uniquement si tu actives les notifications : le message ne contient ni nom ni contenu.</li>
        <li>[Si activé : Sightengine, détection automatique de nudité sur les photos de profil.]</li>
        <li>Open-Meteo (recherche de ville : seul le nom tapé est transmis).</li>
      </ul>
      <h2>Durées de conservation</h2>
      <ul>
        <li>Compte inactif depuis 2 ans : supprimé après un e-mail d’avertissement.</li>
        <li>Inscription jamais finalisée : supprimée après 90 jours.</li>
        <li>Journaux de modération et signalements traités : 1 an.</li>
        <li>Compte supprimé : tes contenus sont aussi effacés des signalements, sauf signalement grave encore ouvert (mineur, menace), conservé jusqu’à son traitement.</li>
        <li>Selfies de vérification : supprimés dès la décision.</li>
      </ul>
      <h2>Tes droits</h2>
      <p>
        Tu peux à tout moment télécharger toutes tes données et supprimer ton compte en un clic depuis les paramètres. Tu disposes aussi des
        droits d’accès, de rectification, d’opposition et de limitation en écrivant à [e-mail], et du droit d’introduire une réclamation auprès
        de la CNIL (ou de l’autorité de ton pays).
      </p>
    </LegalPage>
  );
}
