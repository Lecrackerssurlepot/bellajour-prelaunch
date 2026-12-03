/**
 * L'alerte « sujet caché » de la scène (01/12) : après un geste à la main (gabarit, miroir, cadre déplacé ou redimensionné, photo posée par-dessus
 * une autre, texte réglé), une photo dont le SUJET est recouvert par une autre photo ou par un texte porte une pastille discrète. Rien n'est
 * bloqué. Le jugement n'est PAS écrit ici : c'est `sujetCache` du moteur (CG-07, le même barème que la pose et le contrôle : un visage touché,
 * la zone importante couverte au-delà de `ZONE_CACHEE_MAX`, une case chaude de la carte de chaleur couverte). L'écran ne fait que ramener les
 * cadres dessus en fractions de la photo du dessous (comme la pose : `cadrage` du cadre), et dire le résultat en deux mots.
 *
 * « Visage coupé » / « Sujet coupé » (CADRE ou RECADRAGE) : la mesure est `bilanCadrage` du moteur (celle de `Poseur.evaluer`, CG-05 visage vu à
 * moins de 98 % de son air ou hors cadre, CG-06 zone importante entamée au-delà de `ZONE_ENTAMEE_MAX`). Une seule pastille par photo :
 * visage coupé, puis sujet caché, puis sujet coupé. Sans mesures de la photo, l'écran se tait.
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { CARTE_ABSENTE, REGLAGES_CHOIX, bilanCadrage, sujetCache } from "@/lib/mise-en-page/compositeur/choixGabarit";
import type { CadrePhoto, CadrePlanche, Mesure } from "@/lib/mise-en-page/editeur";
import { empreinteCadre } from "@/lib/mise-en-page/reglagesGabarit";
import { fractionVersPhoto } from "@/lib/mise-en-page/recadrage";

export type AlerteSujet = { mot: "Sujet caché" | "Visage caché" | "Visage coupé" | "Sujet coupé"; pourquoi: string };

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
    const cle = `${photo.ref.cible}|${photo.ref.index}`;
    const c = photo.cadrage;
    /* ce que le CADRE et le recadrage coupent : la fenêtre visible en fractions de la photo (comme `win` de la pose) */
    /* habillage (01/12 soir) : `cadrage` décrit l'image VUE ; tournée ou retournée, la fenêtre est ramenée dans la photo droite, celle des
       mesures (visages, zone, chaleur), sinon l'alerte regarderait le mauvais coin */
    const versPhoto = (r: R): R => fractionVersPhoto(r, photo.recadrage);
    const bilan = bilanCadrage(m.visages ?? [], m.zone ?? null, versPhoto({ x: -c.x / c.l, y: -c.y / c.h, l: cadre.l / c.l, h: cadre.h / c.h }));
    const coupe: AlerteSujet | null = bilan.visagesCoupes + bilan.visagesHors > 0
      ? { mot: "Visage coupé", pourquoi: `Un visage coupé à ${Math.round((1 - bilan.pireVu) * 100)} % par le cadre (CG-05)` }
      : null;
    const entame: AlerteSujet | null = bilan.zonePerdue > REGLAGES_CHOIX.ZONE_ENTAMEE_MAX
      ? { mot: "Sujet coupé", pourquoi: `Zone importante entamée à ${Math.round(bilan.zonePerdue * 100)} % (CG-06)` }
      : null;
    if (coupe) out.set(cle, coupe);
    const dessus: R[] = [];
    for (const g of cadres.slice(i + 1)) {
      if (g.role === "photo" ? !g.photoId : !(g.contenu.trim() || g.parDefaut)) continue;
      /* la même photo devant (un doublon VOULU : le fond flouté sous sa photo nette) ne cache pas son sujet, elle le montre */
      if (g.role === "photo" && g.photoId === photo.photoId) continue;
      const r = inter(empreinteCadre(g), cadre);
      if (r && r.l * r.h > 1) dessus.push(r);
    }
    if (!dessus.length) { if (!coupe && entame) out.set(cle, entame); return; }
    const enFraction = (r: R): R => versPhoto({ x: (r.x - cadre.x - c.x) / c.l, y: (r.y - cadre.y - c.y) / c.h, l: r.l / c.l, h: r.h / c.h });
    const raison = sujetCache(m.chaleur, m.zone ?? null, m.visages ?? [], dessus.map(enFraction));
    /* une carte de chaleur absente ne prouve rien : le contrôle en fait un simple signal, l'écran se tait */
    if (!raison || CARTE_ABSENTE.test(raison)) { if (!coupe && entame) out.set(cle, entame); return; }
    if (coupe) return;
    out.set(cle, { mot: /un visage/.test(raison) ? "Visage caché" : "Sujet caché", pourquoi: `${raison.charAt(0).toUpperCase()}${raison.slice(1)} (CG-07)` });
  });
  return out;
}
