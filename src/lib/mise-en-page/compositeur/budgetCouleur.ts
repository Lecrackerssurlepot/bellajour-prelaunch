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
import { contraste, ecartTeinte, estHex, lchDeHex } from "../nuancier";
import { cadresDe, type Magazine, type Planche } from "../magazine";
import { hexDeCouleur, type FondPlanche } from "../couleursLibres";
import { REGLAGES_ACCORDS_COULEUR } from "../accordsCouleurs";
import type { StyleMagazine } from "../style";
import type { Trame } from "./pose";
import type { PhotoCompo } from "./types";
import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";

const R = REGLAGES_MAGAZINE_AZ;
const PAGE_L = 210, PAGE_H = 297;

export type CodeFond = "F-OUV" | "F-SOM" | "F-RESP" | "F-VIDE";
export type CodeBlanc = "B-DEFAUT" | "B-FORTE" | "B-VOISIN" | "B-BUDGET" | "B-PLEINE" | "B-DENSE" | "B-CLAIR";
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

/** CG-74 : la page porte-t-elle un texte ÉCRIT (pas un repère « Titre », « Texte », « Légende ») ? */
function porteUnTexte(pl: Planche, page: "gauche" | "droite"): boolean {
  const x0 = page === "gauche" ? 0 : PAGE_L;
  for (const [cible, d] of (pl.mode === "double" ? [["double", pl.double]] : [["gauche", pl.gauche], ["droite", pl.droite]]) as ["double" | "gauche" | "droite", Planche["double"]][]) {
    if (!d) continue;
    let it = 0;
    for (const c of cadresDe(d, cible)) {
      if (c.role === "photo") continue;
      const t = d.textes[it++];
      if (!t?.contenu.trim() || /^(Titre|Texte|Légende)$/.test(t.contenu.trim())) continue;
      if (Math.min(c.x + c.l, x0 + PAGE_L) - Math.max(c.x, x0) > 0) return true;
    }
  }
  return false;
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

/** CG-74 (réglage `couleurUnique`) : l'accord RETENU du magazine, le seul plan de couleur. Ses hexas servent aux mesures ; on n'écrit que
 *  ses RÔLES (`aplatClair` = son clair, `aplatSourd` = son profond, `nuancierDeLAccord`) : un fond suit un changement de nuancier. */
export type AccordDuMagazine = { id: string; nom: string; clair: string; profond: string };
/** Le nom d'un rôle de fond dans une phrase. */
export const MOT_ROLE_FOND: Readonly<Record<"aplatClair" | "aplatSourd", string>> = { aplatClair: "clair", aplatSourd: "profond" };

/**
 * CG-75 : un fond ne se pose jamais à côté d'un ciel ou d'une mer de presque la même couleur (le faux ami, I-04 : on croirait une photo
 * manquante ou délavée). Une couleur LOURDE d'une photo de la double (ses `FOND_CIEL_RANGS` premières) dans la plage du ciel et de la mer,
 * à `FAUX_AMI[1]` degrés au plus du fond et à moins de `FAUX_AMI_DL` de clarté : la phrase du refus ; sinon null. Un fond neutre passe.
 */
export function fondContreCiel(fond: string, palettes: readonly (readonly string[])[]): string | null {
  if (!estHex(fond)) return null;
  const f = lchDeHex(fond), A = REGLAGES_ACCORDS_COULEUR;
  if (f.C < R.FOND_CIEL_C_MIN) return null;
  for (const pal of palettes) for (const c of pal.slice(0, R.FOND_CIEL_RANGS)) {
    if (!/^#[0-9a-fA-F]{6}$/.test(c)) continue;
    const x = lchDeHex(c.toLowerCase());
    if (x.C < R.FOND_CIEL_C_MIN || x.h < R.FOND_CIEL_H_MIN || x.h > R.FOND_CIEL_H_MAX) continue;
    const dh = ecartTeinte(f.h, x.h), dl = Math.abs(f.L - x.L);
    if (dh <= A.FAUX_AMI[1] && dl < A.FAUX_AMI_DL) return `presque la couleur d'un ciel ou d'une mer de la double (${c.toLowerCase()} : ${Math.round(dh)}° et ${Math.round(dl)} de clarté d'écart)`;
  }
  return null;
}

/**
 * CG-74, CG-75 : le RÔLE du fond d'une page, toujours pris dans l'accord retenu. Une page VIDE (M-07) prend le profond tant que le
 * magazine en a moins que sa part (`PROFOND_UNE_SUR`), sinon le clair ; si le clair ne se voit pas sur le papier (`FOND_CLAIR_L_MAX`) ou
 * touche un ciel (CG-75), elle garde le profond quand même (M-07 prime : jamais une page vide). Un LIEU de couleur (ouverture, sommet,
 * respiration) prend le clair ; s'il ne se voit pas ou touche un ciel, pas de fond (null) et la raison. Pur.
 */
export function roleDeFond(lieu: "vide" | "lieu", a: AccordDuMagazine, palettes: readonly (readonly string[])[], profondPermis: boolean): { role: "aplatClair" | "aplatSourd" | null; raison: string } {
  const de = `de l'accord ${a.id} « ${a.nom} »`;
  const clairVisible = lchDeHex(a.clair).L <= R.FOND_CLAIR_L_MAX;
  const ciel = fondContreCiel(a.clair, palettes);
  if (lieu === "vide" && profondPermis) return { role: "aplatSourd", raison: `le profond ${de} (${a.profond}) : la page n'a rien d'autre` };
  if (clairVisible && !ciel) return { role: "aplatClair", raison: `le clair ${de} (${a.clair})${lieu === "vide" ? ` : une double profonde sur ${R.PROFOND_UNE_SUR} au plus, déjà atteinte` : ""}` };
  const pourquoi = !clairVisible ? `son clair (${a.clair}) ne se distingue pas du papier` : `son clair serait ${ciel}`;
  if (lieu === "vide") return { role: "aplatSourd", raison: `le profond ${de} (${a.profond}) : ${pourquoi}, et une page vide garde toujours un fond (M-07 prime sur la part des profonds)` };
  return { role: null, raison: `pas de fond ${de} : ${pourquoi} (CG-75)` };
}

/**
 * CG-77 (réglage `couleurUnique`, L2) : la DERNIÈRE passe de couleur. Chaque texte écrit d'une page intérieure, hors photo, reprend une
 * couleur LISIBLE sur son fond DÉFINITIF (le rôle résolu par le style, sinon le papier) : un texte qui ne tient pas `TEXTE` (4,5:1), ou
 * `TITRE` (3:1) pour un titre, passe à l'encre sur un fond clair, au clair de l'accord (sinon au papier) sur un fond profond. Un texte posé
 * sur une photo garde la couleur que la pose lui a donnée (elle lit la photo). Rend les planches (copies pour celles qui changent) et une
 * phrase par texte changé. Sans style, rien. Pur.
 */
export function reteinterTextes(m: Magazine, style: StyleMagazine | null): { planches: Planche[]; phrases: { planche: number; phrase: string }[] } {
  if (!style) return { planches: m.planches, phrases: [] };
  const C = style.couleurs, A = REGLAGES_ACCORDS_COULEUR;
  const hexDe = (c: string | undefined): string => {
    if (c === undefined) return C.encre;
    if (estHex(c)) return c;
    const r = c === "blanc" ? "papier" : c === "noir" ? "nuit" : c === "aplat" ? "aplatSourd" : c;
    return (C as Record<string, string>)[r] ?? C.encre;
  };
  const phrases: { planche: number; phrase: string }[] = [];
  const planches = m.planches.map((pl, i) => {
    let change = false;
    const copie: Planche = { ...pl };
    const disp = (pl.mode === "double" ? [["double", pl.double]] : [["gauche", pl.gauche], ["droite", pl.droite]]) as ["double" | "gauche" | "droite", Planche["double"]][];
    for (const [cible, d] of disp) {
      if (!d) continue;
      const cadres = cadresDe(d, cible);
      const photos = (() => { let ip = 0; return cadres.filter((c) => c.role === "photo" && !!d.photos[ip++]?.photoId); })();
      let it = 0, textes: typeof d.textes | null = null;
      for (const c of cadres) {
        if (c.role === "photo") continue;
        const k = it++, t = d.textes[k];
        if (!t?.contenu.trim()) continue;
        const aire = Math.max(1e-9, c.l * c.h);
        if (photos.some((p) => Math.max(0, Math.min(p.x + p.l, c.x + c.l) - Math.max(p.x, c.x)) * Math.max(0, Math.min(p.y + p.h, c.y + c.h) - Math.max(p.y, c.y)) > 0.3 * aire)) continue;
        const page: "gauche" | "droite" = cible === "double" ? (c.x + c.l / 2 < 210 ? "gauche" : "droite") : cible;
        const fond = pl.fond?.[page];
        const fondHex = fond ? hexDeCouleur(fond, style) : C.papier;
        const titre = c.role === "titre" || !!c.geant;
        const seuil = titre ? A.TITRE : A.TEXTE;
        const avant = (t.couleur ?? c.couleur) as string | undefined;
        const k0 = contraste(hexDe(avant), fondHex);
        if (k0 >= seuil) continue;
        const essais = (contraste(C.encre, fondHex) >= seuil ? ["encre"] : ["aplatClair", "papier"]) as ("encre" | "aplatClair" | "papier")[];
        const pris = essais.find((r) => contraste(C[r], fondHex) >= seuil);
        const court = t.contenu.length > 40 ? `${t.contenu.slice(0, 39)}…` : t.contenu;
        const sur = fond ? `le fond ${fond}` : "le papier";
        if (!pris) { phrases.push({ planche: i, phrase: `Texte « ${court} » (page ${page}) : illisible sur ${sur} (${k0.toFixed(1)}:1) et aucune couleur du nuancier n'y tient ${seuil}:1 ; laissé, à reprendre (CG-77)` }); continue; }
        textes = textes ?? [...d.textes];
        textes[k] = { ...t, couleur: pris };
        phrases.push({ planche: i, phrase: `Texte « ${court} » (page ${page}) : ${avant ?? "encre"} se lisait à ${k0.toFixed(1)}:1 sur ${sur} (${seuil}:1 au moins) ; il passe en ${pris} (${contraste(C[pris], fondHex).toFixed(1)}:1) (CG-77)` });
      }
      if (textes) { copie[cible] = { ...d, textes }; change = true; }
    }
    return change ? copie : pl;
  });
  return { planches: phrases.length ? planches : m.planches, phrases };
}

/**
 * CG-53 à CG-57 : le budget de couleur d'un magazine posé. Rend les planches (copies pour celles qui changent : un fond posé, retiré ou
 * remplacé), une décision par page intérieure (code et phrase) et le bilan. La page 1 et la dernière page ne sont pas comptées (CB-N01 :
 * pages intérieures) et ne changent pas.
 */
export function budgetDeCouleur(m: Magazine, trame: Trame, photos: readonly PhotoCompo[], niveau: 1 | 2 | 3, accord: AccordDuMagazine | null = null, lesDeuxCotes = false, jamaisDerrierePetites = false): { planches: Planche[]; decisions: DecisionCouleur[]; bilan: string } {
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
  const autreCote = new Map<number, Voeu>();
  const coteLibre = (x: Info): "gauche" | "droite" => (x.occ.gauche <= x.occ.droite ? "gauche" : "droite");
  for (const [k, x] of infos.entries()) {
    const c = coteLibre(x);
    if (x.occ[c] >= 0.9) continue;
    /* M-07 prime (faute dure) : une page presque vide garde TOUJOURS un fond, hors rythme et hors budget ; ses voisines s'effacent */
    /* CG-74 (réglage `couleurUnique`) : la page vide est celle de M-07, SANS texte écrit ; une page qui porte un texte reste au papier (le
       coloriste, c3 : « le texte du chapitre sur papier, un blanc voulu ») sauf si c'est un lieu de couleur */
    if (x.occ[c] < R.PAGE_VIDE_OCCUPEE_MAX && !(accord && porteUnTexte(m.planches[x.i], c))) {
      voeux.push({ i: x.i, cote: c, code: "F-VIDE", prio: -1 });
      /* CG-78 (réglage `pasDePageVide`, coloriste c) : les DEUX pages d'une double peuvent être presque vides ; chacune garde son fond */
      const o = c === "gauche" ? "droite" : "gauche";
      /* CG-108 (réglage `agrandirAvantFond`) : jamais un fond sur les deux pages d'une double derrière de petites photos */
      if (lesDeuxCotes && x.occ[o] < R.PAGE_VIDE_OCCUPEE_MAX && !(accord && porteUnTexte(m.planches[x.i], o)) && !(jamaisDerrierePetites && x.occ[o] > 0 && x.occ[c] > 0)) autreCote.set(x.i, { i: x.i, cote: o, code: "F-VIDE", prio: -1 });
    } else if (x.sommet) voeux.push({ i: x.i, cote: c, code: "F-SOM", prio: 0 });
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
    /* CG-75 (réglage `couleurUnique`) : un lieu de couleur dont le clair de l'accord touche un ciel, ou ne se voit pas : la page reste blanche */
    if (accord) {
      const r = roleDeFond("lieu", accord, (infos[v.i - 1]?.ids ?? []).map((id) => pal.get(id) ?? []), false);
      if (!r.role) { refus.set(v.i, { code: "B-CLAIR", phrase: r.raison }); continue; }
    }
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
  /* CG-74 (réglage `couleurUnique`) : une double profonde sur `PROFOND_UNE_SUR` au plus (CB-N08) ; la page vide passe d'abord */
  const profondsMax = Math.max(1, Math.floor(interieures.length / R.PROFOND_UNE_SUR));
  let profonds = 0;
  for (const x of infos) {
    const pl = m.planches[x.i];
    let fond: FondPlanche | undefined;
    const fondPhrases: DecisionCouleur[] = [];
    for (const v of [pris.get(x.i), pris.has(x.i) ? autreCote.get(x.i) : undefined]) {
    if (!v) continue;
    let fondPhrase: DecisionCouleur | null = null;
    const gardee = v?.code === "F-VIDE" ? pl.fond?.[v.cote] : undefined;
    if (v && accord) {
      /* CG-74 : un seul plan de couleur : le fond est un RÔLE de l'accord retenu, jamais une teinte de photo ni un autre accord */
      const r = roleDeFond(v.code === "F-VIDE" ? "vide" : "lieu", accord, x.ids.map((id) => pal.get(id) ?? []), profonds < profondsMax);
      if (r.role) {
        if (r.role === "aplatSourd") profonds++;
        fond = { ...fond, [v.cote]: r.role } as FondPlanche;
        const etait = gardee && gardee !== r.role ? ` ; le fond ${String(gardee)} que la pose avait posé est remplacé` : gardee ? " ; celui que la pose avait posé" : "";
        fondPhrase = { planche: x.i, cote: v.cote, code: v.code, couleur: r.role, regles: [...REGLE_F[v.code].filter((g) => g !== "CG-56"), "CG-74"], phrase: `Fond ${MOT_ROLE_FOND[r.role]} (${r.role}), ${r.raison}${etait} : ${MOT[v.code]}.` };
      }
    } else if (v && gardee) {
      /* M-07 : le fond que la pose a déjà posé sur la page vide est gardé tel quel (sans `couleurUnique`, c'est souvent la teinte de la photo, pas un rôle de l'accord) */
      fond = { ...fond, [v.cote]: gardee } as FondPlanche;
      fondPhrase = { planche: x.i, cote: v.cote, code: v.code, couleur: String(gardee), regles: REGLE_F[v.code], phrase: `Fond ${String(gardee)} (celui que la pose avait posé, gardé) : ${MOT[v.code]}.` };
    } else if (v) {
      const f = fondDeLaDouble(x.ids.map((id) => pal.get(id) ?? []));
      if (f) {
        fond = { ...fond, [v.cote]: f.hex } as FondPlanche;
        fondPhrase = { planche: x.i, cote: v.cote, code: v.code, couleur: f.hex, regles: REGLE_F[v.code], phrase: `Fond ${f.hex} (le clair de l'accord ${f.id} « ${f.nom} », choisi sur les photos de la double${f.bleuBeige ? ", bleu et beige : le goût dit de Mathias" : ""}) : ${MOT[v.code]}.` };
      }
    }
    if (fondPhrase) fondPhrases.push(fondPhrase);
    }
    const avant = pl.fond;
    if (JSON.stringify(avant ?? null) !== JSON.stringify(fond ?? null)) {
      const { fond: _f, ...reste } = pl;
      void _f;
      planches[x.i] = fond ? { ...reste, fond } : reste;
    }
    for (const cote of ["gauche", "droite"] as const) {
      const fp = fondPhrases.find((y) => y.cote === cote);
      if (fp) { decisions.push(fp); continue; }
      const r = refus.get(x.i);
      const dense = x.ids.length >= R.CHARGEE_PHOTOS_MIN;
      const code: CodeBlanc = x.occ[cote] >= 0.9 ? "B-PLEINE" : r && coteLibre(x) === cote ? r.code : dense ? "B-DENSE" : "B-DEFAUT";
      const phrase = code === "B-PLEINE" ? "la photo pleine page ne veut pas de fond" : code === "B-DENSE" ? `double chargée en photos (${x.ids.length})` : r && code === r.code ? r.phrase : "le papier est la couleur par défaut";
      decisions.push({ planche: x.i, cote, code, regles: code === "B-CLAIR" ? ["CG-75"] : code === "B-FORTE" || code === "B-VOISIN" ? ["CG-55"] : code === "B-BUDGET" ? ["CG-53"] : code === "B-PLEINE" ? ["CG-54"] : ["CG-53"], phrase: `Page blanche : ${phrase}.${avant?.[cote] && !fond?.[cote] ? ` (un fond ${avant[cote]} posé par la pose est retiré.)` : ""}` });
    }
  }
  const colorees = decisions.filter((d) => d.code.startsWith("F-")).length;
  const bilan = `${pagesTotal - colorees} pages blanches sur ${pagesTotal} intérieures (${Math.round((100 * (pagesTotal - colorees)) / Math.max(1, pagesTotal))} %, visé ${Math.round(blanc * 100)} % au niveau ${niveau}) ; ${colorees} fond(s) : ${[...pris.values()].map((v) => `${v.code} double ${v.i}`).join(", ") || "aucun"} ; ${voeux.length - pris.size} vœu(x) de couleur refusé(s)`;
  return { planches, decisions, bilan };
}
