/**
 * Le message qui accompagne un lien de contribution : écrit pour CE groupe et
 * CET événement. Le responsable peut le retoucher avant de l'envoyer ;
 * WhatsApp, le SMS, le mail, la feuille de partage de l'iPhone et « Copier le
 * message » partent du même texte. Module PUR : aucun accès base, aucun réseau.
 *
 * 28/10 (demande de Mathias avant la vraie responsable d'Audencia : « le lien
 * copié par message peut être beaucoup plus simple ») : DEUX lignes avant le
 * lien, plus de salut au nom du groupe (« Bonjour Bateau 8, » sonnait faux) :
 *   1. l'événement, puis le groupe après « · » (« Les Mousses · Bateau 1 ») ;
 *      un lien sans nom ne dit que l'événement ;
 *   2. le geste et la date limite (« Dépose tes photos ici, jusqu'au 16
 *      novembre. ») ; sans clôture, « Dépose tes photos ici. » ;
 * puis une ligne vide et le lien SEUL (il se touche et se copie sans le texte).
 * Le nombre de photos et « sans compte » ne s'écrivent plus : la page de dépôt
 * les dit avant le choix des photos. Le lien est l'adresse COURTE `/l/<clé>`
 * (`liens.ts`, `lienCourt`). L'espace avant « · » est INSÉCABLE (U+00A0) : le
 * point ne passe jamais seul en début de ligne. L'ancien message (trois
 * paragraphes, planche 4 du 21/10) est dans `archive/partage-message-court-2026-10/`.
 *
 * 06/12 (demande de Mathias : « le thème va dépendre de qui il s'agit ») : le
 * MESSAGE D'INVITATION de l'édition (`invitation_texte`, le même texte que la
 * page de dépôt) REMPLACE la seconde ligne quand il est écrit. Le titre, la
 * ligne vide et le lien seul restent. Vide : le message ci-dessus, au mot près.
 * Pour le partage seulement, il tient sur UNE ligne (les retours à la ligne
 * deviennent des espaces : le lien reste seul après une seule ligne vide) et
 * se coupe à `INVITATION_PARTAGE_MAX` (`invitationPourPartage`) ; la page de
 * dépôt garde le texte entier.
 *
 * Un lien nommé tutoie dans le registre « tu » (école) ; un lien sans nom
 * vouvoie. Le lien général (« Tous les participants ») ne se partage plus
 * depuis le 21/10 (planche 5) : la règle reste pour un texte qui le nommerait.
 */

export type Partage = {
  /** Le nom du lien (« Équipe Lyon »), `null` pour un lien sans nom. */
  groupe: string | null;
  /** L'organisation : plus écrite dans le message depuis le 28/10 (l'aperçu du lien et la page de dépôt la portent). */
  organisation: string;
  evenement: string;
  url: string;
  /** Le plafond du lien, tel que `libellePlafondLien` l'écrit : plus écrit dans le message depuis le 28/10 (la page de dépôt le dit). */
  plafond: string | null;
  /** Le jour de clôture déjà écrit (« 28 octobre »), vide s'il n'y en a pas. */
  cloture: string;
  tu: boolean;
  /** Le message d'invitation de l'édition (`invitation_texte`) : écrit, il remplace la seconde ligne. Vide ou absent : la phrase d'office. */
  invitation?: string | null;
};

/**
 * La longueur du message d'invitation DANS un partage : 280 caractères, ce qu'un aperçu de
 * WhatsApp ou de SMS montre d'un coup d'œil sans « Lire la suite ». Au-delà, il est coupé au
 * dernier mot entier et finit par « … ». La page de dépôt garde le texte entier (1000).
 */
export const INVITATION_PARTAGE_MAX = 280;

/** Le message d'invitation tel qu'il part avec un lien : une ligne, 280 caractères au plus, coupé au mot. Vide : "". */
export function invitationPourPartage(texte: string | null | undefined): string {
  const ligne = (texte ?? "").replace(/\s+/g, " ").trim();
  if (ligne.length <= INVITATION_PARTAGE_MAX) return ligne;
  const tete = ligne.slice(0, INVITATION_PARTAGE_MAX - 1);
  const espace = tete.lastIndexOf(" ");
  /* Aucune espace dans la seconde moitié (une adresse collée, un très long mot) : on coupe dans le mot plutôt que de perdre la moitié du texte. */
  const coupe = espace > INVITATION_PARTAGE_MAX / 2 ? tete.slice(0, espace) : tete;
  return `${coupe.replace(/[\s,;:.!?·-]+$/, "")}…`;
}

/**
 * Le nom du lien général des participants : l'adresse de BASE `/depot/<token_depot>`,
 * dont dépendent tous les liens de groupe (`…?p=<clé>`, et leur adresse courte `/l/<clé>`).
 * Depuis le 21/10 (planche 5), il n'est plus jamais montré ni envoyé ; il continue de
 * recevoir des photos (un lien déjà partagé ne perd jamais une photo). Le nom reste
 * RÉSERVÉ (`NOMS_RESERVES`).
 */
export const GROUPE_GENERAL = "Tous les participants";

/**
 * Le nom sous lequel l'espace montre les photos arrivées par l'adresse de base (planche 5,
 * 21/10) : en lecture seule, sans « Partager » ni QR, et seulement s'il y en a. Réservé lui
 * aussi : un groupe de ce nom se confondrait avec elles.
 */
export const GROUPE_SANS_GROUPE = "Sans groupe";

/** Les trois noms que l'état vide de « Les liens » propose pour commencer (planche 5B) ; aussi l'exemple de « Créer un lien ». */
export const NOMS_POUR_COMMENCER = ["Bateau 1", "Équipe Lyon", "Le photographe"] as const;

/** L'espace insécable avant « · ». */
const INSECABLE = " ";

export function messagePartage(p: Partage): { texte: string; objet: string } {
  const nom = p.groupe?.trim() ?? "";
  const evenement = p.evenement.trim();
  /* Le premier lien porte le nom de l'événement (10/12) : son titre ne le répète pas (« Noël · Noël »). */
  const memeNom = nom.toLocaleLowerCase("fr") === evenement.toLocaleLowerCase("fr");
  const general = !nom || nom === GROUPE_GENERAL || nom === GROUPE_SANS_GROUPE;
  const tu = p.tu && !general;
  /* 1. L'événement, puis le groupe. */
  const titre = general || memeNom ? evenement : `${evenement}${INSECABLE}· ${nom}`;
  /* 2. Le geste et la date limite. */
  const quand = p.cloture ? `, jusqu'au ${p.cloture}` : "";
  const geste = `${tu ? "Dépose tes photos ici" : "Déposez vos photos ici"}${quand}.`;
  /* 2 bis. Le message d'invitation de l'édition, s'il est écrit, prend sa place (06/12). */
  const invitation = invitationPourPartage(p.invitation);
  /* Le lien seul, après une ligne vide. */
  const texte = [titre, invitation || geste, "", p.url].join("\n");
  return { texte, objet: `${tu ? "Tes" : "Vos"} photos : ${evenement}` };
}
