/**
 * L'EMPREINTE d'une composition (01/12/2026) : ce qui doit être identique quand deux chemins composent le même dossier (le chemin de
 * l'éditeur, `entreeDepuisEditeur`, et celui du banc, `compositeur-rejeu.ts`) : chaque planche (gabarits, photos par NOM, recadrages,
 * textes), la sélection, les fautes. Lue par `projet-vers-banc.ts --verifier` et `compositeur-rejeu.ts --preuve`.
 */

import type { ResultatCompo } from "@/lib/mise-en-page/compositeur";

type J = Record<string, unknown>;
/** Le nom sans dossier ni extension, en minuscules. */
export const souche = (nom: string) => (nom.trim().split(/[\\/]/).pop() ?? "").replace(/\.[^.]+$/, "").normalize("NFC").toLowerCase();

/** Ce qui doit être identique entre deux chemins : chaque planche (gabarits, photos par NOM, recadrages, textes), la sélection, les fautes. */
export function empreinteDe(r: ResultatCompo, nomDe: (id: string) => string): J {
  return {
    pages: r.pages, compte: r.selection.compte, fautes: r.controle.fautes.map((x) => `${x.faute} · ${x.ou}`), signaux: r.controle.signaux.length,
    planches: r.jet.magazine.planches.map((p) => [p.double, p.gauche, p.droite].map((d) => d ? `${d.templateId}:${d.photos.map((a) => (a.photoId ? `${souche(nomDe(a.photoId))}@${a.recadrage.zoom.toFixed(3)},${a.recadrage.dx.toFixed(2)},${a.recadrage.dy.toFixed(2)}` : "-")).join("+")}:${d.textes.map((t) => t.contenu).join("|")}` : "").join(" / ")),
    couverture: r.jet.magazine.couverture ? `${r.jet.magazine.couverture.templateId}:${r.jet.magazine.couverture.photos.map((a) => (a.photoId ? souche(nomDe(a.photoId)) : "-")).join("+")}` : null,
    etats: Object.fromEntries(r.selection.photos.map((p) => [souche(nomDe(p.id)), `${p.etat}:${p.detail ?? ""}`]).sort()),
  };
}

