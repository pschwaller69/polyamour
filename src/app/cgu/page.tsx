import Link from 'next/link';
import { Fill, LegalPage, Mail } from '@/components/LegalPage';
import { isPro, LEGAL } from '@/lib/legal';

export const metadata = { title: 'Conditions générales d’utilisation' };

export default function CGU() {
  const e = LEGAL.editor;
  return (
    <LegalPage title="Conditions générales d’utilisation">
      <p className="rounded-xl bg-amber-50 p-3 text-sm">
        Version de travail à faire relire par un·e juriste avant l’ouverture publique. Les repères surlignés sont à compléter.
      </p>

      <h2>1. Objet et acceptation</h2>
      <p>
        Les présentes conditions générales d’utilisation (CGU) encadrent l’accès et l’utilisation de {LEGAL.site.name}, service en ligne de
        rencontres et de communauté destiné aux personnes majeures polyamoureuses ou en non-monogamie éthique, édité{isPro() ? '' : ' à titre non professionnel'} par{' '}
        <Fill value={e.name} label="nom de l’éditeur" /> (voir les <Link href="/mentions-legales" className="underline">mentions légales</Link>
        ). Elles forment un contrat entre l’éditeur et chaque membre. La <Link href="/charte" className="underline">charte</Link> en fait partie
        intégrante. Créer un compte vaut acceptation des CGU et de la charte.
      </p>

      <h2>2. Le service</h2>
      <p>{LEGAL.site.name} permet notamment de :</p>
      <ul>
        <li>créer un profil relu par l’équipe de modération avant d’être visible ;</li>
        <li>découvrir d’autres profils selon la distance, l’âge et les intentions, et matcher en cas d’intérêt réciproque ;</li>
        <li>échanger des messages privés après un match ;</li>
        <li>relier son profil à celui de ses partenaires, avec l’accord de chacun·e ;</li>
        <li>participer au fil de la communauté et aux groupes thématiques et régionaux.</li>
      </ul>
      <p>
        {LEGAL.free
          ? 'Le service est entièrement gratuit. Si une offre payante est proposée un jour, elle fera l’objet de conditions générales de vente distinctes, présentées avant tout paiement.'
          : 'Les offres payantes sont régies par les conditions générales de vente.'}
      </p>

      <h2>3. Conditions d’inscription</h2>
      <ul>
        <li>Être âgé·e de 18 ans ou plus. Toute fausse déclaration entraîne la fermeture du compte.</li>
        <li>Un seul compte par personne, personnel et incessible. Les comptes de couple ne sont pas acceptés : chaque partenaire crée son propre profil et les profils peuvent ensuite être reliés.</li>
        <li>Accepter la charte, les présentes CGU et donner un consentement explicite et distinct au traitement des données sensibles (voir la <Link href="/confidentialite" className="underline">politique de confidentialité</Link>).</li>
        <li>Répondre honnêtement au questionnaire d’intentions et envoyer un selfie de vérification.</li>
        <li>Une personne en couple doit déclarer sa situation et l’accord de ses partenaires.</li>
      </ul>
      <p>
        Chaque inscription est examinée par un·e modérateur·rice humain·e, qui peut la valider, demander un complément ou la refuser de façon
        motivée. Nul n’a de droit acquis à être accepté·e : l’objectif est de réunir des personnes qui cherchent des relations honnêtes et
        durables.
      </p>

      <h2>4. Compte et sécurité</h2>
      <p>
        Chaque membre garde ses identifiants confidentiels et nous prévient sans délai de toute utilisation non autorisée à{' '}
        <Mail to={LEGAL.contactEmail} />. Les informations du profil doivent être exactes et tenues à jour.
      </p>

      <h2>5. Règles de conduite</h2>
      <p>Chaque membre s’engage à respecter la charte : honnêteté, consentement, respect des refus, bienveillance et discrétion. Sont notamment interdits :</p>
      <ul>
        <li>la recherche de relations uniquement sexuelles, les annonces de « plans », l’échangisme et le libertinage ;</li>
        <li>les contenus sexuellement explicites ou suggestifs, en photo comme en message ;</li>
        <li>la prostitution, toute activité commerciale, publicitaire ou de racolage, et la promotion d’autres services ;</li>
        <li>le harcèlement, l’insistance après un refus, les menaces, le chantage et les propos haineux ou discriminatoires ;</li>
        <li>l’usurpation d’identité, les faux profils et les photos d’une autre personne ;</li>
        <li>la diffusion, hors du service, de captures, de messages, de photos ou d’informations permettant d’identifier un·e autre membre (« outing ») ;</li>
        <li>la collecte automatisée de données (robots, aspiration) et toute tentative de contourner la sécurité du service.</li>
      </ul>

      <h2>6. Contenus publiés par les membres</h2>
      <p>
        Chaque membre reste propriétaire des contenus qu’il ou elle publie et en est responsable. Il ou elle garantit en détenir les droits et
        que les personnes reconnaissables ont donné leur accord. Pour la seule durée de leur présence sur le service, chaque membre accorde à
        l’éditeur une licence gratuite, non exclusive et limitée au service, pour héberger, redimensionner et afficher ces contenus aux autres
        membres autorisé·es. Aucun contenu n’est utilisé à des fins publicitaires ni cédé à des tiers.
      </p>

      <h2>7. Période d’essai</h2>
      <p>
        Pendant les 14 premiers jours, le nombre de likes et de nouvelles conversations par jour est limité (20 likes et 5 nouvelles
        conversations par 24 h), afin de décourager les comptes jetables.
      </p>

      <h2>8. Modération</h2>
      <p>
        Les nouveaux profils, les nouvelles photos et les selfies de vérification sont relus par des humains avant d’être visibles. Des outils
        automatiques signalent à l’équipe les textes contenant certains mots-clés (sexuels, commerciaux, coordonnées externes) : ils ne
        prennent aucune décision seuls, sauf exception ci-après.
        {LEGAL.sightengine &&
          ' Une détection automatique de nudité (Sightengine) refuse les photos jugées explicites : la décision est notifiée et un·e modérateur·rice relit ensuite le profil.'}{' '}
        Un contenu signalé par 3 membres différent·es est masqué automatiquement en attendant la décision d’un·e modérateur·rice.
      </p>
      <p>Les sanctions possibles, détaillées dans la charte, sont :</p>
      <ul>
        <li>le retrait d’un contenu, assorti d’un avertissement ;</li>
        <li>la suspension temporaire du compte (7 jours en règle générale) ;</li>
        <li>le bannissement, c’est-à-dire la fermeture définitive du compte ;</li>
        <li>en cas d’infraction pénale menaçant la vie ou la sécurité d’une personne, le signalement aux autorités.</li>
      </ul>
      <p>
        Toute décision est motivée et notifiée au membre concerné au plus tard au moment où elle prend effet, avec les faits retenus, la
        règle enfreinte et les voies de recours (article 17 du DSA).
      </p>

      <h2>9. Signalements et recours</h2>
      <p>
        Tout membre peut signaler un profil, une photo, un message, une publication ou un commentaire depuis l’application. Toute personne,
        même non membre, peut signaler un contenu illicite à <Mail to={LEGAL.contactEmail} /> (voir les mentions légales). Les signalements
        graves sont traités en priorité, sous 24 h, les autres sous 72 h.
      </p>
      <p>
        Un membre sanctionné peut contester la décision une fois, gratuitement, depuis son espace, pendant au moins 6 mois. La contestation est examinée
        par une personne différente lorsque c’est possible, et la réponse est motivée. Le membre peut aussi saisir un organisme de règlement
        extrajudiciaire des litiges certifié (article 21 du DSA) ou les juridictions compétentes.
      </p>

      <h2>10. Responsabilité</h2>
      <p>
        L’éditeur met en relation des personnes et n’est pas partie aux relations nouées entre membres. Il ne vérifie pas l’identité civile des
        membres : la validation porte sur la cohérence du profil, des photos et du selfie. Nous recommandons la prudence lors d’une première
        rencontre : lieu public, prévenir une personne de confiance, ne jamais envoyer d’argent.
      </p>
      <p>
        L’éditeur s’efforce d’assurer l’accès au service en continu, sans pouvoir le garantir (maintenance, incident technique). Sa
        responsabilité ne peut être engagée qu’en cas de faute prouvée, dans les limites prévues par la loi. Rien dans les présentes CGU ne
        limite les droits que les consommateurs tiennent de la loi.
      </p>

      <h2>11. Durée, suppression et fermeture du compte</h2>
      <p>
        Les CGU s’appliquent pour une durée indéterminée. Chaque membre peut supprimer son compte à tout moment depuis les paramètres : la
        suppression est immédiate et définitive. L’éditeur peut fermer un compte en cas de manquement, selon la procédure de l’article 8, ou
        après 2 ans d’inactivité (après un e-mail d’avertissement).
      </p>

      <h2>12. Modification des CGU</h2>
      <p>
        Les CGU peuvent évoluer. Toute modification importante est annoncée par e-mail ou dans l’application au moins 15 jours avant son
        entrée en vigueur. Le membre qui la refuse peut supprimer son compte ; continuer à utiliser le service vaut acceptation.
      </p>

      <h2>13. Droit applicable et litiges</h2>
      <p>
        Les présentes CGU sont soumises au droit français. En cas de difficulté, écris-nous d’abord à <Mail to={LEGAL.contactEmail} /> : nous
        cherchons toujours une solution amiable. Les consommateurs résidant hors de France conservent la protection des règles impératives de
        leur pays de résidence.
      </p>
      <p>
        {!isPro() ? (
          <>
            Le service étant gratuit et édité à titre non professionnel, aucun médiateur de la consommation n’est désigné. À défaut d’accord,
            le litige est porté devant les tribunaux compétents selon les règles de droit commun.
          </>
        ) : (
          <>
            {LEGAL.free ? (
              <>Le service étant gratuit, aucun médiateur de la consommation n’est désigné. </>
            ) : (
              <>Médiateur de la consommation : <Fill value={LEGAL.mediator} label="nom et site du médiateur" />. </>
            )}
            À défaut d’accord, le litige est porté devant les tribunaux compétents : pour un consommateur, celui de son domicile ou du lieu
            du fait dommageable ; dans les autres cas, les tribunaux de <Fill value={LEGAL.court} label="ville du tribunal" />.
          </>
        )}
      </p>
    </LegalPage>
  );
}
