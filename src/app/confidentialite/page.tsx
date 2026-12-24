import Link from 'next/link';
import { Fill, LegalPage, Mail } from '@/components/LegalPage';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Politique de confidentialité' };

export default function Privacy() {
  const e = LEGAL.editor;
  return (
    <LegalPage title="Politique de confidentialité">
      <p className="rounded-xl bg-amber-50 p-3 text-sm">
        Version de travail à faire relire par un·e juriste, en cohérence avec l’analyse d’impact (AIPD) et le registre des traitements. Les
        repères surlignés sont à compléter.
      </p>

      <h2>Qui est responsable de tes données ?</h2>
      <p>
        <Fill value={e.name} label="nom de l’éditeur" />
        {e.kind === 'professionnel' && (
          <>
            , <Fill value={e.address} label="adresse" />
          </>
        )}
        , qui édite {LEGAL.site.name}
        {e.kind === 'particulier' ? ' à titre non professionnel' : ''}, est responsable des traitements décrits ici. Pour toute question sur
        tes données : <Mail to={LEGAL.privacyEmail} />.
        {LEGAL.dpo && <> Délégué·e à la protection des données : {LEGAL.dpo}.</>}
      </p>

      <h2>Des données sensibles, protégées en conséquence</h2>
      <p>
        Le simple fait d’être inscrit·e sur {LEGAL.site.name} révèle des éléments de ta vie relationnelle et sexuelle et, si tu l’indiques, ton
        orientation sexuelle. Ce sont des données sensibles au sens de l’article 9 du RGPD. Nous ne les traitons qu’avec ton{' '}
        <strong>consentement explicite</strong>, recueilli séparément des CGU au moment de l’inscription (et horodaté). Tu peux le retirer à
        tout moment en supprimant ton compte : comme ces données sont au cœur du service, il n’est pas possible de l’utiliser sans elles.
      </p>

      <h2>Ce que nous collectons, pourquoi, et sur quelle base</h2>
      <ul>
        <li>
          <strong>Compte</strong> (adresse e-mail, mot de passe sous forme d’empreinte, dates d’acceptation de la charte, des CGU et du
          consentement) : te connecter et t’écrire au sujet de ton compte. Base : exécution du contrat (CGU).
        </li>
        <li>
          <strong>Profil</strong> (pseudo, date de naissance dont seul l’âge est affiché, genre, orientation facultative, présentation, ville,
          intentions, situation relationnelle, liens avec tes partenaires, photos) : te présenter aux autres membres et te proposer des profils
          compatibles. Base : ton consentement explicite (art. 9.2.a RGPD) et l’exécution du contrat.
        </li>
        <li>
          <strong>Questionnaire d’intentions</strong> : lu uniquement par l’équipe de modération pour vérifier que ton projet correspond à la
          charte. Base : consentement explicite et intérêt légitime à préserver la communauté.
        </li>
        <li>
          <strong>Selfie de vérification</strong> : comparé à l’œil par un·e modérateur·rice à tes photos, sans reconnaissance faciale
          automatique, puis supprimé dès la décision. Il n’est jamais publié. Base : consentement explicite et intérêt légitime à lutter contre
          les faux profils.
        </li>
        <li>
          <strong>Activité</strong> (likes, passages, matchs, messages, publications, commentaires, réactions, blocages, signalements) : faire
          fonctionner le service. Base : exécution du contrat.
        </li>
        <li>
          <strong>Sécurité et modération</strong> (signalements avec une copie du contenu signalé, avis et sanctions, recours, notes internes de
          l’équipe, journal des actions de modération, signaux automatiques sur certains mots-clés) : faire respecter la charte et répondre
          aux obligations du règlement européen sur les services numériques. Base : intérêt légitime et obligation légale.
        </li>
        <li>
          <strong>Données techniques</strong> (cookie de session, adresse IP utilisée seulement pour limiter les tentatives de connexion et
          d’inscription, conservée 24 h) : sécuriser l’accès. Base : intérêt légitime.
        </li>
      </ul>
      <p>
        Nous ne faisons <strong>ni publicité, ni revente, ni profilage commercial</strong>. Aucune décision produisant des effets juridiques
        ou t’affectant de manière significative n’est prise de façon entièrement automatisée : la validation des profils et les sanctions sont
        décidées par des humains.
        {LEGAL.sightengine &&
          ' Seule exception : une photo détectée comme explicite par l’outil automatique est refusée ; tu en es informé·e et peux contester ce refus.'}
      </p>

      <h2>Qui voit quoi ?</h2>
      <ul>
        <li>Les autres membres validé·es voient ton profil public (pseudo, âge, ville, distance arrondie à 5 km, photos validées, présentation, intentions), sauf si tu es en mode invisible ou si vous vous êtes bloqué·es.</li>
        <li>Seules les personnes avec qui tu as matché lisent vos messages.</li>
        <li>L’équipe de modération (personnes désignées par l’éditeur, tenues à la confidentialité) accède à ce qui est nécessaire pour valider les inscriptions et traiter les signalements, y compris le contenu d’un message signalé.</li>
        <li>Ta date de naissance exacte, ton adresse e-mail et ta position ne sont jamais montrées aux autres membres.</li>
      </ul>

      <h2>Minimisation et sécurité</h2>
      <ul>
        <li>Pas de nom de famille ni de numéro de téléphone. Ta position est réduite au centre de ta ville et les distances sont arrondies à 5 km.</li>
        <li>Les métadonnées des photos (dont la position GPS) sont supprimées avant l’envoi.</li>
        <li>Les photos ne sont jamais publiques : le serveur vérifie à chaque affichage que la personne qui les demande y a droit.</li>
        <li>Données hébergées en France, chiffrées en transit (HTTPS). Mots de passe stockés sous forme d’empreinte (scrypt). Accès de l’équipe limité par rôle et tracé dans un journal.</li>
        <li>Les e-mails et notifications ne contiennent ni nom ni contenu de message, pour rester discrets sur un écran partagé.</li>
        <li>Aucune connexion via les réseaux sociaux, aucun outil de mesure d’audience ni traceur publicitaire.</li>
      </ul>

      <h2>Destinataires et sous-traitants</h2>
      <ul>
        <li><strong>{LEGAL.host.name}</strong> (France) : hébergement de l’application, de la base de données, des photos et envoi des e-mails.</li>
        <li>
          <strong>Services de notification de ton navigateur</strong> (Google, Mozilla, Apple selon ton appareil), uniquement si tu actives
          les notifications : le message transmis ne contient ni nom ni contenu. Ces services peuvent être situés hors de l’Union européenne.
        </li>
        {LEGAL.sightengine && (
          <li>
            <strong>Sightengine</strong> : analyse automatique des photos de profil pour détecter la nudité. Seule l’image est transmise, sans
            nom ni identifiant.
          </li>
        )}
        <li>
          <strong>Open-Meteo</strong> : quand tu cherches ta ville, ton navigateur interroge directement ce service ; il reçoit le nom tapé et,
          comme tout site, ton adresse IP. Aucune autre donnée ne lui est transmise.
        </li>
        <li>Les autorités judiciaires ou administratives, uniquement sur réquisition légale ou en cas de menace pour la vie ou la sécurité d’une personne.</li>
      </ul>

      <h2>Cookies</h2>
      <p>
        {LEGAL.site.name} n’utilise qu’un seul cookie, <code>pa_session</code>, strictement nécessaire pour te garder connecté·e (30 jours au
        plus). Ton choix de thème (clair ou sombre) est retenu dans ton navigateur, sans être envoyé au serveur. L’application installée garde
        aussi en cache des fichiers techniques pour fonctionner hors ligne, sans donnée personnelle. Tout cela est exempté de consentement.
      </p>

      <h2>Durées de conservation</h2>
      <ul>
        <li>Compte et profil : tant que le compte est actif. Compte inactif depuis 2 ans : supprimé, après un e-mail d’avertissement 30 jours avant.</li>
        <li>Inscription jamais finalisée : supprimée après 90 jours.</li>
        <li>Selfie de vérification : supprimé dès la décision ; la trace de la décision (sans image) est effacée 30 jours après.</li>
        <li>Messages : supprimés avec le compte de l’un ou l’autre des membres, ou à l’annulation du match.</li>
        <li>Signalements traités et journal de modération : 1 an.</li>
        <li>Compte supprimé : tes contenus sont aussi effacés des signalements, sauf signalement grave encore ouvert (mineur, menace), conservé jusqu’à son traitement.</li>
        <li>Adresses IP de limitation des tentatives : 24 h. Sessions : 30 jours au plus.</li>
        <li>
          Sauvegardes de l’hébergeur : les données supprimées peuvent y subsister jusqu’à la fin de leur cycle de rotation (
          <Fill value={LEGAL.host.backupRetention} label="durée de rétention des sauvegardes o2switch" />
          ), sans être utilisées.
        </li>
      </ul>

      <h2>Tes droits</h2>
      <p>
        Depuis les paramètres, tu peux à tout moment <strong>télécharger toutes tes données</strong> (portabilité) et{' '}
        <strong>supprimer ton compte</strong> en un clic, ce qui retire ton consentement. Tu peux corriger ton profil directement. Tu disposes
        aussi des droits d’accès, de rectification, d’effacement, d’opposition et de limitation, et du droit de définir des directives sur le
        sort de tes données après ton décès, en écrivant à <Mail to={LEGAL.privacyEmail} />. Nous répondons sous un mois.
      </p>
      <p>
        Tu peux introduire une réclamation auprès de la CNIL (cnil.fr) ou de l’autorité de protection des données de ton pays (APD en
        Belgique, PFPDT en Suisse, CAI au Québec, CNPD au Luxembourg).
      </p>

      <h2>Modifications</h2>
      <p>
        Toute modification importante de cette politique est annoncée dans l’application ou par e-mail. Voir aussi les{' '}
        <Link href="/cgu" className="underline">CGU</Link> et les <Link href="/mentions-legales" className="underline">mentions légales</Link>.
      </p>
    </LegalPage>
  );
}
