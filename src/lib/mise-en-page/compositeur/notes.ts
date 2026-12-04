/**
 * LES CINQ NOTES LISIBLES (définition v2 du 18/11, décision 5 de Mathias : « OUI ») : la note unique et opaque disparaît.
 *
 *   technique « elle s'imprime bien »          netteté du sujet (relative au lot), définition, provenance
 *   histoire  « elle compte pour le récit »    intérêt lu, lieu lu, geste, groupe posé (un jalon)
 *   image     « elle tient seule, en grand »   force d'image lue (sinon l'intérêt), lumière dorée, point d'accroche, coup de cœur
 *   gens      « on y voit les nôtres »         nombre de personnes, taille des visages, expression, groupe complet, spontané
 *   unicité   « on n'a rien d'autre de ce moment »  seule trace du moment, distance d'empreinte aux voisines du moment
 *
 * Chaque note va de 0 à 1 et s'affiche en MOTS, sur quatre crans PRIS DANS LE LOT (quarts du lot, N-40, V2-NOT-01) : jamais un seuil
 * absolu, parce que l'IA note planche par planche. Chaque note porte sa PHRASE d'explication. Une borne n'est pas une note : la taille
 * possible (définition) plafonne tout. Module pur, déterminisme garanti (aucune horloge, aucun hasard).
 */

import { REGLAGES_MAGAZINE_AZ, REGLAGES_V2 } from "./reglagesCompositeur";
import { ROLES_FORTS, ROLES_MOMENT, brasLu, defautsNonEnlevables, personnesDuVoyage } from "./notesJustes";
import type { Ph } from "./selection";
import type { CinqNotes, Cran, NoteLisible } from "./types";

const borne = (v: number): number => Math.max(0, Math.min(1, v));
const r2 = (v: number): number => Math.round(v * 100) / 100;
const virgule = (v: number, d = 2): string => v.toFixed(d).replace(".", ",");

/** Les bits qui diffèrent entre deux empreintes dHash de 16 hexas (64 si l'une manque ou est mal formée). */
export function distanceEmpreinte(a: string | null | undefined, b: string | null | undefined): number {
  if (!a || !b || !/^[0-9a-f]{16}$/i.test(a) || !/^[0-9a-f]{16}$/i.test(b)) return 64;
  let d = 0;
  for (let i = 0; i < 16; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1; } }
  return d;
}

/** Les seuils de crans d'une note, pris dans le lot (quarts). */
export function quarts(valeurs: readonly number[]): [number, number, number] {
  const t = [...valeurs].sort((a, b) => a - b);
  if (!t.length) return [0.25, 0.5, 0.75];
  const q = (f: number) => t[Math.min(t.length - 1, Math.max(0, Math.floor(f * t.length)))];
  return [q(REGLAGES_V2.CRAN_BAS), q(REGLAGES_V2.CRAN_MILIEU), q(REGLAGES_V2.CRAN_HAUT)];
}
export const cranDe = (v: number, q: readonly [number, number, number]): Cran => (v < q[0] ? "faible" : v < q[1] ? "correcte" : v < q[2] ? "bonne" : "forte");
const RANG: Readonly<Record<Cran, number>> = { faible: 0, correcte: 1, bonne: 2, forte: 3 };
export const auMoins = (n: NoteLisible | undefined, c: Cran): boolean => !!n && RANG[n.cran] >= RANG[c];

type Brutes = { technique: [number, string]; histoire: [number, string]; image: [number, string]; gens: [number, string]; unicite: [number, string] };

/** La taille du plus grand visage (fraction de la largeur de la photo). */
const visageMax = (x: Ph): number => x.visages.reduce((m, v) => Math.max(m, v[2]), 0);

function brutes(x: Ph, groupe: number, voisines: readonly Ph[], justes = false): Brutes {
  if (justes) return brutesJustes(x, groupe, voisines);
  const R = REGLAGES_V2;
  const ia = x.v2?.ia ?? null;
  /* technique */
  const tNet = borne(x.net / R.NET_REFERENCE), tDpi = borne(x.dpi.pleine / R.DPI_REFERENCE);
  const technique = borne(0.5 * tNet + 0.3 * tDpi + 0.2 * (x.msg ? 0 : 1) - (x.v2?.floue ? 0.2 : 0));
  const pT = [`netteté ${virgule(x.net, 1)} fois la médiane du lot`, `${x.dpi.pleine} ppp en pleine page`, ...(x.msg ? ["image reçue par messagerie"] : []), ...(x.v2?.floue ? ["floue à la lecture"] : [])].join(", ");
  /* histoire */
  const hBase = ia ? ia.interet : 0.6;
  const hPlus: string[] = [];
  let h = hBase;
  if (x.lieuSur) { h += 0.08; hPlus.push("un lieu lu"); }
  if (ia?.geste) { h += 0.08; hPlus.push("une action"); }
  if (ia?.pose === "pose" && x.nbPers >= 3) { h += 0.05; hPlus.push("un groupe posé (un jalon)"); }
  const pH = `${ia ? `intérêt lu ${virgule(hBase)}` : "pas de lecture : intérêt neutre 0,60"}${hPlus.length ? `, ${hPlus.join(", ")}` : ""}`;
  /* image */
  const lue = typeof ia?.forceImage === "number";
  let im = lue ? ia!.forceImage! : hBase * 0.9;
  const iPlus: string[] = [lue ? `force d'image lue ${virgule(ia!.forceImage!)}` : "force d'image non lue : l'intérêt sert de repli"];
  if (ia?.momentJournee === "dore") { im += 0.06; iPlus.push("lumière dorée"); }
  if (x.calme) { im += 0.03; iPlus.push("une zone calme pour un titre"); }
  if (ia?.pointAccroche) { im += 0.05; iPlus.push("un point d'accroche"); }
  if (ia?.yeuxFermes === "oui") { im -= 0.2; iPlus.push("yeux fermés"); }
  if (ia?.expression === "grimace_subie") { im -= 0.2; iPlus.push("une grimace subie"); }
  if (x.v2?.coeur) { im = Math.max(im, 0.95); iPlus.push("coup de cœur"); }
  /* gens */
  let g = 0;
  let pG = "personne sur la photo";
  if (x.nbPers > 0) {
    g = 0.35 + 0.1 * Math.min(x.nbPers, 4) + Math.min(0.2, 2 * visageMax(x));
    const gp: string[] = [`${x.nbPers >= 7 ? "sept personnes et plus" : `${x.nbPers} personne${x.nbPers > 1 ? "s" : ""}`}${x.v2?.personnesDeduites ? " (comptées par les visages)" : ""}`];
    if (groupe >= 2 && x.nbPers >= groupe) { g += 0.15; gp.push("le groupe entier"); }
    if (ia?.expression === "rire" || ia?.expression === "sourire") { g += 0.1; gp.push(ia.expression === "rire" ? "un rire" : "un sourire"); }
    if (ia?.pose === "spontane") { g += 0.05; gp.push("prise sur le vif"); }
    if (visageMax(x) && visageMax(x) < 0.04) { g -= 0.15; gp.push("visages minuscules"); }
    pG = gp.join(", ");
  }
  /* unicité */
  let u = 1;
  let pU = "la seule photo gardée de ce moment";
  if (voisines.length) {
    const dmin = Math.min(...voisines.map((v) => distanceEmpreinte(x.v2?.empreinte, v.v2?.empreinte)));
    u = dmin < 64 ? borne(0.25 + 0.75 * (dmin / 32)) * (1 / Math.sqrt(1 + voisines.length / 6)) : borne(1 / Math.sqrt(1 + voisines.length));
    pU = `le moment compte ${voisines.length + 1} photos${dmin < 64 ? ` ; la plus proche diffère de ${dmin} bits sur 64` : ""}`;
  }
  return { technique: [technique, pT], histoire: [borne(h), pH], image: [borne(im), iPlus.join(", ")], gens: [borne(g), pG], unicite: [borne(u), pU] };
}

/**
 * CG-94 à CG-98 (réglage `notesJustes`, N1 à N5 de l'iconographe) : les cinq notes bâties sur des FAITS.
 *  - technique : la netteté du SUJET (`x.net` remplacée par `appliquerNotesJustes`), la définition, la provenance ;
 *  - histoire : une part neutre, l'intérêt lu à `NOTES_INTERET_MAX` au plus, puis les faits (rôle dans le récit, lieu lu, geste, groupe posé,
 *    seule trace du moment, gens du voyage) ; jamais le même chiffre que l'image ;
 *  - image : la force lue, plafonnée par un défaut non enlevable (− `NOTES_DEFAUT_IMAGE`) et par la technique (+ `NOTES_IMAGE_SUR_TECHNIQUE`
 *    au plus) ; un coup de cœur prime ;
 *  - gens : le groupe entier exige les gens du voyage visibles (ni de dos, ni un bras devant) ; sans visage mesuré, la taille du plus grand
 *    corps (lecture v7) dit « minuscule » sous `NOTES_PERSONNE_MIN`, sinon (repli) un plan large le dit ;
 *  - unicité : inchangée.
 */
function brutesJustes(x: Ph, groupe: number, voisines: readonly Ph[]): Brutes {
  const R = REGLAGES_V2, A = REGLAGES_MAGAZINE_AZ;
  const ia = x.v2?.ia ?? null;
  const nonEnl = defautsNonEnlevables(ia);
  /* technique (CG-94) */
  const tNet = borne(x.net / R.NET_REFERENCE), tDpi = borne(x.dpi.pleine / R.DPI_REFERENCE);
  const technique = borne(0.5 * tNet + 0.3 * tDpi + 0.2 * (x.msg ? 0 : 1) - (x.v2?.floue ? 0.2 : 0));
  const pT = [`netteté ${x.v2?.netSujet ? "du sujet" : "de l'image"} ${virgule(x.net, 1)} fois la médiane du lot${x.v2?.netSujet ? ` (${x.v2.netSujet})` : " (aucune mesure du sujet : repli)"}`, `${x.dpi.pleine} ppp en pleine page`, ...(x.msg ? ["image reçue par messagerie"] : []), ...(x.v2?.floue ? ["sujet flou"] : [])].join(", ");
  /* histoire (CG-95) */
  const interet = ia ? ia.interet : 0.6;
  let h = A.NOTES_HISTOIRE_BASE + A.NOTES_INTERET_MAX * interet;
  const hPlus: string[] = [];
  const role = ia?.roleNarratif ?? null;
  if (role && ROLES_FORTS.includes(role)) { h += A.NOTES_ROLE_FORT; hPlus.push(`le ${role === "depart" ? "départ" : role === "arrivee" ? "l'arrivée" : "retour"}`); }
  else if (role && ROLES_MOMENT.includes(role)) { h += A.NOTES_ROLE_MOMENT; hPlus.push(`un moment du récit (${role})`); }
  if (x.lieuSur) { h += 0.08; hPlus.push("un lieu lu"); }
  if (ia?.geste) { h += 0.08; hPlus.push("une action"); }
  if (ia?.pose === "pose" && x.nbPers >= 3) { h += 0.05; hPlus.push("un groupe posé (un jalon)"); }
  if (!voisines.length) { h += A.NOTES_SEULE_TRACE; hPlus.push("la seule trace du moment"); }
  const pv = personnesDuVoyage(x);
  if (pv.n > 0) { h += 0.05; hPlus.push(pv.lu ? "les gens du voyage" : "des personnes (gens du voyage non lus : repli)"); }
  const pH = `${ia ? `intérêt lu ${virgule(interet)} compté ${virgule(A.NOTES_INTERET_MAX * interet)}` : "pas de lecture : intérêt neutre"}${role === null ? ", rôle dans le récit non lu" : ""}${hPlus.length ? `, ${hPlus.join(", ")}` : ""}`;
  /* image (CG-96, CG-97) */
  const lue = typeof ia?.forceImage === "number";
  let im = lue ? ia!.forceImage! : interet * 0.9;
  const iPlus: string[] = [lue ? `force d'image lue ${virgule(ia!.forceImage!)}` : "force d'image non lue : l'intérêt sert de repli"];
  if (ia?.lumiere === "doree" || (ia?.lumiere === undefined && ia?.momentJournee === "dore")) { im += 0.06; iPlus.push("lumière dorée"); }
  if (x.calme) { im += 0.03; iPlus.push("une zone calme pour un titre"); }
  if (ia?.pointAccroche) { im += 0.05; iPlus.push("un point d'accroche"); }
  if (ia?.yeuxFermes === "oui") { im -= 0.2; iPlus.push("yeux fermés"); }
  if (ia?.expression === "grimace_subie") { im -= 0.2; iPlus.push("une grimace subie"); }
  if (nonEnl.length) { im -= A.NOTES_DEFAUT_IMAGE; iPlus.push(`défaut non enlevable (${nonEnl.join(", ")})`); }
  const plafond = technique + A.NOTES_IMAGE_SUR_TECHNIQUE;
  if (im > plafond) { im = plafond; iPlus.push(`plafonnée à la technique + ${virgule(A.NOTES_IMAGE_SUR_TECHNIQUE, 1)} (CG-97)`); }
  if (x.v2?.coeur) { im = Math.max(im, 0.95); iPlus.push("coup de cœur"); }
  /* gens (CG-98) */
  let g = 0;
  let pG = "personne sur la photo";
  if (x.nbPers > 0) {
    g = 0.35 + 0.1 * Math.min(x.nbPers, 4) + Math.min(0.2, 2 * visageMax(x));
    const gp: string[] = [`${x.nbPers >= 7 ? "sept personnes et plus" : `${x.nbPers} personne${x.nbPers > 1 ? "s" : ""}`}${x.v2?.personnesDeduites ? " (comptées par les visages)" : ""}`];
    const dos = ia?.deDos ?? 0, bras = brasLu(ia);
    const visibles = pv.n - dos;
    if (groupe >= 2 && pv.n >= groupe && visibles >= groupe && !bras) { g += 0.15; gp.push(pv.lu ? "le groupe entier, visages visibles" : "le groupe entier (visibilité non lue : repli)"); }
    else if (groupe >= 2 && pv.n >= groupe) gp.push(bras ? "un bras au premier plan : pas de bonus du groupe" : "le groupe, mais de dos : pas de bonus");
    if (dos > 0 && dos >= pv.n) { g -= 0.1; gp.push("vus de dos"); }
    if (bras) { g -= 0.1; gp.push("un bras au premier plan"); }
    if (ia?.expression === "rire" || ia?.expression === "sourire") { g += 0.1; gp.push(ia.expression === "rire" ? "un rire" : "un sourire"); }
    if (ia?.pose === "spontane") { g += 0.05; gp.push("prise sur le vif"); }
    if (visageMax(x) && visageMax(x) < 0.04) { g -= 0.15; gp.push("visages minuscules"); }
    else if (!visageMax(x)) {
      if (typeof ia?.taillePersonne === "number") { if (ia.taillePersonne < A.NOTES_PERSONNE_MIN) { g -= 0.15; gp.push(`silhouette minuscule (${Math.round(ia.taillePersonne * 100)} % de la hauteur)`); } }
      else if (x.plan === "large") { g -= 0.15; gp.push("aucun visage mesuré, plan large : silhouettes comptées petites (repli)"); }
    }
    pG = gp.join(", ");
  }
  /* unicité : celle d'avant */
  let u = 1;
  let pU = "la seule photo gardée de ce moment";
  if (voisines.length) {
    const dmin = Math.min(...voisines.map((v) => distanceEmpreinte(x.v2?.empreinte, v.v2?.empreinte)));
    u = dmin < 64 ? borne(0.25 + 0.75 * (dmin / 32)) * (1 / Math.sqrt(1 + voisines.length / 6)) : borne(1 / Math.sqrt(1 + voisines.length));
    pU = `le moment compte ${voisines.length + 1} photos${dmin < 64 ? ` ; la plus proche diffère de ${dmin} bits sur 64` : ""}`;
  }
  return { technique: [technique, pT], histoire: [borne(h), pH], image: [borne(im), iPlus.join(", ")], gens: [borne(g), pG], unicite: [borne(u), pU] };
}

/**
 * Note TOUT le lot (les photos non écartées) : crans par quarts du lot ; `groupe` = la taille du groupe (fiche, sinon comptée).
 * Écrit `x.v2.notes` et `x.v2.seuleTrace`. Les photos sans personne n'entrent pas dans les quarts de la note « gens ».
 */
export function noterCinq(lot: readonly Ph[], groupe: number, justes = false): void {
  const parMoment = new Map<string, Ph[]>();
  for (const x of lot) { const k = x.moment ?? `seule:${x.id}`; parMoment.set(k, [...(parMoment.get(k) ?? []), x]); }
  const b = new Map(lot.map((x) => [x.id, brutes(x, groupe, (parMoment.get(x.moment ?? `seule:${x.id}`) ?? []).filter((y) => y !== x), justes)]));
  const noms = ["technique", "histoire", "image", "gens", "unicite"] as const;
  const q = Object.fromEntries(noms.map((n) => [n, quarts(lot.filter((x) => n !== "gens" || x.nbPers > 0).map((x) => b.get(x.id)![n][0]))])) as Record<(typeof noms)[number], [number, number, number]>;
  for (const x of lot) {
    if (!x.v2) continue;
    const v = b.get(x.id)!;
    const note = (n: (typeof noms)[number]): NoteLisible => {
      const [val, phrase] = v[n];
      const cran: Cran = n === "gens" && x.nbPers === 0 ? "faible" : cranDe(val, q[n]);
      return { valeur: r2(val), cran, phrase };
    };
    x.v2.notes = { technique: note("technique"), histoire: note("histoire"), image: note("image"), gens: note("gens"), unicite: note("unicite") } satisfies CinqNotes;
    x.v2.seuleTrace = (parMoment.get(x.moment ?? `seule:${x.id}`) ?? []).length === 1;
  }
}

/** Les cinq notes en une ligne de mots d'atelier (« Technique bonne · Histoire forte · … »). */
export const motsDesNotes = (n: CinqNotes): string =>
  `Technique ${n.technique.cran} · Histoire ${n.histoire.cran} · Image ${n.image.cran} · Gens ${n.gens.cran} · Unicité ${n.unicite.cran}`;

/** Le héros d'un moment (V2-NOT-03) : la meilleure « image », puis « gens », puis « histoire ». */
export const cleHeros = (x: Ph): [number, number, number] => [x.v2?.notes?.image.valeur ?? x.s, x.v2?.notes?.gens.valeur ?? 0, x.v2?.notes?.histoire.valeur ?? x.s];
