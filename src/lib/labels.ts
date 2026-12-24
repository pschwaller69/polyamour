export const GENDERS: Record<string, string> = {
  femme: 'Femme',
  homme: 'Homme',
  non_binaire: 'Non binaire',
  genderfluid: 'Genderfluid',
  agenre: 'Agenre',
  autre: 'Autre',
};

export const ORIENTATIONS: Record<string, string> = {
  hetero: 'Hétéro',
  bi: 'Bi',
  pan: 'Pan',
  gay: 'Gay',
  lesbienne: 'Lesbienne',
  queer: 'Queer',
  ace: 'Asexuel·le / ace',
  en_questionnement: 'En questionnement',
  autre: 'Autre',
};

export const LOOKING_FOR: Record<string, string> = {
  relation_durable: 'Relation durable',
  relation_secondaire: 'Relation secondaire',
  trouple: 'Former ou rejoindre un trouple',
  amitie: 'Amitié',
  communaute: 'Échanges et communauté',
};

export const SITUATIONS: Record<string, string> = {
  solo: 'Seul·e',
  en_relation: 'En relation',
};

export const STYLES: Record<string, string> = {
  hierarchique: 'Polyamour hiérarchique',
  non_hierarchique: 'Polyamour non hiérarchique',
  anarchie_relationnelle: 'Anarchie relationnelle',
  solo_poly: 'Solo poly',
  kitchen_table: 'Kitchen table (tout le monde se connaît)',
  parallele: 'Relations parallèles',
  trouple: 'Trouple / triade',
  polycule: 'Polycule (plusieurs relations liées)',
  en_decouverte: 'Je découvre encore',
};

export const EXPERIENCES: Record<string, string> = {
  curieux: 'Curieux·se, je me renseigne',
  debut: 'Je débute',
  quelques_annees: 'Quelques années d’expérience',
  experimente: 'Expérimenté·e',
};

export const PARTNER_LABELS: Record<string, string> = {
  partenaire: 'Partenaire',
  partenaire_principal: 'Partenaire principal·e',
  nesting: 'Partenaire de vie (on habite ensemble)',
  amoureux: 'Amoureux·se',
  compagnon: 'Compagnon·ne',
  metamour: 'Métamour',
  ami_proche: 'Ami·e proche',
};

export const COUNTRIES: Record<string, string> = {
  FR: 'France',
  BE: 'Belgique',
  CH: 'Suisse',
  CA: 'Canada',
  LU: 'Luxembourg',
  MC: 'Monaco',
  AUTRE: 'Autre pays',
};

export const REPORT_REASONS: Record<string, string> = {
  sexe_uniquement: 'Cherche uniquement du sexe',
  contenu_explicite: 'Contenu sexuel explicite',
  insistance: 'Insistance après un refus',
  harcelement: 'Harcèlement',
  faux_profil: 'Faux profil',
  tromperie: 'Tromperie (partenaires pas au courant)',
  arnaque: 'Arnaque, argent, prostitution',
  haine: 'Propos haineux ou discriminants',
  menace: 'Menace, chantage, diffusion de photos intimes',
  mineur: 'Personne mineure',
  spam: 'Spam ou publicité',
  autre: 'Autre',
};

export const SEVERITY: Record<number, string> = { 1: 'Léger', 2: 'Moyen', 3: 'Grave', 4: 'Très grave' };

export const FLAGS: Record<string, string> = {
  mots_sexuels: 'Vocabulaire sexuel',
  libertinage: 'Libertinage / échangisme',
  commercial: 'Possible activité commerciale',
  contact_externe: 'Coordonnées ou réseaux externes',
  reponses_courtes: 'Réponses courtes',
  copier_coller: 'Réponses copiées-collées',
  nudite_auto: 'Photo refusée par la détection de nudité',
};

export const STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  pending: 'En attente de validation',
  needs_info: 'Complément demandé',
  active: 'Actif',
  suspended: 'Suspendu',
  banned: 'Banni',
  refused: 'Refusé',
};

export const NOTICE_LABELS: Record<string, string> = {
  validation: 'Profil validé',
  complement: 'Complément demandé',
  refus: 'Inscription refusée',
  avertissement: 'Avertissement',
  suspension: 'Suspension',
  bannissement: 'Bannissement',
  contenu_retire: 'Contenu retiré',
  photo_refusee: 'Photo refusée',
  verification: 'Vérification',
  recours: 'Réponse à ton recours',
  signalement: 'Suite à ton signalement',
};

export const APPEALABLE = ['refus', 'avertissement', 'suspension', 'bannissement', 'contenu_retire', 'photo_refusee'];

export const CHARTER = [
  { title: 'Honnêteté', text: 'Je suis honnête sur ma situation relationnelle et sur mes partenaires.' },
  { title: 'Consentement', text: 'Je demande un consentement explicite avant tout échange intime.' },
  { title: 'Respect', text: 'Je respecte les limites et les refus, sans insister.' },
  { title: 'Bienveillance', text: 'Je suis bienveillant·e envers toutes les configurations : trouple, relation hiérarchique ou non, anarchie relationnelle…' },
  { title: 'Discrétion', text: 'Rien de ce qui se dit sur Polyamour ne sort de Polyamour.' },
];

export function label(map: Record<string, string>, key: string | null | undefined): string {
  if (!key) return '';
  return map[key] ?? key;
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'à l’instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 7 * 86400) return `il y a ${Math.floor(s / 86400)} j`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
}
