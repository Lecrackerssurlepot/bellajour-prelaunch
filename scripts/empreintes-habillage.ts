/**
 * Habillage (01/12 soir) : les EMPREINTES d'avant, relevées sur le commit 94618b1f (avant l'habillage) puis tenues par le harnais
 * (`verif-mep-habillage.ts`). Un magazine sans habillage doit sortir identique à l'octet : IDML, plan PDF, PDF écrit, `cadrer` et
 * `decoupe` sur une grille, la relecture de la sauvegarde. Ce fichier n'importe RIEN de l'habillage : il tourne tel quel sur l'ancien code.
 */

import { createHash } from "node:crypto";
import { construireIdml } from "@/lib/mise-en-page/idml";
import { planPdf, decoupe, ecrirePdf, type ObjetPdf } from "@/lib/mise-en-page/pdf";
import { cadrer } from "@/lib/mise-en-page/recadrage";
import { contenuValide } from "@/lib/mise-en-page/sauvegarde";
import { styleDePaire } from "@/lib/mise-en-page/style";
import { COULEURS_ORIGINE } from "@/lib/mise-en-page/nuancier";
import { templateParId, type Magazine } from "@/lib/mise-en-page/magazine";
import { PHOTOS_ETALON, magazineEtalon } from "./etalon-idml";

const h = (x: unknown) => createHash("sha256").update(typeof x === "string" ? x : JSON.stringify(x)).digest("hex").slice(0, 16);

/** L'étalon, plus : un style, des fonds, une double RETOUCHÉE (bords, coins, ombre, cadre tourné, couleur de texte). */
export function magazinesAvant(): Magazine[] {
  const e: Magazine = { ...magazineEtalon(), creeLe: "2026-11-12T10:00:00.000Z", modifieLe: "2026-11-12T10:00:00.000Z" };
  const style = styleDePaire("T-03", { ...COULEURS_ORIGINE, accent: "#a46849", aplatClair: "#f9d6c5", nuit: "#211d1a" })!;
  const t = templateParId("G-P2-a")!;
  const cadres = t.cadres.map((c, i) => (c.role === "photo" ? { ...c, ...(i === 0 ? { bord: 3, rayon: 4, ombre: true as const } : { bord: 1.5, rotation: 4 }) } : c));
  const retouche: Magazine = {
    ...e,
    planches: e.planches.map((p) => (p.id === "pl-3" ? { ...p, fond: { droite: "accent" }, droite: { ...p.droite!, cadres } } : p)),
  } as Magazine;
  return [e, { ...e, style } as Magazine, retouche, { ...retouche, style } as Magazine];
}

export async function empreintesAvant(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const ms = magazinesAvant();
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    /* la relecture de la sauvegarde, planche par planche (l'étalon garde exprès des planches que la sauvegarde refuse : la réponse compte, pas sa valeur) */
    out[`valide${i}`] = m.planches.map((p) => (contenuValide(JSON.parse(JSON.stringify({ ...m, planches: [p] }))) ? "1" : "0")).join("");
    out[`idml${i}`] = h(construireIdml(m, PHOTOS_ETALON, { liens: { mode: "absolu", dossier: "/x/etalon" } }));
    const plan = planPdf(m);
    out[`plan${i}`] = h(plan);
    const dec = plan.flatMap((p) => p.objets.filter((o): o is Extract<ObjetPdf, { type: "photo" }> => o.type === "photo")
      .filter((o) => o.photoId).map((o) => decoupe(PHOTOS_ETALON.get(o.photoId!)!, o.cadre, o.recadrage)));
    out[`decoupes${i}`] = h(dec);
    out[`pdf${i}`] = h(Buffer.from((await ecrirePdf(plan, new Map(), "t")).octets).toString("base64"));
  }
  const grille: unknown[] = [];
  for (const p of [{ l: 4000, h: 3000 }, { l: 3000, h: 4000 }, { l: 1200, h: 1200 }])
    for (const c of [{ l: 100, h: 70 }, { l: 60, h: 140 }, { l: 213, h: 303 }])
      for (const r of [{ zoom: 1, dx: 0, dy: 0 }, { zoom: 1.7, dx: 12, dy: -9 }, { zoom: 3, dx: -400, dy: 400 }]) grille.push(cadrer(p, c, r), decoupe(p, c, r));
  out.grille = h(grille);
  return out;
}

if (process.argv[1]?.endsWith("empreintes-habillage.ts")) void empreintesAvant().then((e) => console.log(JSON.stringify(e, null, 1)));
