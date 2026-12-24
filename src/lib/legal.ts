/**
 * Informations légales affichées dans les mentions légales, les CGU et la politique de confidentialité.
 *
 * Tout ce qui vaut `null` n'est connu que de l'éditeur : la page affiche alors un encadré
 * « À compléter » bien visible. Renseigner ces champs ici suffit à mettre à jour toutes les pages.
 * Ne pas ouvrir le site au public tant que missingLegalFields() n'est pas vide.
 */
export const LEGAL = {
  /** Date de dernière mise à jour affichée en haut des pages légales. */
  updated: '24 décembre 2026',

  site: { name: 'Polyamour', url: 'https://polyamou.re' },

  editor: {
    /**
     * 'particulier' : site édité à titre non professionnel (aucun revenu : ni publicité, ni abonnement, ni affiliation).
     * 'professionnel' : société ou entrepreneur individuel ; SIREN, adresse et téléphone deviennent obligatoires.
     */
    kind: 'particulier' as 'particulier' | 'professionnel',
    /** Prénom et nom de la personne qui édite le site (ou raison sociale pour un professionnel). */
    name: 'Patrick SCHWALLER' as string | null,
    /** Professionnel uniquement : forme juridique et capital, ex. « SAS au capital de 1 000 € ». */
    legalForm: null as string | null,
    /** Professionnel uniquement : adresse postale du siège ou de l'établissement. */
    address: null as string | null,
    /** Professionnel uniquement : SIREN avec la ville du RCS, ou « RNE ». */
    registration: null as string | null,
    /** Professionnel uniquement : numéro de TVA intracommunautaire, s'il existe. */
    vat: null as string | null,
    /** Professionnel uniquement : téléphone (art. 6 III LCEN). */
    phone: null as string | null,
    /** Directeur ou directrice de la publication. */
    publicationDirector: 'Patrick SCHWALLER' as string | null,
  },

  /** Adresse unique de contact (point de contact DSA, signalements, données personnelles). */
  contactEmail: 'contact@polyamou.re',
  /** Adresse dédiée aux données personnelles : la même tant qu'il n'en existe pas d'autre. */
  privacyEmail: 'contact@polyamou.re',
  /** Délégué·e à la protection des données, si l'éditeur en désigne un·e (voir l'AIPD). */
  dpo: null as string | null,

  /** Professionnel uniquement : ville du tribunal compétent pour les litiges avec un non-consommateur. */
  court: null as string | null,
  /** Médiateur de la consommation : obligatoire seulement pour un professionnel dont le service est payant. */
  mediator: null as string | null,

  /** Le service est-il entièrement gratuit ? Si une offre payante arrive, il faudra des CGV et un statut professionnel. */
  free: true,
  /** Détection automatique de nudité activée (clés SIGHTENGINE_* configurées). */
  sightengine: false,

  host: {
    name: 'O2SWITCH SAS',
    address: 'Chemin des Pardiaux, 63000 Clermont-Ferrand, France',
    registration: 'SIREN 510 909 807',
    phone: '04 44 44 60 40',
    url: 'https://www.o2switch.fr',
    /** Durée de conservation des sauvegardes automatiques (à confirmer auprès d'o2switch). */
    backupRetention: null as string | null,
  },
};

export const isPro = () => LEGAL.editor.kind === 'professionnel';

export function missingLegalFields(): string[] {
  const e = LEGAL.editor;
  const out: string[] = [];
  if (!e.name) out.push('nom de l’éditeur');
  if (!e.publicationDirector) out.push('directeur ou directrice de la publication');
  if (isPro()) {
    if (!e.legalForm) out.push('forme juridique');
    if (!e.address) out.push('adresse');
    if (!e.registration) out.push('SIREN / RCS');
    if (!e.phone) out.push('téléphone');
    if (!LEGAL.court) out.push('tribunal compétent');
    if (!LEGAL.free && !LEGAL.mediator) out.push('médiateur de la consommation');
  }
  if (!LEGAL.host.backupRetention) out.push('durée des sauvegardes o2switch');
  return out;
}
