/**
 * LE BUDGET DE COULEUR (03/12, lot 3 de « magazine de A à Z », CG-53 à CG-57), sous le réglage `budgetCouleur` de `ReglagesV2` (avec
 * `niveauGraphique`), allumé NULLE PART (seul `scripts/magazine-a-z.ts` le joue). Source : la fiche du coloriste du 02/12
 * (`design-explorations/regles-2026-12-02/couleur-blanc-texte.md`, CB-N01 à CB-N04, CB-N06, CB-N10) et le goût dit de Mathias
 * (« toujours plein de blanc », le bleu avec le beige). Une passe sur le magazine POSÉ : elle décide, page par page, d'un fond ou du papier.
 *
 * - CG-53 (CB-N01) : le blanc est le défaut ; une part de pages blanches est visée selon le niveau (`BLANC_NIVEAU_1` à `_3`).
 * - CG-54 (CB-N02) : la couleur ne va qu'à trois lieux : l'ouverture d'un chapitre, le sommet du magazine, une respiration (au plus
 *   `RESPIRATION_PHOTOS_MAX` photos après une double chargée). Une page pleine (photo à 90 %) n'en veut pas.
 * - CG-55 (CB-N03, CB-N04) : après une double forte (ouverture, pleine page, fond), `SIMPLES_APRES_FORTE` doubles sans fond (une au
 *   niveau 3 ; le sommet passe toujours) ; jamais deux doubles à fond de suite.
 * - CG-56 (CB-N10) : le fond vient des 157 accords du catalogue (`accords.ts`), choisi d'après les palettes des photos de LA double (un
 *   clair plus lumineux que `FOND_CLAIR_L_MAX` ne se voit pas sur le papier : écarté) ;
 *   l'accord au clair beige et au profond bleu gagne `BONUS_BLEU_BEIGE` ; le fond est le clair de l'accord.
 * - CG-57 (CB-N06, M-07) : une page presque vide (sous `PAGE_VIDE_OCCUPEE_MAX`) garde TOUJOURS un fond, hors rythme et hors budget : M-07
 *   en fait une faute dure, il prime sur le « en dernier » du coloriste (constat du 03/12 : la passe retirait le fond posé par la pose et
 *   créait la faute). Ses voisines s'effacent (B-VOISIN). Ce que la passe ne sait pas faire est dit : elle n'essaie pas d'autre gabarit (la pose l'a fait), et la
 *   reprise d'une photo de la réserve est CG-35 (réglage `geometrie`), jouée avant elle.
 *
 * Chaque page intérieure reçoit un CODE de raison de la liste fermée du coloriste (F-OUV, F-SOM, F-RESP, F-VIDE ; B-DEFAUT, B-FORTE,
 * B-VOISIN, B-BUDGET, B-PLEINE, B-DENSE) et sa phrase. Les doubles style restent hors du compositeur (`horsCompositeur`). Module pur.
 */

import { accordsNotes } from "../accords";
import { lchDeHex } from "../nuancier";
import { cadresDe, type Magazine, type Planche } from "../magazine";
import type { FondPlanche } from "../couleursLibres";
import type { Trame } from "./pose";
import type { PhotoCompo } from "./types";
import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";

const R = REGLAGES_MAGAZINE_AZ;
const PAGE_L = 210, PAGE_H = 297;

export type CodeFond = "F-OUV" | "F-SOM" | "F-RESP" | "F-VIDE";
export type CodeBlanc = "B-DEFAUT" | "B-FORTE" | "B-VOISIN" | "B-BUDGET" | "B-PLEINE" | "B-DENSE";
export type DecisionCouleur = { planche: number; cote: "gauche" | "droite"; code: CodeFond | CodeBlanc; phrase: string; regles: string[]; couleur?: string };

/** La part d'une page (gauche : x 0 à 210, droite : 210 à 420) que couvrent les photos et les textes écrits d'une planche (0 à 1). */
export function occupation(pl: Planche, page: "gauche" | "droite"): number {
  const x0 = page === "gauche" ? 0 : PAGE_L;
  let a = 0;
  for (const [cible, d] of (pl.mode === "double" ? [["double", pl.double]] : [["gauche", pl.gauche], ["droite", pl.droite]]) as ["double" | "gauche" | "droite", Planche["double"]][]) {
    if (!d) continue;
    let ip = 0, it = 0;
    for (const c of cadresDe(d, cible)) {
      const plein = c.role === "photo" ? !!d.photos[ip++]?.photoId : !!d.textes[it++]?.contenu.trim();
      if (!plein) continue;
      const l = Math.max(0, Math.min(c.x + c.l, x0 + PAGE_L) - Math.max(c.x, x0)), h = Math.max(0, Math.min(c.y + c.h, PAGE_H) - Math.max(c.y, 0));
      a += l * h;
    }
  }
  return Math.min(1, a / (PAGE_L * PAGE_H));
}

const idsDe = (pl: Planche): string[] => [pl.double, pl.gauche, pl.droite].flatMap((d) => d?.photos.map((x) => x.photoId).filter((x): x is string => !!x) ?? []);

/** CG-56 : le fond d'une double : le clair du meilleur accord du catalogue pour SES photos (bonus bleu-beige), avec la phrase. Null sans palette. */
export function fondDeLaDouble(palettes: readonly (readonly string[])[]): { hex: string; id: string; nom: string; bleuBeige: boolean } | null {
  if (!palettes.some((p) => p.length)) return null;
  const { accords } = accordsNotes(palettes);
  const bleuBeige = (a: (typeof accords)[number]) => {
    const c = lchDeHex(a.roles.clair), p = lchDeHex(a.roles.profond);
    return c.h >= 55 && c.h <= 105 && c.C <= 25 && p.h >= 215 && p.h <= 295 && p.C >= 8;
  };
  const best = accords.filter((a) => !a.fauxAmi && !a.heurt && lchDeHex(a.roles.clair).L <= R.FOND_CLAIR_L_MAX).map((a, rang) => ({ a, rang, n: a.note + (bleuBeige(a) ? R.BONUS_BLEU_BEIGE : 0) }))
    .sort((x, y) => y.n - x.n || x.rang - y.rang)[0];
  return best ? { hex: best.a.roles.clair, id: best.a.id, nom: best.a.nom, bleuBeige: bleuBeige(best.a) } : null;
}

/**
 * CG-53 à CG-57 : le budget de couleur d'un magazine posé. Rend les planches (copies pour celles qui changent : un fond posé, retiré ou
 * remplacé), une décision par page intérieure (code et phrase) et le bilan. La page 1 et la dernière page ne sont pas comptées (CB-N01 :
 * pages intérieures) et ne changent pas.
 */
export function budgetDeCouleur(m: Magazine, trame: Trame, photos: readonly PhotoCompo[], niveau: 1 | 2 | 3): { planches: Planche[]; decisions: DecisionCouleur[]; bilan: string } {
  const n = m.planches.length;
  const tP = [...(trame.planches ?? [])].sort((a, b) => a.n - b.n);
  const sommet = (trame as { sommet?: string | null }).sommet ?? null;
  const pal = new Map(photos.map((p) => [p.id, p.palette]));
  const blanc = niveau === 1 ? R.BLANC_NIVEAU_1 : niveau === 3 ? R.BLANC_NIVEAU_3 : R.BLANC_NIVEAU_2;
  const interieures = Array.from({ length: Math.max(0, n - 2) }, (_, k) => k + 1);
  const pagesTotal = interieures.length * 2;
  const budget = Math.floor((1 - blanc) * pagesTotal + 1e-9);
  const apresForte = niveau === 3 ? 1 : R.SIMPLES_APRES_FORTE;
  type Info = { i: number; ids: string[]; occ: { gauche: number; droite: number }; ouverture: boolean; sommet: boolean; forte: boolean; chargee: boolean };
  const infos: Info[] = interieures.map((i) => {
    const pl = m.planches[i], ids = idsDe(pl), occ = { gauche: occupation(pl, "gauche"), droite: occupation(pl, "droite") };
    const ouverture = tP[i]?.idee === "ouverture";
    const pleine = occ.gauche >= 0.9 || occ.droite >= 0.9;
    return { i, ids, occ, ouverture, sommet: !!sommet && ids.includes(sommet), forte: ouverture || pleine, chargee: ids.length >= R.CHARGEE_PHOTOS_MIN };
  });
  /* les vœux, par priorité : le sommet, les ouvertures, les respirations, puis les pages presque vides (CB-N06, en dernier) */
  type Voeu = { i: number; cote: "gauche" | "droite"; code: CodeFond; prio: number };
  const voeux: Voeu[] = [];
  const coteLibre = (x: Info): "gauche" | "droite" => (x.occ.gauche <= x.occ.droite ? "gauche" : "droite");
  for (const [k, x] of infos.entries()) {
    const c = coteLibre(x);
    if (x.occ[c] >= 0.9) continue;
    /* M-07 prime (faute dure) : une page presque vide garde TOUJOURS un fond, hors rythme et hors budget ; ses voisines s'effacent */
    if (x.occ[c] < R.PAGE_VIDE_OCCUPEE_MAX) voeux.push({ i: x.i, cote: c, code: "F-VIDE", prio: -1 });
    else if (x.sommet) voeux.push({ i: x.i, cote: c, code: "F-SOM", prio: 0 });
    else if (x.ouverture) voeux.push({ i: x.i, cote: c, code: "F-OUV", prio: 1 });
    else if (x.ids.length <= R.RESPIRATION_PHOTOS_MAX && infos[k - 1]?.chargee) voeux.push({ i: x.i, cote: c, code: "F-RESP", prio: 2 });
  }
  voeux.sort((a, b) => a.prio - b.prio || a.i - b.i);
  const pris = new Map<number, Voeu>();
  const refus = new Map<number, { code: CodeBlanc; phrase: string }>();
  const forteAvant = (i: number): number | null => { for (let j = i - 1; j >= Math.max(1, i - apresForte); j--) if (infos[j - 1]?.forte || pris.has(j)) return j; return null; };
  for (const v of voeux) {
    if (v.prio < 0) { pris.set(v.i, v); continue; }
    if (pris.has(v.i - 1) || pris.has(v.i + 1)) { refus.set(v.i, { code: "B-VOISIN", phrase: `la double ${pris.has(v.i - 1) ? v.i - 1 : v.i + 1} a déjà un fond (CB-N04 : jamais deux de suite)` }); continue; }
    const f = v.code === "F-SOM" ? null : forteAvant(v.i);
    if (f !== null) { refus.set(v.i, { code: "B-FORTE", phrase: `la double ${f} est forte : ${apresForte} double${apresForte > 1 ? "s" : ""} simple${apresForte > 1 ? "s" : ""} et blanche${apresForte > 1 ? "s" : ""} après elle (CB-N03)` }); continue; }
    if (pris.size >= budget) { refus.set(v.i, { code: "B-BUDGET", phrase: `le budget de couleur est atteint (${budget} page${budget > 1 ? "s" : ""} colorée${budget > 1 ? "s" : ""} au plus pour ${Math.round(blanc * 100)} % de blanc au niveau ${niveau})` }); continue; }
    pris.set(v.i, v);
  }
  /* les planches et les phrases */
  const planches = [...m.planches];
  const decisions: DecisionCouleur[] = [];
  const MOT: Record<CodeFond, string> = { "F-OUV": "ouverture du chapitre, il marque le début", "F-SOM": "sommet du magazine, la seule double colorée de ce type", "F-RESP": "respiration après une double chargée", "F-VIDE": "la page n'avait presque rien (la pose n'a trouvé aucun gabarit qui la remplisse, la réserve n'a rien donné) : un fond, toujours, hors rythme et hors budget (M-07 prime)" };
  const REGLE_F: Record<CodeFond, string[]> = { "F-OUV": ["CG-54", "CG-56"], "F-SOM": ["CG-54", "CG-56"], "F-RESP": ["CG-54", "CG-56"], "F-VIDE": ["CG-57", "CG-56"] };
  for (const x of infos) {
    const pl = m.planches[x.i];
    const v = pris.get(x.i);
    let fond: FondPlanche | undefined;
    let fondPhrase: DecisionCouleur | null = null;
    const gardee = v?.code === "F-VIDE" ? pl.fond?.[v.cote] : undefined;
    if (v && gardee) {
      /* M-07 : le fond que la pose a déjà posé sur la page vide (un rôle de l'accord retenu) est gardé tel quel */
      fond = { [v.cote]: gardee } as FondPlanche;
      fondPhrase = { planche: x.i, cote: v.cote, code: v.code, couleur: String(gardee), regles: REGLE_F[v.code], phrase: `Fond ${String(gardee)} (celui que la pose avait posé, gardé) : ${MOT[v.code]}.` };
    } else if (v) {
      const f = fondDeLaDouble(x.ids.map((id) => pal.get(id) ?? []));
      if (f) {
        fond = { [v.cote]: f.hex } as FondPlanche;
        fondPhrase = { planche: x.i, cote: v.cote, code: v.code, couleur: f.hex, regles: REGLE_F[v.code], phrase: `Fond ${f.hex} (le clair de l'accord ${f.id} « ${f.nom} », choisi sur les photos de la double${f.bleuBeige ? ", bleu et beige : le goût dit de Mathias" : ""}) : ${MOT[v.code]}.` };
      }
    }
    const avant = pl.fond;
    if (JSON.stringify(avant ?? null) !== JSON.stringify(fond ?? null)) {
      const { fond: _f, ...reste } = pl;
      void _f;
      planches[x.i] = fond ? { ...reste, fond } : reste;
    }
    for (const cote of ["gauche", "droite"] as const) {
      if (fondPhrase && fondPhrase.cote === cote) { decisions.push(fondPhrase); continue; }
      const r = refus.get(x.i);
      const dense = x.ids.length >= R.CHARGEE_PHOTOS_MIN;
      const code: CodeBlanc = x.occ[cote] >= 0.9 ? "B-PLEINE" : r && coteLibre(x) === cote ? r.code : dense ? "B-DENSE" : "B-DEFAUT";
      const phrase = code === "B-PLEINE" ? "la photo pleine page ne veut pas de fond" : code === "B-DENSE" ? `double chargée en photos (${x.ids.length})` : r && code === r.code ? r.phrase : "le papier est la couleur par défaut";
      decisions.push({ planche: x.i, cote, code, regles: code === "B-FORTE" || code === "B-VOISIN" ? ["CG-55"] : code === "B-BUDGET" ? ["CG-53"] : code === "B-PLEINE" ? ["CG-54"] : ["CG-53"], phrase: `Page blanche : ${phrase}.${avant?.[cote] && !fond?.[cote] ? ` (un fond ${avant[cote]} posé par la pose est retiré.)` : ""}` });
    }
  }
  const colorees = decisions.filter((d) => d.code.startsWith("F-")).length;
  const bilan = `${pagesTotal - colorees} pages blanches sur ${pagesTotal} intérieures (${Math.round((100 * (pagesTotal - colorees)) / Math.max(1, pagesTotal))} %, visé ${Math.round(blanc * 100)} % au niveau ${niveau}) ; ${colorees} fond(s) : ${[...pris.values()].map((v) => `${v.code} double ${v.i}`).join(", ") || "aucun"} ; ${voeux.length - pris.size} vœu(x) de couleur refusé(s)`;
  return { planches, decisions, bilan };
}
