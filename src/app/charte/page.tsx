import { LegalPage } from '@/components/LegalPage';
import { CHARTER } from '@/lib/labels';

export const metadata = { title: 'Charte' };

export default function Charte() {
  return (
    <LegalPage title="La charte Polyamour">
      <p>
        Polyamour est l’espace des relations multiples <strong>honnêtes, consenties et durables</strong>, pas un site de plans d’un soir. Le
        public est uniquement francophone (France, Belgique, Suisse, Québec, Luxembourg) et majeur.
      </p>
      <h2>Ce que l’on accueille</h2>
      <ul>
        <li>Les personnes polyamoureuses ou en non-monogamie éthique, seules ou déjà en relation.</li>
        <li>Les personnes en couple qui ouvrent leur relation, avec l’accord de chaque partenaire.</li>
        <li>Les personnes curieuses qui veulent apprendre et échanger dans la communauté.</li>
      </ul>
      <h2>Ce que l’on refuse</h2>
      <ul>
        <li>Les profils qui cherchent uniquement du sexe, les annonces de « plans », l’échangisme et le libertinage.</li>
        <li>Le contenu sexuellement explicite, en photo comme en message.</li>
        <li>La tromperie : une personne en couple doit déclarer sa situation et l’accord de ses partenaires.</li>
        <li>La prostitution, le harcèlement, la haine, les faux profils et les mineurs.</li>
        <li>L’« outing » : révéler hors de Polyamour qu’une personne y est inscrite, ou diffuser ses messages, photos ou informations.</li>
      </ul>
      <h2>Nos cinq engagements</h2>
      <ol className="list-decimal space-y-1 pl-6">
        {CHARTER.map((c) => (
          <li key={c.title}>
            <strong>{c.title}</strong> : {c.text}
          </li>
        ))}
      </ol>
      <h2>Comment la charte est appliquée</h2>
      <p>
        Chaque nouveau profil et chaque nouvelle photo sont relus par un·e modérateur·rice avant d’être visibles. Les membres peuvent signaler
        un profil, un message, une publication ou un commentaire. Toutes les décisions sont prises par des humains, motivées, notifiées et contestables une fois depuis ton espace.
      </p>
      <ul>
        <li><strong>Manquement léger</strong> (photo non conforme, ton déplacé) : contenu retiré et avertissement.</li>
        <li><strong>Manquement moyen</strong> (proposition sexuelle non sollicitée, insistance après un refus) : suspension de 7 jours.</li>
        <li><strong>Manquement grave</strong> (contenu explicite envoyé sans accord, faux profil, tromperie avérée) : bannissement.</li>
        <li><strong>Manquement très grave</strong> (mineur, menace, chantage, diffusion de photos intimes) : bannissement immédiat et signalement aux autorités (Pharos).</li>
      </ul>
    </LegalPage>
  );
}
