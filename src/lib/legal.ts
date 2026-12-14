/**
 * Informations légales affichées dans les mentions légales, les CGU et la politique de confidentialité.
 *
 * Tout ce qui vaut `null` n'est connu que de l'éditeur : la page affiche alors un encadré
 * « À compléter » bien visible. Renseigner ces champs ici suffit à mettre à jour toutes les pages.
 * Ne pas ouvrir le site au public tant qu'il reste un champ à `null`.
 */
export const LEGAL = {
  /** Date de dernière mise à jour affichée en haut des pages légales. */
  updated: '14 décembre 2026',

  site: { name: 'Polyamour', url: 'https://polyamou.re' },

  editor: {
    /** 'societe' (SAS, SARL, association…) ou 'personne' (entrepreneur individuel / micro-entreprise). */
    kind: null as 'societe' | 'personne' | null,
    /** Raison sociale, ou prénom et nom de l'entrepreneur individuel (suivi de « EI »). */
    name: null as string | null,
    /** Forme juridique et capital, ex. « SAS au capital de 1 000 € ». Inutile pour une personne. */
    legalForm: null as string | null,
    /** Adresse postale du siège ou de l'établissement. */
    address: null as string | null,
    /** SIREN avec la ville du RCS, ou « RNE » pour une micro-entreprise, ex. « 123 456 789 RCS Lyon ». */
    registration: null as string | null,
    /** Numéro de TVA intracommunautaire, s'il existe. */
    vat: null as string | null,
    /** Numéro de téléphone (obligatoire pour l'éditeur professionnel, art. 6 III LCEN). */
    phone: null as string | null,
    /** Directeur ou directrice de la publication (en général le ou la représentant·e légal·e). */
    publicationDirector: null as string | null,
  },

  /** Adresse unique de contact (point de contact DSA, signalements, demandes générales). */
  contactEmail: 'contact@polyamou.re',
  /** Adresse dédiée aux données personnelles (peut être la même). */
  privacyEmail: 'donnees@polyamou.re',
  /** Délégué·e à la protection des données, si l'éditeur en désigne un·e (facultatif sauf grande échelle : voir l'AIPD). */
  dpo: null as string | null,

  /** Ville du tribunal compétent pour les litiges avec un professionnel ou non-consommateur. */
  court: null as string | null,
  /** Médiateur de la consommation : obligatoire seulement si le service devient payant. */
  mediator: null as string | null,

  /** Le service est-il entièrement gratuit ? Si une offre payante arrive, il faudra des CGV. */
  free: true,
  /** Détection automatique de nudité activée (clés SIGHTENGINE_* configurées). */
  sightengine: false,

  host: {
    name: 'o2switch',
    address: '222-224 boulevard Gustave Flaubert, 63000 Clermont-Ferrand, France',
    phone: '04 44 44 60 40',
    url: 'https://www.o2switch.fr',
    /** Durée de conservation des sauvegardes automatiques (à confirmer auprès d'o2switch). */
    backupRetention: null as string | null,
  },
};

export function missingLegalFields(): string[] {
  const e = LEGAL.editor;
  const out: string[] = [];
  if (!e.kind) out.push('type d’éditeur');
  if (!e.name) out.push('nom de l’éditeur');
  if (e.kind === 'societe' && !e.legalForm) out.push('forme juridique et capital');
  if (!e.address) out.push('adresse');
  if (!e.registration) out.push('SIREN / RCS');
  if (!e.phone) out.push('téléphone');
  if (!e.publicationDirector) out.push('directeur ou directrice de la publication');
  if (!LEGAL.court) out.push('tribunal compétent');
  if (!LEGAL.free && !LEGAL.mediator) out.push('médiateur de la consommation');
  return out;
}
