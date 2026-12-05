/**
 * DES DOUBLES VARIÉES ET RYTHMÉES (03/12 soir, v3 lot B du « magazine de A à Z », CG-64 à CG-66), sous le réglage `rythme` de `ReglagesV2`,
 * allumé NULLE PART (seul `scripts/magazine-a-z.ts --v3` le joue). Source : le jugement de Mathias sur la v2 (« elles sont simples, c'est
 * souvent la même chose, des gabarits qui reviennent souvent, parce qu'il y a quand même souvent que 2 photos ») et la fiche du DA du 02/12
 * (DA-N01 à DA-N04), lus en règles GÉNÉRALES (M-01).
 *
 * - CG-64 : jamais la même FAMILLE de découpe deux fois dans une fenêtre de `FENETRE_VARIETE` doubles ; une double qui répète cède à une
 *   autre recette pour les MÊMES photos (même chronologie, S-073), si elle ne coûte pas plus de `VARIETE_COUT_MAX` de plus ; sinon la
 *   répétition reste, et la trace le dit.
 * - CG-65 : une double de deux photos sans paire ni pic coûte (`PEN_DEUX_PHOTOS`) : le banal se pose dense, l'exceptionnel large (DA-N04).
 * - CG-66 : le PIC de chaque chapitre (sa photo la mieux notée qui tient une pleine page ou la double) gagne à être seul sur sa double
 *   (`BONUS_PIC_SEUL`), et la double juste avant lui reste calme : deux photos au plus (`PEN_AVANT_PIC`, DA-N03).
 * Les coûts de CG-65 et CG-66 se lisent dans `decouperV2` (trame.ts) ; ce module porte les familles, les pics et la passe de variété.
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";
import type { PhotoPlanche } from "./pose";

const R = REGLAGES_MAGAZINE_AZ;

/** Ce que la passe de variété lit d'une recette (la `Spec` de trame.ts, sans l'importer : pas de cycle). */
export type SpecRythme = {
  idee: string; type: "double" | "pages"; photos?: PhotoPlanche[]; gauche?: { photos: PhotoPlanche[] }; droite?: { photos: PhotoPlanche[] };
};

/**
 * CG-64 : la FAMILLE de découpe d'une recette, ce que l'œil voit revenir : « une pleine page face à d'autres » (pleine et libre, pleine et
 * hautes, pleine et bandes), « deux pleines », « une photo seule », « une photo qui traverse », sinon l'idée elle-même suivie du nombre de
 * photos (deux grilles libres de 2 et de 5 photos ne se ressemblent pas).
 */
export function familleDeDecoupe(idee: string, n: number): string {
  if (idee === "pleine_et_libre" || idee === "pleine_et_hautes" || idee === "pleine_et_bandes") return "une pleine face à d'autres";
  if (idee === "deux_pleines") return "deux pleines";
  if (idee === "seule") return "une photo seule";
  if (idee === "double_paysage" || idee === "pano") return "une photo qui traverse";
  if (idee === "ouverture" || idee === "itineraire") return idee;
  return `${idee} · ${n}`;
}

/** Les photos d'une recette avec leur rôle. */
export const photosDeSpec = (s: SpecRythme): PhotoPlanche[] => [...(s.photos ?? []), ...(s.gauche?.photos ?? []), ...(s.droite?.photos ?? [])];

/**
 * CG-66 : le PIC d'un chapitre : sa photo la mieux notée parmi celles qui tiennent un grand cadre (`grande` : pleine page ou double) ; à note
 * égale, la première. Un chapitre sans photo qui tienne n'a pas de pic.
 */
export function picDuChapitre<X extends { id: string; s: number }>(seq: readonly X[], grande: (x: X) => boolean): X | null {
  let best: X | null = null;
  for (const x of seq) if (grande(x) && (!best || x.s > best.s)) best = x;
  return best;
}

/** CG-65 et CG-66 : le coût de rythme d'un groupe de photos au découpage (négatif = un gain). `paire` : le groupe porte une paire (N-50). */
export function coutDeRythme(g: readonly { id: string }[], suivante: { id: string } | null, pics: ReadonlySet<string>, paire: boolean): number {
  let c = 0;
  const avecPic = g.some((x) => pics.has(x.id));
  if (g.length === 2 && !paire && !avecPic) c += R.PEN_DEUX_PHOTOS;
  if (g.length === 1 && avecPic) c -= R.BONUS_PIC_SEUL;
  if (suivante && pics.has(suivante.id) && g.length > 2) c += R.PEN_AVANT_PIC;
  return c;
}

export type DoubleAVarier<S extends SpecRythme> = { planche: string; n: number; spec: S; cout: number; fixe?: boolean };

/**
 * CG-64 : la passe de VARIÉTÉ, dans l'ordre du magazine. Une double (non `fixe`) dont la famille est déjà parmi les `FENETRE_VARIETE − 1`
 * précédentes prend, parmi `alternatives(i)` (recettes pour les mêmes photos, avec leur coût), la moins chère d'une famille absente de la
 * fenêtre, si elle ne coûte pas plus de `VARIETE_COUT_MAX` de plus que la recette posée ET si toute photo posée en grand (pleine, double,
 * héros) le reste. Rend les recettes (copie) et une phrase par décision.
 */
export function varierLesDoubles<S extends SpecRythme>(liste: readonly DoubleAVarier<S>[], alternatives: (i: number) => readonly [number, S][]): { specs: S[]; phrases: string[]; repetitions: number } {
  const specs = liste.map((d) => d.spec);
  const phrases: string[] = [];
  const fams = liste.map((d) => familleDeDecoupe(d.spec.idee, d.n));
  let repetitions = 0;
  const grand = (r: string) => r === "pleine" || r === "double" || r === "heros";
  for (let i = 0; i < liste.length; i++) {
    const avant = new Set(fams.slice(Math.max(0, i - (R.FENETRE_VARIETE - 1)), i));
    if (!avant.has(fams[i])) continue;
    if (liste[i].fixe) { repetitions++; continue; }
    const grands = photosDeSpec(specs[i]).filter((p) => grand(String(p.role))).map((p) => p.id);
    const apres = new Set(fams.slice(i + 1, i + R.FENETRE_VARIETE));
    const cands = alternatives(i)
      .map(([c, s]) => ({ c, s, f: familleDeDecoupe(s.idee, liste[i].n) }))
      .filter((x) => !avant.has(x.f) && x.c - liste[i].cout <= R.VARIETE_COUT_MAX + 1e-9)
      .filter((x) => { const roles = new Map(photosDeSpec(x.s).map((p) => [p.id, String(p.role)])); return grands.every((id) => grand(roles.get(id) ?? "")); })
      .sort((a, b) => Number(apres.has(a.f)) - Number(apres.has(b.f)) || a.c - b.c || (a.f < b.f ? -1 : 1));
    const pris = cands[0];
    if (!pris) { repetitions++; phrases.push(`CG-64 : ${liste[i].planche} répète « ${fams[i]} » dans une fenêtre de ${R.FENETRE_VARIETE} doubles ; aucune autre forme pour ces ${liste[i].n} photos sous ${R.VARIETE_COUT_MAX} de coût en plus : la répétition reste`); continue; }
    phrases.push(`CG-64 : ${liste[i].planche} : « ${fams[i]} » revenait dans la fenêtre de ${R.FENETRE_VARIETE} doubles ; les mêmes ${liste[i].n} photos passent en « ${pris.f} » (${pris.s.idee}, coût ${(pris.c - liste[i].cout).toFixed(2).replace(".", ",")} de plus)`);
    specs[i] = pris.s;
    fams[i] = pris.f;
  }
  return { specs, phrases, repetitions };
}
