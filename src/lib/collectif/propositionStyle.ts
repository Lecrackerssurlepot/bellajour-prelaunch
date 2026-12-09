/**
 * La « proposition de style » d'un magazine (lot 2, tranche 3, 01/12/2026) :
 * l'atelier la PRÉPARE (un brouillon), puis la PUBLIE au client ; tant qu'elle
 * n'est pas publiée, le client lit « L'atelier prépare votre proposition ».
 * Module PUR : aucun accès base, aucun réseau, aucune variable d'environnement.
 * Importable par le navigateur.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * LA SOURCE : la maquette validée par Mathias le 24/11
 * (design-explorations/edition-collective-2026-11-24/parcours-edition.html :
 * `#v-proposition`, `NU`, `TY`, `PARTS`, `DENS`, `LBL`, la carte « Proposition
 * de style » de la fiche, `GESTES`, `PROCH`, `puceMag`, la bande `ET`). Les
 * libellés de `TEXTES_PROPOSITION` en sont RECOPIÉS ; ceux qui n'y sont pas sont
 * marqués « hors maquette ».
 *
 * Écarts VOULUS avec la maquette :
 * - ses ambiances calculent des couleurs dans le navigateur et servent trois
 *   polices (Marcellus, Inter Tight, Alegreya). Ici une ambiance = une PALETTE
 *   d'un style existant (`collectif_styles.palettes`, par style + clé) et les
 *   TYPOGRAPHIES d'un style existant (noms + échantillon en IMAGE, styles.ts).
 *   Aucune couleur libre, aucune police servie ;
 * - « Elle arrive le 12 juin », « Jour 1 », « 26 juin » : des dates d'exemple.
 *   Aucune date n'est écrite ici. Le repère d'un temps (« Jour 1 ») est un
 *   TEXTE que l'atelier tape, facultatif ;
 * - les couleurs d'un temps ne sont pas stockées : elles se dérivent de la
 *   palette de l'ambiance (`couleursDuTemps`).
 * ══════════════════════════════════════════════════════════════════════════
 *
 * En base : `collectif_propositions_style` (migration 20261202), UNE ligne par
 * magazine. `contenu` (jsonb, écrit par l'atelier) ne se croit jamais : tout
 * passe par `lireProposition` (tolérant, pour relire la base) ou
 * `lireSaisieProposition` (strict, pour la saisie de l'atelier). `choix` (jsonb)
 * est réservé au client (tranche 4) : `lireChoix`, `appliquerChoix`,
 * `choixEffectif` ; la route `POST /api/collectif/proposition-style` l'écrit.
 *
 * L'ÉTAT est DÉRIVÉ des dates (`etatProposition`), jamais stocké, et ne touche
 * pas l'état de l'édition (etats.ts) : à préparer (aucune ligne), brouillon,
 * publiée, validée.
 */

import { peut } from "./droits";
import { lireInstant, type EtatEdition } from "./etats";
import type { Role } from "./types";

/* ─────────────────────────── les bornes (gardes techniques) ─────────────────────────── */

/**
 * Les plafonds de longueur et de nombre. Deux viennent de la maquette :
 * le titre (`maxlength="22"`, `MAX.titre`) et le nom d'un temps (`MAX.n0` à
 * `n3` : 24). Les autres sont des GARDES TECHNIQUES (une saisie qui déborde,
 * un tableau gonflé), pas des promesses faites au client.
 */
export const BORNES_PROPOSITION = {
  /** La maquette en montre trois (« Autre style 1/3 »). */
  ambiances: 3,
  nomAmbiance: 24,
  titre: 22,
  /** La maquette propose trois couvertures (`peindreAutres` : trois photos). */
  couvertures: 3,
  temps: 8,
  nomTemps: 24,
  repere: 24,
  phrase: 120,
  photosParTemps: 6,
  pagesMin: 1,
  pagesMax: 400,
  /** La note du client sur un temps, et ce qui le gêne après « Autre style » (`maxlength="200"` de la maquette, `saisirNote`). */
  note: 200,
} as const;

/** La densité d'un temps : les trois mots de la maquette (`DENS`), dans son ordre. */
export const DENSITES = [
  { cle: "aeree", libelle: "Aérée" },
  { cle: "equilibree", libelle: "Équilibrée" },
  { cle: "dense", libelle: "Dense" },
] as const;
export type Densite = (typeof DENSITES)[number]["cle"];

/* ─────────────────────────── les textes (maquette, vouvoiement) ─────────────────────────── */

const NOMBRES = ["", "Un", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept", "Huit"] as const;

/**
 * Les mots de la maquette autour de la proposition. Elle ne parle qu'en VOUS
 * (comme `TEXTES_GOUTS`). Ceux qui ne sont pas dans la maquette sont signalés.
 */
export const TEXTES_PROPOSITION = {
  /* ── Côté client : le tableau de bord (maquette `accueil`, étapes 1 et 2) ── */
  attenteTitre: "L'atelier prépare votre proposition",
  /** La maquette dit « Elle arrive le 12 juin. Rien à faire d'ici là. » : la date est retirée (aucune n'est promise). */
  attenteTexte: "Rien à faire d'ici là.",
  pretTitre: "Votre proposition est prête",
  pretTexte: "La couverture, l'ambiance, le déroulé. À valider.",
  laVoir: "La voir",
  /** La mini-carte une fois validée (« Validée, dans Documents » : le document est la tranche 4-5). */
  valideeTitre: "Votre proposition",
  valideeTexte: "Validée, dans Documents",
  /** La ligne de Documents (`ligneD`) et du dossier. */
  documentNom: "Proposition de style",
  documentAValider: "À valider",
  documentValidee: "Validée",
  /* ── Côté client : l'écran de la proposition (`#v-proposition`) ── */
  etiquette: "La proposition de l'atelier",
  titreAria: "Le titre",
  leDeroule: "Le déroulé",
  /** Le titre du déroulé : « Quatre temps » (la maquette en a quatre). */
  nTemps: (n: number) => (n >= 1 && n < NOMBRES.length ? `${NOMBRES[n]} temps` : `${n} temps`),
  /** « Aérée · 6 pages » ; sans pages, la densité seule. */
  ligneTemps: (densite: Densite, pages: number | null) => (pages === null ? libelleDensite(densite) : `${libelleDensite(densite)} · ${pages} pages`),
  choisirCouverture: "Choisir cette couverture",
  /* ── Côté client : la barre (tranche 4 : la règle est `appliquerChoix`, la route `POST /api/collectif/proposition-style`) ── */
  note: "Note",
  autreStyle: "Autre style",
  /* Hors maquette (09/12) : lettres et couleurs se composent à part, comme la grille de la maquette Agicap. */
  lesLettres: "Les lettres",
  lesCouleurs: "Les couleurs",
  choisirLettres: (nom: string) => `Lettres ${nom}`,
  choisirCouleurs: (nom: string) => `Couleurs ${nom}`,
  /** Le déroulé dessiné en doubles pages : « Doubles 3 et 4 », « Double 5 ». */
  doubles: (de: number, a: number) => (de === a ? `Double ${de}` : `Doubles ${de} à ${a}`),
  voirDouble: (n: number) => `Voir la double ${n}`,
  /** « 1/3 » à côté d'« Autre style ». */
  rangAmbiance: (i: number, n: number) => `${i + 1}/${n}`,
  valider: "Valider",
  repriseTitre: "L'atelier reprend la main",
  /** La phrase de la maquette (trois ambiances) ; `repriseQuestionPour` l'accorde au nombre proposé. */
  repriseQuestion: "Vous avez vu les trois ambiances. Qu'est-ce qui vous gêne ?",
  /* La feuille de note (`saisirNote` de la maquette). */
  noteTitre: "Une note",
  /** « Sur « Brisbane » » : le temps que le client regarde. */
  noteSur: (temps: string) => `Sur « ${temps} »`,
  notePlaceholder: "Ce que vous voulez changer",
  noteAria: "Votre note",
  envoyer: "Envoyer",
  /** Hors maquette (son `avis` dit « L'atelier les reçoit » après un envoi) : l'accusé d'une note ou d'une reprise. */
  noteEnvoyee: "Envoyé à l'atelier",
  noteRecue: "L'atelier la reçoit",
  /** La ligne de Documents une fois validée (`D.push(['Proposition de style','Validée · '+NU[E.amb].n])`). */
  documentValideeAvec: (ambiance: string) => (ambiance ? `Validée · ${ambiance}` : "Validée"),
  /* Hors maquette : les refus que l'écran peut avoir à dire (2 à 6 mots). */
  refusConflit: "La proposition a changé. Rechargez.",
  refusNonPubliee: "L'atelier la reprend. Rechargez.",
  refusDejaValidee: "Déjà validée.",
  refusAtelier: "Aperçu atelier. Le client valide.",
  /** À la place de « Valider », quand l'atelier connecté regarde l'espace du client. */
  apercuAtelier: "Aperçu atelier",
  /* ── Côté atelier : la carte « Proposition de style » de la fiche ── */
  carteTitre: "Proposition de style",
  ambiancePremiere: "L'ambiance montrée en premier",
  /** « Le déroulé · 38 pages » ; sans pages connues, « Le déroulé ». */
  derouleAtelier: (pages: number | null) => (pages === null ? "Le déroulé" : `Le déroulé · ${pages} pages`),
  /** « 6 pages · aérée » (la maquette met la densité en minuscule ici). */
  ligneTempsAtelier: (densite: Densite, pages: number | null) => (pages === null ? libelleDensite(densite).toLowerCase() : `${pages} pages · ${libelleDensite(densite).toLowerCase()}`),
  /** « Le client a demandé un autre style 2 fois. » */
  autresStyles: (n: number) => `Le client a demandé un autre style ${n} fois.`,
  piedAPublierApres: "À publier après la collecte.",
  rienNePartSeul: "Rien ne part seul.",
  publierAuClient: "Publier au client",
  piedAttend: "Attend la réponse du client.",
  piedValidee: "Validée par le client.",
  /** Hors maquette : qui a validé, et quand (la date déjà mise en mots, `formaterInstantParis`). */
  valideeParLe: (par: string, quand: string) => `Validée par ${par} le ${quand}.`,
  /** Hors maquette : ce que le client a retenu (la carte de la fiche). */
  retenuTitre: "Retenu par le client",
  retenuAmbiance: "Ambiance",
  /** 09/12 : les lettres se choisissent à part des couleurs (« Lettres » de la fiche, quand elles ne sont pas celles de l'ambiance). */
  retenuTypo: "Lettres",
  retenuCouverture: "Couverture",
  retenuTitreLigne: "Titre",
  miseEnPage: "Mise en page",
  /* Le geste (menu Gestes de la fiche, `GESTES`) : libellé et ce qu'il fait. */
  gestePublier: "Publier la proposition de style",
  gestePublierEffet: "Le client la voit dans Style.",
  /* Les pastilles d'un magazine (`puceMag`). */
  puceAPublier: "Proposition à publier",
  pucePubliee: "Proposition publiée",
  puceValidee: "Proposition validée",
  /** Hors maquette (elle ne distingue pas « rien commencé » de « brouillon »). */
  puceAPreparer: "Proposition à préparer",
  /* La bande des étapes (`ET`). */
  etapeNom: "Proposition de style",
  etapeApresCollecte: "après la collecte",
  etapeAPublier: "à publier",
  etapePubliee: "publiée, attend le client",
  etapeValidee: "validée",
  /* La prochaine étape (`PROCH`). */
  prochaineAtelier: "Préparer et publier la proposition de style",
  prochaineClient: "Valider la proposition de style",
  /* Hors maquette : l'enregistrement du brouillon et le retour en brouillon. */
  enregistrer: "Enregistrer le brouillon",
  remettreEnBrouillon: "Remettre en brouillon",
} as const;

export function libelleDensite(d: Densite): string {
  return DENSITES.find((x) => x.cle === d)?.libelle ?? "";
}

/* ─────────────────────────── la forme ─────────────────────────── */

/** Une palette d'un style existant : `collectif_styles.id` + la `cle` d'une de ses palettes. */
export type RefPalette = { style_id: string; cle: string };
/** Les typographies d'un style existant (ses deux noms et son échantillon en image). */
export type RefTypo = { style_id: string };

export type Ambiance = {
  /** Stable d'un enregistrement à l'autre : le choix du client (tranche 4) le nomme. */
  cle: string;
  nom: string;
  /** `null` dans un brouillon ; exigée pour publier. */
  palette: RefPalette | null;
  typo: RefTypo | null;
};

export type Temps = {
  /** Stable : une note du client (tranche 4) nomme le temps par elle. */
  cle: string;
  nom: string;
  /** Facultatif, tapé par l'atelier (« Jour 1 », « Jours 2 à 4 ») ; jamais calculé. */
  repere: string;
  /** Indicatif ; `null` = pas encore dit (exigé pour publier). */
  pages: number | null;
  densite: Densite;
  phrase: string;
  /** Des photos de l'édition (ids de `collectif_photos`), vérifiées par le serveur. */
  photos: string[];
};

export type ContenuProposition = {
  ambiances: Ambiance[];
  /** La clé de l'ambiance montrée en premier ; toujours une des ambiances (ou `null` sans ambiance). */
  premiere: string | null;
  titre: string;
  /** Jusqu'à trois photos de l'édition, candidates à la couverture (toujours une vraie photo). */
  couvertures: string[];
  deroule: Temps[];
};

export const CONTENU_VIDE: ContenuProposition = Object.freeze({ ambiances: [], premiere: null, titre: "", couvertures: [], deroule: [] }) as ContenuProposition;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CLE_MAX = 24;

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const champ = (o: Record<string, unknown>, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);
const estUuidLu = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const estDensite = (v: unknown): v is Densite => typeof v === "string" && DENSITES.some((d) => d.cle === v);

/** Un texte sur une ligne : blancs resserrés, coupé à `max` (et l'écart noté). */
function texte(v: unknown, max: number, ecarts: string[] | null, quoi: string): string {
  if (typeof v !== "string") return "";
  const t = v.replace(/\s+/g, " ").trim();
  if (t.length > max) {
    ecarts?.push(`${quoi} : ${max} caractères au plus.`);
    return t.slice(0, max).trim();
  }
  return t;
}

/** Une clé libre : celle reçue si elle est sûre et pas déjà prise, sinon `prefixe` + le premier rang libre. */
function cleLibre(v: unknown, prises: Set<string>, prefixe: string): string {
  if (typeof v === "string" && v.length <= CLE_MAX && CLE.test(v) && !prises.has(v)) {
    prises.add(v);
    return v;
  }
  for (let i = 1; ; i++) {
    const c = `${prefixe}${i}`;
    if (!prises.has(c)) {
      prises.add(c);
      return c;
    }
  }
}

/** Des ids de photo : uuid, en minuscules, sans doublon, `max` au plus. */
function photos(v: unknown, max: number, ecarts: string[] | null, quoi: string): string[] {
  if (!Array.isArray(v)) return [];
  const vus = new Set<string>();
  for (const p of v) {
    if (!estUuidLu(p)) {
      ecarts?.push(`${quoi} : une photo n'est pas reconnue.`);
      continue;
    }
    vus.add(p.toLowerCase());
  }
  const liste = [...vus];
  if (liste.length > max) ecarts?.push(`${quoi} : ${max} photos au plus.`);
  return liste.slice(0, max);
}

function lireRefPalette(v: unknown): RefPalette | null {
  if (!estObjet(v)) return null;
  const s = champ(v, "style_id");
  const c = champ(v, "cle");
  return estUuidLu(s) && typeof c === "string" && c.length <= CLE_MAX && CLE.test(c) ? { style_id: s.toLowerCase(), cle: c } : null;
}

function lireRefTypo(v: unknown): RefTypo | null {
  if (!estObjet(v)) return null;
  const s = champ(v, "style_id");
  return estUuidLu(s) ? { style_id: s.toLowerCase() } : null;
}

function lirePages(v: unknown, ecarts: string[] | null, quoi: string): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v.trim()) ? Number(v.trim()) : NaN;
  if (!Number.isInteger(n) || n < BORNES_PROPOSITION.pagesMin || n > BORNES_PROPOSITION.pagesMax) {
    ecarts?.push(`${quoi} : un nombre de pages entre ${BORNES_PROPOSITION.pagesMin} et ${BORNES_PROPOSITION.pagesMax}.`);
    return null;
  }
  return n;
}

/** La lecture commune ; `ecarts` (s'il est donné) reçoit ce qui a été écarté ou coupé. */
function lire(brut: unknown, ecarts: string[] | null): ContenuProposition {
  if (!estObjet(brut)) {
    if (brut !== null && brut !== undefined) ecarts?.push("La proposition est illisible.");
    return { ambiances: [], premiere: null, titre: "", couvertures: [], deroule: [] };
  }

  const ambiances: Ambiance[] = [];
  const clesA = new Set<string>();
  const a = champ(brut, "ambiances");
  if (Array.isArray(a)) {
    if (a.length > BORNES_PROPOSITION.ambiances) ecarts?.push(`Les ambiances : ${BORNES_PROPOSITION.ambiances} au plus.`);
    for (const x of a.slice(0, BORNES_PROPOSITION.ambiances)) {
      if (!estObjet(x)) {
        ecarts?.push("Une ambiance est illisible.");
        continue;
      }
      const n = ambiances.length + 1;
      const nom = texte(champ(x, "nom"), BORNES_PROPOSITION.nomAmbiance, ecarts, `Le nom de l'ambiance ${n}`);
      const pBrute = champ(x, "palette");
      const tBrute = champ(x, "typo");
      const palette = lireRefPalette(pBrute);
      const typo = lireRefTypo(tBrute);
      if (pBrute !== null && pBrute !== undefined && !palette) ecarts?.push(`L'ambiance ${n} : la palette n'est pas reconnue.`);
      if (tBrute !== null && tBrute !== undefined && !typo) ecarts?.push(`L'ambiance ${n} : les typographies ne sont pas reconnues.`);
      ambiances.push({ cle: cleLibre(champ(x, "cle"), clesA, "a"), nom, palette, typo });
    }
  }

  const p = champ(brut, "premiere");
  const premiere = ambiances.length ? (ambiances.some((x) => x.cle === p) ? (p as string) : ambiances[0].cle) : null;

  const titre = texte(champ(brut, "titre"), BORNES_PROPOSITION.titre, ecarts, "Le titre");
  const couvertures = photos(champ(brut, "couvertures"), BORNES_PROPOSITION.couvertures, ecarts, "Les couvertures");

  const deroule: Temps[] = [];
  const clesT = new Set<string>();
  const d = champ(brut, "deroule");
  if (Array.isArray(d)) {
    if (d.length > BORNES_PROPOSITION.temps) ecarts?.push(`Le déroulé : ${BORNES_PROPOSITION.temps} temps au plus.`);
    for (const x of d.slice(0, BORNES_PROPOSITION.temps)) {
      if (!estObjet(x)) {
        ecarts?.push("Un temps du déroulé est illisible.");
        continue;
      }
      const n = deroule.length + 1;
      const densite = champ(x, "densite");
      if (densite !== undefined && densite !== null && !estDensite(densite)) ecarts?.push(`Le temps ${n} : densité inconnue.`);
      deroule.push({
        cle: cleLibre(champ(x, "cle"), clesT, "t"),
        nom: texte(champ(x, "nom"), BORNES_PROPOSITION.nomTemps, ecarts, `Le nom du temps ${n}`),
        repere: texte(champ(x, "repere"), BORNES_PROPOSITION.repere, ecarts, `Le repère du temps ${n}`),
        pages: lirePages(champ(x, "pages"), ecarts, `Le temps ${n}`),
        densite: estDensite(densite) ? densite : "equilibree",
        phrase: texte(champ(x, "phrase"), BORNES_PROPOSITION.phrase, ecarts, `La phrase du temps ${n}`),
        photos: photos(champ(x, "photos"), BORNES_PROPOSITION.photosParTemps, ecarts, `Le temps ${n}`),
      });
    }
  }

  return { ambiances, premiere, titre, couvertures, deroule };
}

/**
 * Un jsonb quelconque (la base) → une proposition sûre. Ne lève jamais. Clés
 * inconnues ignorées, valeurs invalides écartées, textes resserrés et coupés
 * aux bornes, photos dédoublonnées, clés d'ambiance et de temps uniques,
 * `premiere` toujours une des ambiances. Lu par `Object.hasOwn` : `__proto__`
 * ne vaut rien. ⚠️ La densité absente ou inconnue se lit « Équilibrée » (la
 * maquette n'a pas de « sans densité »).
 */
export function lireProposition(brut: unknown): ContenuProposition {
  return lire(brut, null);
}

export type SaisieProposition = { ok: true; contenu: ContenuProposition } | { ok: false; erreurs: string[] };

/**
 * La saisie de l'atelier (route « Enregistrer le brouillon ») : la même
 * lecture, mais rien ne s'écarte EN SILENCE. Un titre trop long, une photo qui
 * n'est pas un id, une quatrième ambiance : refusé, et la liste le dit. Ce qui
 * est vide reste permis (un brouillon se remplit au fil de l'eau) ; ce qu'il
 * faut pour publier, c'est `manquesPourPublier`.
 */
export function lireSaisieProposition(brut: unknown): SaisieProposition {
  const ecarts: string[] = [];
  if (!estObjet(brut)) return { ok: false, erreurs: ["La proposition est illisible."] };
  const contenu = lire(brut, ecarts);
  return ecarts.length ? { ok: false, erreurs: [...new Set(ecarts)] } : { ok: true, contenu };
}

/** Toutes les photos que la proposition nomme (couvertures, puis chaque temps), chacune une fois. */
export function photosDeLaProposition(c: ContenuProposition): string[] {
  return [...new Set([...c.couvertures, ...c.deroule.flatMap((t) => t.photos)])];
}

/** Les styles que la proposition nomme (palettes et typographies), chacun une fois. */
export function stylesDeLaProposition(c: ContenuProposition): string[] {
  return [...new Set(c.ambiances.flatMap((a) => [a.palette?.style_id, a.typo?.style_id]).filter((x): x is string => Boolean(x)))];
}

/** Les pages du déroulé, ou `null` si un temps n'a pas encore les siennes. */
export function pagesDuDeroule(c: ContenuProposition): number | null {
  if (!c.deroule.length || c.deroule.some((t) => t.pages === null)) return null;
  return c.deroule.reduce((n, t) => n + (t.pages ?? 0), 0);
}

/** Les ambiances, celle montrée en premier d'abord, les autres dans leur ordre. */
export function ambiancesDansLOrdre(c: ContenuProposition): Ambiance[] {
  const i = c.ambiances.findIndex((a) => a.cle === c.premiere);
  return i <= 0 ? [...c.ambiances] : [c.ambiances[i], ...c.ambiances.filter((_, k) => k !== i)];
}

/**
 * Les trois couleurs d'un temps, DÉRIVÉES de la palette de l'ambiance (jamais
 * stockées) : la palette tourne d'un cran à chaque temps, pour que deux temps
 * voisins ne portent pas les mêmes pastilles. Un choix d'écran, réversible.
 */
export function couleursDuTemps(couleurs: readonly string[], rang: number): string[] {
  if (!couleurs.length) return [];
  const n = couleurs.length;
  const debut = ((rang % n) + n) % n;
  return [0, 1, 2].map((k) => couleurs[(debut + k) % n]);
}

/* ─────────────────────────── le choix du client (tranche 4) ─────────────────────────── */

/**
 * Ce que le CLIENT écrit (tranche 4, `POST /api/collectif/proposition-style`) :
 * l'ambiance qu'il regarde, la couverture qu'il a choisie, le titre qu'il
 * propose, et combien de fois il a demandé « Autre style ». `null` = rien
 * choisi : l'écran montre alors ce que l'atelier a mis en premier
 * (`choixEffectif`). À la validation, le choix est FIGÉ (les trois valeurs
 * effectives écrites en toutes lettres).
 *
 * Le jsonb est relu CONTRE le contenu publié : une ambiance ou une couverture
 * qui n'y est plus ne vaut rien. C'est ce qui règle « dépublier puis
 * republier » sans réécrire `choix` : la couverture et le titre restent s'ils
 * tiennent encore, l'ambiance disparue retombe sur la première, le compteur
 * reste (il compte des demandes faites, pas des ambiances).
 */
export type ChoixClient = {
  /** L'ambiance regardée : ses COULEURS (sa palette). */
  ambiance: string | null;
  /**
   * 09/12 : l'ambiance dont le client prend les LETTRES (ses typographies),
   * quand ce ne sont pas celles de l'ambiance regardée. `null` = celles de
   * l'ambiance. Absente des lignes d'avant : elles se relisent à l'identique.
   */
  typo: string | null;
  couverture: string | null;
  titre: string | null;
  autres_styles: number;
};

export const CHOIX_VIDE: ChoixClient = Object.freeze({ ambiance: null, typo: null, couverture: null, titre: null, autres_styles: 0 }) as ChoixClient;

/** Un plafond technique du compteur (un client ne demande pas mille ambiances). */
const AUTRES_STYLES_MAX = 999;

/** Le jsonb `choix` → une valeur sûre. Une ambiance ou une couverture qui n'est plus dans la proposition ne vaut rien. */
export function lireChoix(brut: unknown, contenu: ContenuProposition): ChoixClient {
  if (!estObjet(brut)) return { ...CHOIX_VIDE };
  const a = champ(brut, "ambiance");
  const ty = champ(brut, "typo");
  const c = champ(brut, "couverture");
  const n = champ(brut, "autres_styles");
  const titre = texte(champ(brut, "titre"), BORNES_PROPOSITION.titre, null, "");
  return {
    ambiance: contenu.ambiances.some((x) => x.cle === a) ? (a as string) : null,
    typo: contenu.ambiances.some((x) => x.cle === ty) ? (ty as string) : null,
    couverture: typeof c === "string" && contenu.couvertures.includes(c.toLowerCase()) ? c.toLowerCase() : null,
    titre: titre || null,
    autres_styles: typeof n === "number" && Number.isInteger(n) && n > 0 && n <= AUTRES_STYLES_MAX ? n : 0,
  };
}

/** Ce qu'on écrit dans `choix` : `null` quand le client n'a rien choisi (« rien dit », comme `versBase` des goûts). */
export function choixVersBase(c: ChoixClient): ChoixClient | null {
  return c.ambiance === null && c.typo === null && c.couverture === null && c.titre === null && c.autres_styles === 0 ? null : { ...c };
}

/** Deux choix identiques (aucune écriture à faire). */
export function memesChoix(a: ChoixClient, b: ChoixClient): boolean {
  return a.ambiance === b.ambiance && a.typo === b.typo && a.couverture === b.couverture && a.titre === b.titre && a.autres_styles === b.autres_styles;
}

/**
 * « Autre style » : la prochaine demande fait-elle TOURNER l'ambiance, ou
 * ouvre-t-elle la note « L'atelier reprend la main » ?
 *
 * Un TOUR = autant de demandes que d'ambiances proposées : les `n - 1`
 * premières font tourner (le client voit chaque ambiance), la `n`-ième
 * demande, une fois toutes vues, ouvre la note (une seule par tour, jamais à
 * chaque clic). La note envoyée compte comme une demande : la suivante
 * recommence un tour. Une seule ambiance proposée : chaque demande est une note.
 *
 * Écart voulu avec la maquette (`if(E.ambN>=3)`, sans retour) : la maquette
 * ne fait plus que des notes après trois demandes ; la décision du 01/12 est
 * « une note par tour complet ».
 */
export function prochainAutreStyle(contenu: ContenuProposition, choix: ChoixClient): "tourner" | "note" {
  const n = contenu.ambiances.length;
  if (n <= 1) return "note";
  return choix.autres_styles % n === n - 1 ? "note" : "tourner";
}

/** La question de la note (maquette : « Vous avez vu les trois ambiances. ») accordée au nombre proposé. */
export function repriseQuestionPour(nbAmbiances: number): string {
  if (nbAmbiances === 3) return TEXTES_PROPOSITION.repriseQuestion;
  /* Hors maquette : deux ambiances, ou une seule (aucune à faire tourner). */
  if (nbAmbiances === 2) return "Vous avez vu les deux ambiances. Qu'est-ce qui vous gêne ?";
  return "Qu'est-ce qui vous gêne ?";
}

/**
 * Ce que l'écran MONTRE (et ce que « Valider » fige) :
 * - l'ambiance : celle que le client regarde, sinon celle montrée en premier ;
 * - la couverture : celle qu'il a choisie si elle est encore montrable, sinon
 *   la PREMIÈRE candidate montrable (l'atelier les range : la première est
 *   celle qu'il propose, et celle que la carte du tableau de bord montre) ;
 * - le titre : le sien, sinon celui de l'atelier.
 * `montrables` (facultatif) : les photos encore montrables au client (de
 * l'édition, hors corbeille, pas « à ne pas publier ») ; absent = toutes.
 */
export type ChoixEffectif = {
  ambiance: string | null;
  /** L'ambiance dont viennent les LETTRES : le choix du client s'il tient, sinon l'ambiance regardée. */
  typo: string | null;
  /** La place de l'ambiance dans l'ordre montré (`ambiancesDansLOrdre`), pour « 1/3 ». */
  rangAmbiance: number;
  nbAmbiances: number;
  couverture: string | null;
  titre: string;
  /** Le titre vient du client (pas celui de l'atelier). */
  titreDuClient: boolean;
  autresStyles: number;
  prochainAutreStyle: "tourner" | "note";
};

export function choixEffectif(contenu: ContenuProposition, choix: ChoixClient, montrables?: ReadonlySet<string>): ChoixEffectif {
  const ordre = ambiancesDansLOrdre(contenu);
  const ambiance = choix.ambiance && ordre.some((a) => a.cle === choix.ambiance) ? choix.ambiance : (ordre[0]?.cle ?? null);
  const montrable = (id: string) => !montrables || montrables.has(id);
  const couverture = choix.couverture && contenu.couvertures.includes(choix.couverture) && montrable(choix.couverture) ? choix.couverture : (contenu.couvertures.find(montrable) ?? null);
  const titreDuClient = Boolean(choix.titre) && choix.titre !== contenu.titre;
  const typo = choix.typo && ordre.some((a) => a.cle === choix.typo) ? choix.typo : ambiance;
  return {
    ambiance,
    typo,
    rangAmbiance: Math.max(0, ordre.findIndex((a) => a.cle === ambiance)),
    nbAmbiances: ordre.length,
    couverture,
    titre: choix.titre || contenu.titre,
    titreDuClient,
    autresStyles: choix.autres_styles,
    prochainAutreStyle: prochainAutreStyle(contenu, choix),
  };
}

/** Ce qui manque pour VALIDER (vide = validable). Le « tous les temps vus » de la maquette est une règle d'ÉCRAN, jamais vérifiée ici. */
export function manquesPourValider(contenu: ContenuProposition, choix: ChoixClient, montrables?: ReadonlySet<string>): string[] {
  const e = choixEffectif(contenu, choix, montrables);
  const m: string[] = [];
  if (!e.ambiance) m.push("une ambiance");
  if (!e.couverture) m.push("une couverture");
  if (!e.titre) m.push("un titre");
  return m;
}

/* ─────────────────────────── les gestes du client ─────────────────────────── */

/**
 * Un geste du client sur la proposition publiée :
 * - `ambiance_suivante` : « Autre style », tant que le tour n'est pas fini ;
 * - `choisir_ambiance` `{ cle }` : les COULEURS d'une ambiance (ne compte pas une demande ; les lettres vues restent) ;
 * - `choisir_typo` `{ cle }` : les LETTRES d'une ambiance (09/12), les couleurs ne bougent pas ;
 * - `couverture` `{ photo }` : une des couvertures candidates ;
 * - `titre` `{ titre }` : son titre (22 caractères) ; vide = celui de l'atelier ;
 * - `note` `{ temps, texte }` : un MESSAGE à l'atelier sur un temps du déroulé ;
 * - `autre_style` `{ texte }` : le tour fini, ce qui le gêne, en MESSAGE à l'atelier ;
 * - `valider` : définitif.
 */
export type GesteProposition =
  | { type: "ambiance_suivante" }
  | { type: "choisir_ambiance"; cle: string }
  | { type: "choisir_typo"; cle: string }
  | { type: "couverture"; photo: string }
  | { type: "titre"; titre: string }
  | { type: "note"; temps: string; texte: string }
  | { type: "autre_style"; texte: string }
  | { type: "valider" };

export type GesteLu = { ok: true; geste: GesteProposition } | { ok: false; erreur: string };

/** Un texte libre du client : une ligne, resserré ; vide ou trop long = refusé (rien ne se coupe en silence). */
function texteClient(v: unknown, max: number): { ok: true; texte: string } | { ok: false; erreur: string } {
  if (typeof v !== "string") return { ok: false, erreur: "Le texte manque." };
  const t = v.replace(/\s+/g, " ").trim();
  if (t.length > max) return { ok: false, erreur: `${max} caractères au plus.` };
  return { ok: true, texte: t };
}

/** Le corps `geste` → un geste sûr, ou l'erreur à dire. Lu par `Object.hasOwn` ; un type inconnu est refusé. */
export function lireGesteClient(brut: unknown): GesteLu {
  if (!estObjet(brut)) return { ok: false, erreur: "Geste illisible." };
  const type = champ(brut, "type");
  switch (type) {
    case "ambiance_suivante":
    case "valider":
      return { ok: true, geste: { type } };
    case "choisir_ambiance":
    case "choisir_typo": {
      const c = champ(brut, "cle");
      return typeof c === "string" && c.length <= CLE_MAX && CLE.test(c) ? { ok: true, geste: { type, cle: c } } : { ok: false, erreur: "Ambiance inconnue." };
    }
    case "couverture": {
      const p = champ(brut, "photo");
      return estUuidLu(p) ? { ok: true, geste: { type, photo: p.toLowerCase() } } : { ok: false, erreur: "Couverture inconnue." };
    }
    case "titre": {
      const t = texteClient(champ(brut, "titre"), BORNES_PROPOSITION.titre);
      return t.ok ? { ok: true, geste: { type, titre: t.texte } } : { ok: false, erreur: t.erreur };
    }
    case "note": {
      const c = champ(brut, "temps");
      if (typeof c !== "string" || c.length > CLE_MAX || !CLE.test(c)) return { ok: false, erreur: "Temps inconnu." };
      const t = texteClient(champ(brut, "texte"), BORNES_PROPOSITION.note);
      if (!t.ok) return { ok: false, erreur: t.erreur };
      return t.texte ? { ok: true, geste: { type, temps: c, texte: t.texte } } : { ok: false, erreur: "La note est vide." };
    }
    case "autre_style": {
      const t = texteClient(champ(brut, "texte"), BORNES_PROPOSITION.note);
      if (!t.ok) return { ok: false, erreur: t.erreur };
      return t.texte ? { ok: true, geste: { type, texte: t.texte } } : { ok: false, erreur: "La note est vide." };
    }
    default:
      return { ok: false, erreur: "Geste inconnu." };
  }
}

/**
 * Un refus de `appliquerChoix` : `statut` 422 (la saisie nomme une chose qui
 * n'est pas dans la proposition) ou 409 (le geste ne va pas à ce moment-là).
 */
export type RefusGeste = { ok: false; statut: 409 | 422; code: string; message: string };

export type GesteApplique =
  | {
      ok: true;
      /** Le choix après le geste (figé pour `valider`). */
      choix: ChoixClient;
      /** Faut-il écrire ? (`false` : le même choix, ou une note qui ne touche pas au choix). */
      change: boolean;
      /** Un message part à l'atelier (note, ou ce qui gêne après un tour complet). */
      message: { temps: Temps | null; texte: string } | null;
      valide: boolean;
    }
  | RefusGeste;

function refus(statut: 409 | 422, code: string, message: string): RefusGeste {
  return { ok: false, statut, code, message };
}

/**
 * LA règle des gestes du client, sur une proposition PUBLIÉE et non validée
 * (l'état, la version et le droit sont vérifiés par la route avant). Ne lève
 * jamais. `montrables` : les couvertures encore montrables (lues par le
 * serveur pour `couverture` et `valider`).
 */
export function appliquerChoix(contenu: ContenuProposition, choix: ChoixClient, geste: GesteProposition, montrables?: ReadonlySet<string>): GesteApplique {
  const fait = (apres: ChoixClient, extra: { message?: { temps: Temps | null; texte: string } | null; valide?: boolean } = {}): GesteApplique => ({
    ok: true,
    choix: apres,
    change: !memesChoix(choix, apres) || Boolean(extra.valide),
    message: extra.message ?? null,
    valide: Boolean(extra.valide),
  });
  const plusUn = Math.min(choix.autres_styles + 1, AUTRES_STYLES_MAX);
  switch (geste.type) {
    case "ambiance_suivante": {
      if (prochainAutreStyle(contenu, choix) === "note") return refus(409, "tour_complet", repriseQuestionPour(contenu.ambiances.length));
      const ordre = ambiancesDansLOrdre(contenu);
      const i = choixEffectif(contenu, choix).rangAmbiance;
      /* « Autre style » montre l'ambiance ENTIÈRE suivante : ses couleurs et ses lettres. */
      return fait({ ...choix, ambiance: ordre[(i + 1) % ordre.length].cle, typo: null, autres_styles: plusUn });
    }
    case "choisir_ambiance": {
      if (!contenu.ambiances.some((a) => a.cle === geste.cle)) return refus(422, "ambiance_inconnue", "Ambiance inconnue.");
      /* Changer de COULEURS ne change pas les LETTRES qu'il voit : elles restent celles d'avant (épinglées) ;
         celles de la nouvelle ambiance mêmes = rien de propre au client. */
      const lettres = choixEffectif(contenu, choix).typo;
      return fait({ ...choix, ambiance: geste.cle, typo: lettres === geste.cle ? null : lettres });
    }
    case "choisir_typo": {
      if (!contenu.ambiances.some((a) => a.cle === geste.cle)) return refus(422, "ambiance_inconnue", "Lettres inconnues.");
      const regardee = choixEffectif(contenu, choix).ambiance;
      return fait({ ...choix, typo: geste.cle === regardee ? null : geste.cle });
    }
    case "couverture":
      if (!contenu.couvertures.includes(geste.photo) || (montrables && !montrables.has(geste.photo))) return refus(422, "couverture_inconnue", "Couverture indisponible.");
      return fait({ ...choix, couverture: geste.photo });
    case "titre":
      /* Vide, ou celui de l'atelier : rien de propre au client. */
      return fait({ ...choix, titre: geste.titre && geste.titre !== contenu.titre ? geste.titre : null });
    case "note": {
      const t = contenu.deroule.find((x) => x.cle === geste.temps);
      if (!t) return refus(422, "temps_inconnu", "Temps inconnu.");
      return fait(choix, { message: { temps: t, texte: geste.texte } });
    }
    case "autre_style":
      if (prochainAutreStyle(contenu, choix) !== "note") return refus(409, "tour_incomplet", "Une autre ambiance d'abord.");
      return fait({ ...choix, autres_styles: plusUn }, { message: { temps: null, texte: geste.texte } });
    case "valider": {
      const manques = manquesPourValider(contenu, choix, montrables);
      if (manques.length) return refus(409, "incomplete", `Il manque ${manques.join(", ")}.`);
      const e = choixEffectif(contenu, choix, montrables);
      /* FIGÉ : les trois valeurs effectives en toutes lettres (même celles que le client n'a pas touchées). */
      return fait({ ambiance: e.ambiance, typo: e.typo, couverture: e.couverture, titre: e.titre, autres_styles: choix.autres_styles }, { valide: true });
    }
  }
}

/** Le préfixe des messages de la proposition : la messagerie de la fiche les lit comme tels. */
export const PREFIXE_MESSAGE_PROPOSITION = "Proposition de style";

/**
 * Le message qui part dans « Parler à l'atelier » (le canal des demandes de
 * modification) : « Proposition de style · Brisbane : <texte> », ou
 * « Proposition de style · Autre style : <texte> ». Le magazine est nommé
 * seulement quand l'édition en a plusieurs.
 */
export function messageDeLaProposition(m: { temps: Temps | null; texte: string }, magazine: string | null): string {
  const ou = m.temps ? m.temps.nom || "Un temps" : TEXTES_PROPOSITION.autreStyle;
  return `${PREFIXE_MESSAGE_PROPOSITION}${magazine ? ` · ${magazine}` : ""} · ${ou} : ${m.texte}`;
}

/* ─────────────────────────── l'état, dérivé ─────────────────────────── */

export type EtatProposition = "a_preparer" | "brouillon" | "publiee" | "validee";

/** Ce que l'état lit d'une ligne ; `null` = aucune ligne (ou la table absente). */
export type LignePourEtat = { publiee_le: string | null; validee_le: string | null } | null;

/**
 * Dérivé des dates, jamais stocké (comme `etatMagazine`). Une date illisible
 * ne publie rien. Validée sans être publiée ne peut pas arriver (la base le
 * refuse) : lue quand même comme publiée-validée, le client a dit oui.
 */
export function etatProposition(l: LignePourEtat): EtatProposition {
  if (!l) return "a_preparer";
  if (lireInstant(l.validee_le) !== null) return "validee";
  if (lireInstant(l.publiee_le) !== null) return "publiee";
  return "brouillon";
}

/** Publiée (validée comprise) : le client la voit, et ses goûts sont figés. */
export function estPubliee(e: EtatProposition): boolean {
  return e === "publiee" || e === "validee";
}

/** La pastille d'un magazine dans la fiche (`puceMag`). */
export function puceProposition(e: EtatProposition): { texte: string; ton: "gris" | "ambre" | "bleu" | "vert" } {
  switch (e) {
    case "a_preparer":
      return { texte: TEXTES_PROPOSITION.puceAPreparer, ton: "gris" };
    case "brouillon":
      return { texte: TEXTES_PROPOSITION.puceAPublier, ton: "ambre" };
    case "publiee":
      return { texte: TEXTES_PROPOSITION.pucePubliee, ton: "bleu" };
    case "validee":
      return { texte: TEXTES_PROPOSITION.puceValidee, ton: "vert" };
  }
}

/** Le pied de la carte de l'atelier (maquette) : avant la collecte close, prête à publier, publiée, validée. */
export function piedCarteAtelier(e: EtatProposition, etatEdition: EtatEdition): string {
  if (e === "validee") return TEXTES_PROPOSITION.piedValidee;
  if (e === "publiee") return TEXTES_PROPOSITION.piedAttend;
  return momentDePublier(etatEdition) ? TEXTES_PROPOSITION.rienNePartSeul : TEXTES_PROPOSITION.piedAPublierApres;
}

/* ─────────────────────────── publier, et ce qui manque ─────────────────────────── */

/**
 * Le moment de publier : la collecte CLOSE (état effectif `composition`). La
 * maquette dit « À publier après la collecte. » tant qu'elle est ouverte ;
 * après le bon à tirer, une proposition de style n'a plus d'objet. On lit
 * l'état EFFECTIF (etats.ts), jamais la colonne brute.
 */
export function momentDePublier(etatEdition: EtatEdition): boolean {
  return etatEdition === "composition";
}

/** Ce que le serveur sait des styles nommés : les clés de palette de chacun, et si ses typographies sont nommées. */
export type CatalogueStyles = ReadonlyMap<string, { palettes: readonly string[]; typos: boolean }>;
/** Ce que le serveur sait des photos nommées : seulement celles de CETTE édition, arrivées et hors corbeille. */
export type PhotosConnues = ReadonlyMap<string, { signalee: boolean }>;

/**
 * Les références qui ne tiennent pas (le brouillon comme la publication) :
 * une palette ou des typographies d'un style qui n'existe pas ou plus, une
 * photo qui n'est pas de l'édition, à la corbeille, ou « à ne pas publier ».
 * Vide = tout tient.
 */
export function referencesInvalides(c: ContenuProposition, styles: CatalogueStyles, photosConnues: PhotosConnues): string[] {
  const r: string[] = [];
  c.ambiances.forEach((a, i) => {
    const nom = a.nom || `l'ambiance ${i + 1}`;
    if (a.palette) {
      const s = styles.get(a.palette.style_id);
      if (!s || !s.palettes.includes(a.palette.cle)) r.push(`La palette de « ${nom} » n'existe plus.`);
    }
    if (a.typo) {
      const s = styles.get(a.typo.style_id);
      if (!s || !s.typos) r.push(`Les typographies de « ${nom} » n'existent plus.`);
    }
  });
  const absentes = photosDeLaProposition(c).filter((id) => !photosConnues.has(id));
  if (absentes.length) r.push(absentes.length === 1 ? "Une photo n'est plus dans l'édition." : `${absentes.length} photos ne sont plus dans l'édition.`);
  const signalees = photosDeLaProposition(c).filter((id) => photosConnues.get(id)?.signalee);
  if (signalees.length) r.push(signalees.length === 1 ? "Une photo est « à ne pas publier »." : `${signalees.length} photos sont « à ne pas publier ».`);
  return r;
}

/**
 * Ce qui manque pour PUBLIER. Vide = publiable. Le minimum pour que l'écran du
 * client ne mente pas, et rien de plus :
 * - une ambiance au moins, chacune NOMMÉE, avec sa palette et ses
 *   typographies (le client voit le magazine habillé par elle) ;
 * - un titre (la couverture le porte) ;
 * - une couverture au moins (une VRAIE photo : la couverture est toujours une
 *   photo, jamais une illustration) ;
 * - un déroulé d'au moins un temps, chacun nommé, avec ses pages (la maquette
 *   écrit « N pages » sur chaque temps et le total sur la carte de l'atelier).
 * La phrase, le repère et les photos d'un temps sont facultatifs : la maquette
 * se lit sans eux. Le nombre de pages n'a PAS à égaler la pagination prévue :
 * c'est une remarque (`remarquesProposition`), pas un refus.
 */
export function manquesPourPublier(c: ContenuProposition): string[] {
  const m: string[] = [];
  if (!c.ambiances.length) m.push("une ambiance");
  else {
    if (c.ambiances.some((a) => !a.nom)) m.push("le nom de chaque ambiance");
    if (c.ambiances.some((a) => !a.palette)) m.push("la palette de chaque ambiance");
    if (c.ambiances.some((a) => !a.typo)) m.push("les typographies de chaque ambiance");
  }
  if (!c.titre) m.push("un titre");
  if (!c.couvertures.length) m.push("une couverture");
  if (!c.deroule.length) m.push("un déroulé");
  else {
    if (c.deroule.some((t) => !t.nom)) m.push("le nom de chaque temps");
    if (c.deroule.some((t) => t.pages === null)) m.push("les pages de chaque temps");
  }
  return m;
}

/** Ce que l'atelier gagne à savoir avant de publier, sans que rien ne bloque. */
export function remarquesProposition(c: ContenuProposition, paginationPrevue: number | null): string[] {
  const r: string[] = [];
  const total = pagesDuDeroule(c);
  if (total !== null && paginationPrevue !== null && total !== paginationPrevue) r.push(`Le déroulé fait ${total} pages, la pagination prévue ${paginationPrevue}.`);
  if (c.ambiances.length === 1) r.push("Une seule ambiance proposée.");
  return r;
}

/** Dépublier (remettre en brouillon) : seulement publiée et PAS validée. Ce que le client a validé ne se retire pas. */
export function depubliable(e: EtatProposition): boolean {
  return e === "publiee";
}

/** Le brouillon ne s'enregistre que non publié : une proposition que le client lit ne change pas sous ses yeux. */
export function modifiable(e: EtatProposition): boolean {
  return e === "a_preparer" || e === "brouillon";
}

/**
 * « Rouvrir la collecte » (geste de l'atelier, gestes.ts) quand une proposition est
 * publiée : le client lirait une proposition composée sur des photos qui vont encore
 * changer, ses goûts resteraient figés, et l'atelier ne pourrait plus republier
 * (`momentDePublier` attend la collecte close). Même logique que « pas une fois un
 * bon à tirer publié ». Refusé : publiée = la remettre en brouillon d'abord ; validée =
 * le client a dit oui, la collecte ne rouvre plus. `null` = rien ne s'y oppose ici.
 * Appelé par la route du geste, AVANT d'écrire : la table des gestes ne bouge pas.
 */
export function refusRouvrirCollecte(etats: readonly EtatProposition[]): string | null {
  if (etats.includes("validee")) return "Proposition de style validée : la collecte ne rouvre plus.";
  if (etats.includes("publiee")) return "Proposition de style publiée : la remettre en brouillon d'abord.";
  return null;
}

/* ─────────────────────────── qui ─────────────────────────── */

/**
 * Publier et dépublier : l'atelier (`publier_proposition_style`), par la route
 * admin (son cookie). Valider et tous les gestes du client sur la proposition
 * (`valider_proposition_style`) : le responsable, par `POST
 * /api/collectif/proposition-style` (tranche 4).
 */
export function peutPublier(role: Role): boolean {
  return peut(role, "publier_proposition_style");
}

/* ─────────────────────────── la vue du client ─────────────────────────── */

export type LigneProposition = {
  id: string;
  edition_id: string;
  magazine_id: string;
  contenu: unknown;
  choix: unknown;
  version: number;
  publiee_le: string | null;
  publiee_par?: string | null;
  validee_le: string | null;
  validee_par?: string | null;
  created_at?: string;
  maj_le: string;
  cree_par?: string;
  maj_par?: string | null;
};

/** Ce que le client a le DROIT de lire, avant résolution des styles et des photos (le serveur s'en charge). */
export type VueClientBrute = {
  magazine_id: string;
  etat: "publiee" | "validee";
  publiee_le: string;
  /** L'ambiance montrée en premier d'abord. */
  ambiances: Ambiance[];
  titre: string;
  couvertures: string[];
  deroule: Temps[];
  pages: number | null;
  choix: ChoixClient;
  /** Le verrou (tranche 4) : l'écran le renvoie avec chaque geste ; un écart = 409 `conflit`, on recharge. */
  version: number;
  /** `null` tant que non validée ; la date de la validation sinon (jamais qui : c'est lui). */
  validee_le: string | null;
  /** Ce que l'écran montre (toutes les photos tenues pour montrables : le serveur affine avec les photos signées). */
  effectif: ChoixEffectif;
};

/**
 * RIEN tant que la proposition n'est pas publiée (`null`), ni brouillon ni
 * nom de l'atelier. Publiée : le contenu relu, l'ambiance montrée en premier
 * d'abord, le choix du client, le choix effectif, et la VERSION (le verrou
 * des gestes du client, tranche 4 : un entier, il ne dit rien de l'atelier).
 */
export function vueClient(l: LigneProposition | null): VueClientBrute | null {
  const e = etatProposition(l);
  if (!l || (e !== "publiee" && e !== "validee")) return null;
  const contenu = lireProposition(l.contenu);
  const choix = lireChoix(l.choix, contenu);
  return {
    magazine_id: l.magazine_id,
    etat: e,
    publiee_le: l.publiee_le as string,
    ambiances: ambiancesDansLOrdre(contenu),
    titre: contenu.titre,
    couvertures: contenu.couvertures,
    deroule: contenu.deroule,
    pages: pagesDuDeroule(contenu),
    choix,
    version: l.version,
    validee_le: e === "validee" ? l.validee_le : null,
    effectif: choixEffectif(contenu, choix),
  };
}

/**
 * La ligne « Proposition de style » de Documents, DÉRIVÉE de l'état (la
 * maquette `ligneD` : « À valider », puis « Validée · <ambiance> »). Aucune
 * ligne n'est écrite dans `collectif_documents` : une ligne sans fichier s'y
 * lirait « indisponible » chez le client (ListeDocuments).
 */
export function ligneDocumentProposition(etat: EtatProposition, nomAmbiance: string | null): { titre: string; sous: string } | null {
  if (etat === "validee") return { titre: TEXTES_PROPOSITION.documentNom, sous: TEXTES_PROPOSITION.documentValideeAvec(nomAmbiance ?? "") };
  if (etat === "publiee") return { titre: TEXTES_PROPOSITION.documentNom, sous: TEXTES_PROPOSITION.documentAValider };
  return null;
}

/**
 * Ce que la fiche de l'atelier montre du client : l'ambiance (clé et nom), la
 * couverture et le titre effectifs, le compteur, et qui a validé quand.
 */
export type RetenuAtelier = {
  ambiance: { cle: string; nom: string } | null;
  /** Les lettres, seulement quand elles viennent d'une AUTRE ambiance que les couleurs. */
  typo: { cle: string; nom: string } | null;
  couverture: string | null;
  titre: string;
  titreDuClient: boolean;
  autresStyles: number;
  validee: { le: string; par: string } | null;
};

export function retenuPourAtelier(l: Pick<LigneProposition, "contenu" | "choix" | "validee_le" | "validee_par">): RetenuAtelier {
  const contenu = lireProposition(l.contenu);
  const choix = lireChoix(l.choix, contenu);
  const e = choixEffectif(contenu, choix);
  const a = contenu.ambiances.find((x) => x.cle === e.ambiance) ?? null;
  const t = e.typo && e.typo !== e.ambiance ? (contenu.ambiances.find((x) => x.cle === e.typo) ?? null) : null;
  const le = lireInstant(l.validee_le) !== null ? (l.validee_le as string) : null;
  return {
    ambiance: a ? { cle: a.cle, nom: a.nom } : null,
    typo: t ? { cle: t.cle, nom: t.nom } : null,
    couverture: e.couverture,
    titre: e.titre,
    titreDuClient: e.titreDuClient,
    autresStyles: choix.autres_styles,
    validee: le ? { le, par: (l.validee_par ?? "").trim() || "le client" } : null,
  };
}

/* ─────────────────────────── la fiche : la bande des étapes et la prochaine étape ─────────────────────────── */

/**
 * L'édition « fait-elle » la proposition de style ? Oui si l'atelier a ouvert
 * son Style (lot 2) ou si une proposition existe déjà. Les éditions d'avant
 * (Style jamais ouvert, aucune proposition) gardent leur bande et leur
 * prochaine étape d'avant, à l'identique.
 */
export function editionAvecProposition(styleOuvert: boolean, etats: readonly EtatProposition[]): boolean {
  return styleOuvert || etats.some((e) => e !== "a_preparer");
}

/** Le résumé de plusieurs magazines : à publier l'emporte (le geste est chez l'atelier), puis publiée, puis validée. */
export function etatDeLEdition(etats: readonly EtatProposition[]): EtatProposition {
  if (!etats.length) return "a_preparer";
  if (etats.some((e) => e === "a_preparer" || e === "brouillon")) return etats.every((e) => e === "a_preparer") ? "a_preparer" : "brouillon";
  if (etats.some((e) => e === "publiee")) return "publiee";
  return "validee";
}

/** Le détail de l'étape « Proposition de style » dans la bande (`ET` de la maquette). */
export function detailEtapeProposition(etatEdition: EtatEdition, etats: readonly EtatProposition[]): string {
  if (etatEdition === "preparation") return TEXTES_PROPOSITION.etapeApresCollecte;
  const e = etatDeLEdition(etats);
  if (e === "validee") return TEXTES_PROPOSITION.etapeValidee;
  if (e === "publiee") return TEXTES_PROPOSITION.etapePubliee;
  return TEXTES_PROPOSITION.etapeAPublier;
}

export type StatutEtapeP = "fait" | "encours" | "avenir";
export type EtapeAvecProposition = { cle: "collecte" | "proposition" | "composition" | "bat" | "impression" | "livraison"; nom: string; statut: StatutEtapeP };

/**
 * La bande de la fiche AVEC l'étape « Proposition de style », dérivée, entre
 * « Collecte et style » et « Composition ». `etapes` = `etapesEdition(etat)`
 * (prochaine.ts), INCHANGÉE et passée telle quelle : ni ses cinq étapes ni ses
 * épreuves ne bougent. Pendant l'état `composition`, tant que tout n'est pas
 * validé, la proposition est « en cours » et la composition « à venir » ; une
 * fois tout validé, la proposition est faite et la composition en cours. Après
 * l'état `composition`, elle est faite (l'édition est passée).
 */
export function etapesAvecProposition(
  etapes: readonly { cle: Exclude<EtapeAvecProposition["cle"], "proposition">; nom: string; statut: StatutEtapeP }[],
  etatEdition: EtatEdition,
  etats: readonly EtatProposition[]
): EtapeAvecProposition[] {
  const toutValide = etats.length > 0 && etats.every((e) => e === "validee");
  const statut: StatutEtapeP =
    etatEdition === "preparation" ? "avenir" : etatEdition === "composition" ? (toutValide ? "fait" : "encours") : "fait";
  const sortie: EtapeAvecProposition[] = [];
  for (const e of etapes) {
    if (e.cle === "composition") {
      sortie.push({ cle: "proposition", nom: TEXTES_PROPOSITION.etapeNom, statut });
      sortie.push({ cle: e.cle, nom: e.nom, statut: etatEdition === "composition" && !toutValide ? "avenir" : e.statut });
    } else sortie.push({ cle: e.cle, nom: e.nom, statut: e.statut });
  }
  return sortie;
}

/**
 * La prochaine étape quand l'édition fait la proposition : seulement pendant
 * l'état `composition`. À publier → l'atelier ; publiée → le client ; toute
 * validée → `null` (la prochaine étape d'avant reprend : composer).
 */
export function prochaineProposition(etatEdition: EtatEdition, etats: readonly EtatProposition[]): { camp: "atelier" | "client"; texte: string } | null {
  if (etatEdition !== "composition") return null;
  const e = etatDeLEdition(etats);
  if (e === "a_preparer" || e === "brouillon") return { camp: "atelier", texte: TEXTES_PROPOSITION.prochaineAtelier };
  if (e === "publiee") return { camp: "client", texte: TEXTES_PROPOSITION.prochaineClient };
  return null;
}

/* ─────────────────────────── le tableau de bord du client ─────────────────────────── */

/** L'encart du tableau de bord : en attente, prête (avec « La voir »), ou validée. */
export function encartClient(e: EtatProposition): { titre: string; texte: string; bouton: string | null } {
  if (e === "validee") return { titre: TEXTES_PROPOSITION.valideeTitre, texte: TEXTES_PROPOSITION.valideeTexte, bouton: null };
  if (e === "publiee") return { titre: TEXTES_PROPOSITION.pretTitre, texte: TEXTES_PROPOSITION.pretTexte, bouton: TEXTES_PROPOSITION.laVoir };
  return { titre: TEXTES_PROPOSITION.attenteTitre, texte: TEXTES_PROPOSITION.attenteTexte, bouton: null };
}
