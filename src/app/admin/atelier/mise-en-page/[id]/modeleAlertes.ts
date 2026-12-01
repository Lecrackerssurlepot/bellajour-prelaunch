/**
 * L'alerte « sujet caché » de la scène (01/12) : après un geste à la main (gabarit, miroir, cadre déplacé ou redimensionné, photo posée par-dessus
 * une autre, texte réglé), une photo dont le SUJET est recouvert par une autre photo ou par un texte porte une pastille discrète. Rien n'est
 * bloqué. Le jugement n'est PAS écrit ici : c'est `sujetCache` du moteur (CG-07, le même barème que la pose et le contrôle : un visage touché,
 * la zone importante couverte au-delà de `ZONE_CACHEE_MAX`, une case chaude de la carte de chaleur couverte). L'écran ne fait que ramener les
 * cadres dessus en fractions de la photo du dessous (comme la pose : `cadrage` du cadre), et dire le résultat en deux mots.
 *
 * Ce qui n'est PAS là, faute de fonction pure : « Sujet coupé » / « Visage coupé » par le recadrage. Le moteur ne l'expose pas, la mesure vit dans
 * la méthode privée `Poseur.evaluer` (zone perdue, visages coupés ou hors cadre). Voir le rapport.
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { CARTE_ABSENTE, sujetCache } from "@/lib/mise-en-page/compositeur/choixGabarit";
import type { CadrePhoto, CadrePlanche, Mesure } from "@/lib/mise-en-page/editeur";
import { empreinteCadre } from "@/lib/mise-en-page/reglagesGabarit";

export type AlerteSujet = { mot: "Sujet caché" | "Visage caché"; pourquoi: string };

type R = { x: number; y: number; l: number; h: number };
const inter = (a: R, b: R): R | null => {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), x2 = Math.min(a.x + a.l, b.x + b.l), y2 = Math.min(a.y + a.h, b.y + b.h);
  return x2 - x > 0 && y2 - y > 0 ? { x, y, l: x2 - x, h: y2 - y } : null;
};

/**
 * Les alertes de la planche, par `cible|index` de la photo. Ce qui est « dessus » = les cadres qui viennent APRÈS la photo dans l'ordre des
 * calques (l'ordre de l'export), les photos et les textes qui portent quelque chose (un libellé vide ne s'imprime pas).
 */
export function alertesSujet(cadres: readonly CadrePlanche[], mesures: Record<string, Mesure> | undefined): Map<string, AlerteSujet> {
  const out = new Map<string, AlerteSujet>();
  if (!mesures) return out;
  cadres.forEach((f, i) => {
    if (f.role !== "photo" || !f.photoId || f.indisponible) return;
    const m = mesures[f.photoId];
    if (!m) return;
    const photo: CadrePhoto = f;
    const cadre: R = { x: photo.x, y: photo.y, l: photo.l, h: photo.h };
    const dessus: R[] = [];
    for (const g of cadres.slice(i + 1)) {
      if (g.role === "photo" ? !g.photoId : !(g.contenu.trim() || g.parDefaut)) continue;
      const r = inter(empreinteCadre(g), cadre);
      if (r && r.l * r.h > 1) dessus.push(r);
    }
    if (!dessus.length) return;
    const c = photo.cadrage;
    const enFraction = (r: R): R => ({ x: (r.x - cadre.x - c.x) / c.l, y: (r.y - cadre.y - c.y) / c.h, l: r.l / c.l, h: r.h / c.h });
    const raison = sujetCache(m.chaleur, m.zone ?? null, m.visages ?? [], dessus.map(enFraction));
    /* une carte de chaleur absente ne prouve rien : le contrôle en fait un simple signal, l'écran se tait */
    if (!raison || CARTE_ABSENTE.test(raison)) return;
    out.set(`${photo.ref.cible}|${photo.ref.index}`, { mot: /un visage/.test(raison) ? "Visage caché" : "Sujet caché", pourquoi: `${raison.charAt(0).toUpperCase()}${raison.slice(1)} (CG-07)` });
  });
  return out;
}
