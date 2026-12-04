/**
 * Le harnais des MOTIFS DE FOND (04/12, motifsFond.ts), appelé par verif-atelier.ts.
 *   1. le catalogue : treize motifs aux ids stables MF-01 à MF-13, chacun tient dans sa page (fond perdu extérieur, jamais le pli) ;
 *   2. la relecture : `Planche.motif` relu exactement par `contenuValide` (id connu, rôle du nuancier, côté permis) ;
 *   3. le geste : `poserMotif` pose, remplace, retire, choisit une couleur qui se lit sur le fond ; rien ne change sans raison ;
 *   4. l'export : un magazine sans motif garde son IDML ; avec, un objet par forme (Polygon) ou rectangle, au calque, et le PDF les porte.
 * Sans base, sans réseau, sans écriture.
 */

import { MOTIFS_FOND, aplatsDuMotif, aplatsMotifsPlanche, encreDuMotif, motifsValides } from "@/lib/mise-en-page/motifsFond";
import { cheminValide } from "@/lib/mise-en-page/formes";
import { FOND_PERDU, PAGE_H, PAGE_L, PLANCHE_L } from "@/lib/mise-en-page/geometrie";
import { contenuValide } from "@/lib/mise-en-page/sauvegarde";
import { construireIdml } from "@/lib/mise-en-page/idml";
import { planPdf } from "@/lib/mise-en-page/pdf";
import { colorerFond, poserMotif } from "@/lib/mise-en-page/editeur";
import { COULEURS_ORIGINE } from "@/lib/mise-en-page/style";
import type { Magazine } from "@/lib/mise-en-page/magazine";

type Rapporter = (nom: string, reussi: boolean) => void;
const FP = FOND_PERDU, E = 1e-6;

export async function verifierMepMotifs(ok: Rapporter, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, motifs de fond (04/12) : un motif posé sur une page, comme un fond de couleur —");
  const ids = MOTIFS_FOND.map((m) => m.id);
  ok(`motifs : ${ids.length} motifs aux ids stables MF-01 à MF-13, uniques, nommés`,
    ids.length === 13 && ids.every((id, i) => id === `MF-${String(i + 1).padStart(2, "0")}`) && MOTIFS_FOND.every((m) => m.nom.length > 0));

  const dans = (cote: "gauche" | "droite") => (a: { x: number; y: number; l: number; h: number }) => {
    const x0 = cote === "gauche" ? -FP : PAGE_L, x1 = cote === "gauche" ? PAGE_L : PLANCHE_L + FP;
    return a.l > 0 && a.h > 0 && a.x >= x0 - E && a.x + a.l <= x1 + E && a.y >= -FP - E && a.y + a.h <= PAGE_H + FP + E;
  };
  ok("motifs : sur chaque côté, de 6 à 150 formes, toutes dans la page et son fond perdu extérieur, jamais au-delà du pli ; chaque forme a un chemin bien formé",
    MOTIFS_FOND.every((m) => (["gauche", "droite"] as const).every((c) => {
      const a = aplatsDuMotif({ id: m.id, couleur: "aplatSourd" }, c);
      return a.length >= 6 && a.length <= 150 && a.every(dans(c)) && a.every((x) => x.teinte === "aplatSourd" && (x.chemin === undefined || cheminValide(x.chemin)));
    })));
  ok("motifs : le côté droit est le côté gauche décalé de 210 mm (hors fond perdu) ; un motif inconnu ne pose rien",
    aplatsDuMotif({ id: "MF-01", couleur: "accent" }, "droite").every((a, i) => Math.abs(a.x - PAGE_L - aplatsDuMotif({ id: "MF-01", couleur: "accent" }, "gauche")[i].x) < E)
      && aplatsDuMotif({ id: "MF-99", couleur: "accent" }, "gauche").length === 0);
  ok("motifs : une page seule ne lit que son côté",
    aplatsMotifsPlanche({ droite: { id: "MF-02", couleur: "accent" } }, "droite").length > 0
      && aplatsMotifsPlanche({ gauche: { id: "MF-02", couleur: "accent" } }, "droite").length === 0);

  ok("motifs : la relecture est exacte (id connu, rôle du nuancier, côtés gauche ou droite, rien d'autre ; la première page n'a pas de côté gauche)",
    motifsValides({ gauche: { id: "MF-03", couleur: "aplatSourd" } }) && motifsValides({ droite: { id: "MF-13", couleur: "accent" } }, "droite")
      && !motifsValides({}) && !motifsValides({ gauche: { id: "MF-00", couleur: "accent" } }) && !motifsValides({ gauche: { id: "MF-01", couleur: "#123456" } })
      && !motifsValides({ gauche: { id: "MF-01", couleur: "accent", x: 1 } }) && !motifsValides({ haut: { id: "MF-01", couleur: "accent" } })
      && !motifsValides({ gauche: { id: "MF-01", couleur: "accent" } }, "droite"));

  const base: Magazine = { version: 1, id: "m", titre: "t", creeLe: "2026-12-04T00:00:00.000Z", modifieLe: "2026-12-04T00:00:00.000Z", planches: [
    { id: "pl-1", mode: "pages", double: null, gauche: null, droite: null },
    { id: "pl-2", mode: "pages", double: null, gauche: null, droite: null },
  ] };
  const style = { paire: "T-01", couleurs: { ...COULEURS_ORIGINE } };
  const avec = poserMotif({ ...base, style }, "pl-2", "double", "MF-01", style);
  const p2 = avec.planches[1];
  ok("motifs : poserMotif sur une double pose les deux côtés, sauvegarde relue par contenuValide ; reposer le même ne change rien (même objet)",
    !!p2.motif?.gauche && !!p2.motif?.droite && p2.motif.gauche.id === "MF-01" && contenuValide(avec) && poserMotif(avec, "pl-2", "double", "MF-01", style) === avec);
  const sans = poserMotif(avec, "pl-2", "gauche", null, style);
  ok("motifs : retirer un côté garde l'autre ; retirer le dernier efface la clé (jamais `motif: {}`) ; un motif inconnu ou une planche inconnue ne change rien",
    !sans.planches[1].motif?.gauche && !!sans.planches[1].motif?.droite && !("motif" in poserMotif(sans, "pl-2", "droite", null, style).planches[1])
      && poserMotif(avec, "pl-2", "double", "MF-77", style) === avec && poserMotif(avec, "pl-9", "double", "MF-02", style) === avec);
  const premiere = poserMotif(base, "pl-1", "gauche", "MF-04", null);
  ok("motifs : sur la première planche (page droite seule), toute cible vise la page droite ; la sauvegarde refuse un côté gauche",
    !!premiere.planches[0].motif?.droite && !premiere.planches[0].motif?.gauche && contenuValide(premiere)
      && !contenuValide({ ...base, planches: [{ ...base.planches[0], motif: { gauche: { id: "MF-01", couleur: "accent" } } }, base.planches[1]] }));
  const c = { ...COULEURS_ORIGINE };
  ok("motifs : la couleur du motif se lit sur le fond : sur le papier, le rôle le plus contrasté ; sur l'aplat sourd, jamais l'aplat sourd",
    encreDuMotif(c.papier, c) !== "aplatClair" && encreDuMotif(c.aplatSourd, c) !== "aplatSourd"
      && poserMotif({ ...base, planches: [base.planches[0], { ...base.planches[1], fond: { gauche: "aplatSourd" } }] }, "pl-2", "gauche", "MF-02", null).planches[1].motif?.gauche?.couleur !== "aplatSourd");

  const surNuit = poserMotif({ ...base, style }, "pl-2", "gauche", "MF-02", style);
  const fonce = colorerFond(surNuit, "pl-2", "gauche", "aplatSourd");
  ok("motifs : le fond change sous un motif posé : sa couleur suit (jamais la couleur du nouveau fond)",
    !!surNuit.planches[1].motif?.gauche && fonce.planches[1].motif?.gauche?.couleur !== "aplatSourd" && contenuValide(fonce));

  const idmlDe = (m: Magazine) => construireIdml(m, new Map(), { liens: { mode: "relatif" } }).filter((f) => /^Spreads\//.test(f.chemin)).map((f) => f.contenu);
  const avant = idmlDe(base).join(), apres = idmlDe(avec);
  const nForme = aplatsMotifsPlanche(avec.planches[1].motif, null).filter((a) => !!a.chemin).length;
  ok(`motifs à l'export IDML : un magazine sans motif garde son IDML ; avec, un Polygon par forme (${nForme} pois), au calque, sans contour`,
    idmlDe(base).join() === avant && (apres[1].match(/<Polygon /g) ?? []).length === nForme && nForme > 0 && /<Polygon [^>]*ItemLayer="[^"]+"[^>]*StrokeWeight="0"/.test(apres[1]));
  ok("motifs au PDF : le plan porte chaque forme du motif avec son chemin",
    (JSON.stringify(planPdf(avec)[1]).split('"chemin"').length - 1) === nForme);
}
