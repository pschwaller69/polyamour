import { Fill, LegalPage, Mail } from '@/components/LegalPage';
import { isPro, LEGAL } from '@/lib/legal';

export const metadata = { title: 'Mentions légales' };

export default function Mentions() {
  const e = LEGAL.editor;
  return (
    <LegalPage title="Mentions légales">
      <p>
        Conformément à l’article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique (LCEN), voici les
        informations relatives à l’éditeur et à l’hébergeur du service {LEGAL.site.name}, accessible à l’adresse {LEGAL.site.url} et sous forme
        d’application installable.
      </p>

      <h2>Éditeur du service</h2>
      {isPro() ? (
        <ul>
          <li>
            <Fill value={e.name} label="raison sociale, ou prénom et nom suivis de « EI »" /> ·{' '}
            <Fill value={e.legalForm} label="forme juridique et capital social" />
          </li>
          <li>
            Adresse : <Fill value={e.address} label="adresse postale" />
          </li>
          <li>
            Immatriculation : <Fill value={e.registration} label="SIREN et RCS, ou RNE" />
            {e.vat && <> · TVA intracommunautaire : {e.vat}</>}
          </li>
          <li>
            Téléphone : <Fill value={e.phone} label="numéro de téléphone" />
          </li>
          <li>
            E-mail : <Mail to={LEGAL.contactEmail} />
          </li>
          <li>
            Directeur ou directrice de la publication : <Fill value={e.publicationDirector} label="nom" />
          </li>
        </ul>
      ) : (
        <>
          <p>
            {LEGAL.site.name} est édité à titre non professionnel, sans but lucratif, par <Fill value={e.name} label="prénom et nom" />,
            également directeur de la publication et responsable du traitement des données personnelles. Contact :{' '}
            <Mail to={LEGAL.contactEmail} />.
          </p>
          <p>
            Conformément à l’article 6 de la LCEN, l’éditeur non professionnel a communiqué ses coordonnées complètes à l’hébergeur
            ci-dessous, qui les tient à la disposition de l’autorité judiciaire.
          </p>
        </>
      )}

      <h2>Hébergement</h2>
      <p>
        L’application, la base de données, les photos et les e-mails sont hébergés par {LEGAL.host.name}, {LEGAL.host.address} ·{' '}
        {LEGAL.host.registration} · téléphone {LEGAL.host.phone} · {LEGAL.host.url.replace('https://', '')}. Les serveurs sont situés en
        France.
      </p>

      <h2>Point de contact unique</h2>
      <p>
        Conformément aux articles 11 et 12 du règlement européen sur les services numériques (DSA), les autorités comme les membres peuvent
        nous écrire en français à <Mail to={LEGAL.contactEmail} />.
      </p>

      <h2>Signalement de contenus illicites</h2>
      <p>
        Tout contenu peut être signalé depuis l’application (bouton « Signaler » sur un profil, une photo, un message, une publication ou un
        commentaire). Toute personne, même non membre, peut aussi signaler un contenu qu’elle estime illicite en écrivant à{' '}
        <Mail to={LEGAL.contactEmail} />, en indiquant : l’adresse ou la description précise du contenu, les raisons pour lesquelles il est
        illicite, ses nom et adresse e-mail, et une déclaration de bonne foi. Nous accusons réception et informons l’auteur·rice du signalement
        de la décision prise.
      </p>
      <p>
        Les contenus pédocriminels, terroristes, haineux ou la diffusion d’images intimes sans consentement peuvent également être signalés sur
        la plateforme officielle Pharos : internet-signalement.gouv.fr. En cas de danger immédiat, appelez le 17 (ou le 112).
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        La marque, le logo, les textes et l’interface de {LEGAL.site.name} sont protégés. Les contenus publiés par les membres (photos,
        textes) restent leur propriété : voir les conditions générales d’utilisation.
      </p>

      <h2>Données personnelles</h2>
      <p>
        Le traitement des données personnelles est décrit dans la <a href="/confidentialite" className="underline">politique de
        confidentialité</a>. Le site n’utilise aucun cookie publicitaire ni de mesure d’audience.
      </p>
    </LegalPage>
  );
}
