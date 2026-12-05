/**
 * Le harnais des DOUBLES STYLE (02/12, styles.ts), appelé par verif-atelier.ts.
 *   1. le catalogue : trente-trois doubles aux ids stables ST-01 à ST-33, d'origine « style », relues par `templateParId`, à la suite des dessinés ;
 *   2. la couleur : rien que des RÔLES du nuancier (aucun alias, aucune teinte), et jamais un aplat qui tient lieu de fond de page
 *      (T-209 : un fond uni se pose par `Template.fond`, en couleur libre) ; l'inversion (un texte sur le profond prend le clair) ;
 *   3. la géométrie : décors dans la boîte du fond perdu, textes à 10 mm du bord rogné et du pli (R185) ;
 *   4. le classement : une double style n'est JAMAIS proposée d'office, elle reste au tiroir ; rien d'avant ne bouge.
 * Sans base, sans réseau, sans écriture.
 */

import * as O from "@/lib/mise-en-page/editeur";
import { TEMPLATES_DESSINES, templateParId, type PhotoRef } from "@/lib/mise-en-page/magazine";
import { TEMPLATES_STYLES } from "@/lib/mise-en-page/styles";
import { fondPropose } from "@/lib/mise-en-page/signatures";
import { FOND_PERDU, PAGE_H, PAGE_L, PLANCHE_L } from "@/lib/mise-en-page/geometrie";
import { ROLES_COULEUR, type RoleCouleur } from "@/lib/mise-en-page/nuancier";
import { MALUS_STYLE } from "@/lib/mise-en-page/editeur/outils";
import { horsCompositeur } from "@/lib/mise-en-page/compositeur/pose";
import { cheminValide, clipDeChemin } from "@/lib/mise-en-page/formes";
import { construireIdml } from "@/lib/mise-en-page/idml";
import { planPdf } from "@/lib/mise-en-page/pdf";
import type { Magazine } from "@/lib/mise-en-page/magazine";
import { COULEURS_ORIGINE } from "@/lib/mise-en-page/style";

type Rapporter = (nom: string, reussi: boolean) => void;
const estRole = (v: unknown): v is RoleCouleur => (ROLES_COULEUR as readonly string[]).includes(v as string);

export async function verifierMepStyles(ok: Rapporter, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, doubles style (02/12) : demi-page, bandeau, damier, rayures… des fonds qui ne sont pas que des aplats —");
  const ids = TEMPLATES_STYLES.map((t) => t.id);

  ok(`styles : ${ids.length} doubles aux ids stables ST-01 à ST-33, uniques, d'origine « style », relues par templateParId, à la suite des autres dessinés`,
    ids.length === 33 && ids.every((id, i) => id === `ST-${String(i + 1).padStart(2, "0")}`) && new Set(ids).size === 33
      && TEMPLATES_STYLES.every((t) => t.portee === "double" && t.origine === "style" && t.attribut === "original" && templateParId(t.id) === t)
      && TEMPLATES_DESSINES.slice(-33).every((t, i) => t === TEMPLATES_STYLES[i]));
  ok("styles : le compte des photos et la signature sont ceux des cadres ; une à deux photos, un titre dans chacune",
    TEMPLATES_STYLES.every((t) => t.nbPhotos === t.cadres.filter((c) => c.role === "photo").length && t.nbPhotos >= 1 && t.nbPhotos <= 2 && t.cadres.some((c) => c.role === "titre")));

  ok("styles : rien que des RÔLES du nuancier (décor, fond proposé, couleur des textes) : ni alias (aplat, noir, blanc), ni teinte",
    TEMPLATES_STYLES.every((t) => (t.decor ?? []).every((a) => estRole(a.teinte)) && Object.values(t.fond ?? {}).every(estRole)
      && t.cadres.every((c) => c.couleur === undefined || estRole(c.couleur))));
  ok("styles (T-209) : aucun aplat ne tient lieu de FOND de page (aucun ne couvre une page entière) : le fond uni passe par `Template.fond`",
    TEMPLATES_STYLES.every((t) => (t.decor ?? []).every((a) => !(a.l >= PAGE_L && a.h >= PAGE_H)))
      && ["ST-01", "ST-02", "ST-09"].every((id) => { const t = templateParId(id)!; return !t.decor && !!fondPropose(t, "double"); }));
  ok("styles : chaque double porte un motif (un décor) ou un fond proposé, jamais rien",
    TEMPLATES_STYLES.every((t) => (t.decor?.length ?? 0) > 0 || !!t.fond));
  const demi = templateParId("ST-01")!;
  ok("styles (E-08) : la demi-page pose le profond à gauche et le clair à droite ; le texte de gauche prend le clair, le titre de droite le profond ; le miroir échange les côtés",
    JSON.stringify(fondPropose(demi, "double")) === JSON.stringify({ gauche: "aplatSourd", droite: "aplatClair" })
      && JSON.stringify(fondPropose(demi, "double", true)) === JSON.stringify({ gauche: "aplatClair", droite: "aplatSourd" })
      && demi.cadres.filter((c) => c.role !== "photo").every((c) => (c.x + c.l <= PAGE_L ? c.couleur === "aplatClair" : c.couleur === "aplatSourd")));

  ok("styles, les FORMES (02/12) : un filet est un rectangle de 1,2 mm au plus épais, un cadre en a quatre ; la gélule et le médaillon sont des photos aux coins arrondis (rayon = la moitié du petit côté)",
    ["ST-10", "ST-11", "ST-12", "ST-13"].every((id) => (templateParId(id)!.decor ?? []).every((a) => Math.min(a.l, a.h) <= 1.2 + 1e-9))
      && templateParId("ST-11")!.decor!.length === 4 && templateParId("ST-12")!.decor!.length === 8
      && ["ST-14", "ST-15"].every((id) => { const c = templateParId(id)!.cadres[0]; return c.role === "photo" && c.rayon === Math.min(c.l, c.h) / 2; })
      && TEMPLATES_STYLES.slice(0, 9).every((t) => t.cadres.every((c) => c.rayon === undefined)));

  const cotes = (id: string): number[] => (templateParId(id)!.decor ?? []).map((a) => Math.round(Math.min(a.l, a.h) * 10) / 10);
  ok("styles, les MOTIFS (03/12) : quadrillage, vichy, barres décalées, carrés semés, croix, escalier, rien que des rectangles répétés sur la page gauche ; le vichy croise ses bandes du clair dans le profond",
    ["ST-16", "ST-17", "ST-18", "ST-19", "ST-20", "ST-21"].every((id) => { const t = templateParId(id)!; return t.nbPhotos === 1 && (t.decor ?? []).filter((a) => a.teinte !== "papier").length >= 5 && (t.decor ?? []).every((a) => a.x + a.l <= PAGE_L + 1); })
      && templateParId("ST-17")!.decor!.filter((a) => a.teinte === "aplatSourd").length === 35 && templateParId("ST-17")!.decor!.filter((a) => a.teinte === "aplatClair").length === 12
      && templateParId("ST-20")!.decor!.length === 30 && cotes("ST-19").every((c) => c === 12) && new Set(templateParId("ST-18")!.decor!.map((a) => a.teinte)).size === 2);

  ok("styles, les motifs des ÉPINGLES (03/12, pin 33 à 50) : écossais, briques, bordure damier, rayures décalées, patchwork, liteau, store, rien que des rectangles ; la bordure damier fait le tour de la page droite sans toucher la photo",
    ["ST-22", "ST-23", "ST-24", "ST-25", "ST-26", "ST-27", "ST-28"].every((id) => { const t = templateParId(id)!; return t.nbPhotos === 1 && (t.decor ?? []).filter((a) => a.teinte !== "papier").length >= 6; })
      && templateParId("ST-22")!.decor!.filter((a) => a.teinte === "aplatClair").length === 35
      && (() => { const t = templateParId("ST-24")!, ph = t.cadres[0]; return (t.decor ?? []).every((a) => a.x >= PAGE_L && (a.x + a.l <= ph.x || a.x >= ph.x + ph.l || a.y + a.h <= ph.y || a.y >= ph.y + ph.h)); })());

  ok("audit 03/12 : un aplat qui touche la coupe de gauche ou de droite va jusqu'au fond perdu (Store, Demi-cercles, Losanges ; plus de liseré blanc)",
    TEMPLATES_STYLES.every((t) => (t.decor ?? []).every((a) => !(Math.abs(a.x) < 0.01 || Math.abs(a.x + a.l - 2 * PAGE_L) < 0.01) || a.chemin !== undefined))
      && ["ST-30", "ST-32"].every((id) => (templateParId(id)!.decor ?? []).some((a) => a.x === -FOND_PERDU && a.chemin !== undefined)));
  /* 03/12 : les motifs à FORMES (pin 37, 43, 45, 49, 50), essai Affinity FIDÈLE du 03/12 (D28, DECISIONS.md) */
  const FORMES = ["ST-29", "ST-30", "ST-31", "ST-32", "ST-33"];
  ok("styles, les FORMES (03/12) : pois, demi-cercles, vagues, losanges, diagonales ; chaque aplat du motif a un chemin bien formé, aucun ne passe le pli ; aucune double d'avant ST-29 n'a de chemin",
    FORMES.every((id) => { const d = (templateParId(id)!.decor ?? []).filter((a) => a.teinte !== "papier"); return d.length >= 6 && d.every((a) => !!a.chemin && cheminValide(a.chemin) && a.x + a.l <= PAGE_L + 1e-9); })
      && TEMPLATES_STYLES.slice(0, 28).every((t) => (t.decor ?? []).every((a) => a.chemin === undefined))
      && templateParId("ST-29")!.decor!.length === 26 && templateParId("ST-30")!.decor!.length === 16 && templateParId("ST-31")!.decor!.filter((a) => !!a.chemin).length === 6
      && templateParId("ST-32")!.decor!.length === 22 && templateParId("ST-33")!.decor!.filter((a) => !!a.chemin).length === 17);
  ok("styles, les FORMES : le clip-path de l'écran est un polygon en pourcentages de la boîte (un pois : 48 points)",
    /^polygon\(/.test(clipDeChemin(templateParId("ST-29")!.decor![0].chemin!)) && clipDeChemin(templateParId("ST-29")!.decor![0].chemin!).split(",").length === 48);
  const sansPhoto = (id: string, miroir: boolean) => {
    const t = templateParId(id)!;
    return { templateId: id, photos: t.cadres.filter((c) => c.role === "photo").map(() => ({ photoId: null, recadrage: { zoom: 1, dx: 0, dy: 0 } })),
      textes: t.cadres.filter((c) => c.role !== "photo").map(() => ({ contenu: "x", taille: 11, gras: false })), ...(miroir ? { miroir: true as const } : {}) };
  };
  const magFormes: Magazine = { version: 1, id: "f", titre: "f", creeLe: "x", modifieLe: "x", style: { paire: "T-01", couleurs: { ...COULEURS_ORIGINE } }, planches: [
    { id: "pl-1", mode: "pages", double: null, gauche: null, droite: null },
    { id: "pl-2", mode: "double", gauche: null, droite: null, double: sansPhoto("ST-29", false) },
    { id: "pl-3", mode: "double", gauche: null, droite: null, double: sansPhoto("ST-33", true) },
  ] };
  const spreads = construireIdml(magFormes, new Map(), { liens: { mode: "relatif" } }).filter((f) => /^Spreads\//.test(f.chemin)).map((f) => f.contenu);
  const nPoly = (x: string) => (x.match(/<Polygon /g) ?? []).length;
  ok("styles, les FORMES à l'export IDML : un Polygon par aplat à chemin (26 pois, 17 diagonales), porté par le calque, sans contour ; la double en miroir pose ses bandes sur la page droite",
    nPoly(spreads[1] ?? "") === 26 && nPoly(spreads[2] ?? "") === 17 && /<Polygon [^>]*ItemLayer="[^"]+"[^>]*StrokeWeight="0"/.test(spreads[1] ?? "")
      && (spreads[2] ?? "").split("<Polygon ").slice(1).every((p) => [...p.split("</Polygon>")[0].matchAll(/Anchor="(-?[\d.]+) /g)].every((m) => Number(m[1]) >= -1e-6)));
  const plan = planPdf(magFormes);
  ok("styles, les FORMES au PDF : le plan porte le chemin de chaque forme (26 pois sur la première double)",
    JSON.stringify(plan).split('"chemin"').length - 1 >= 26 + 17);

  const FP = FOND_PERDU;
  ok("styles : chaque décor tient dans la boîte du fond perdu, sans rectangle vide ; un motif a 72 rectangles au plus (l'écossais)",
    TEMPLATES_STYLES.every((t) => (t.decor ?? []).every((a) => a.l > 0 && a.h > 0 && a.x >= -FP && a.y >= -FP && a.x + a.l <= PLANCHE_L + FP + 1e-9 && a.y + a.h <= PAGE_H + FP + 1e-9) && (t.decor?.length ?? 0) <= 72));
  const fautes: string[] = [];
  for (const t of TEMPLATES_STYLES) for (const c of t.cadres) {
    if (c.role === "photo") continue;
    const dehors = c.x < 10 || c.y < 10 || c.x + c.l > PLANCHE_L - 10 || c.y + c.h > PAGE_H - 10;
    const pli = c.x < PAGE_L + 10 && c.x + c.l > PAGE_L - 10;
    if (dehors || pli) fautes.push(`${t.id}:${c.role}`);
  }
  ok(`styles (R185) : tout texte à 10 mm au moins du bord rogné et du pli${fautes.length ? ` (fautes : ${fautes.join(", ")})` : ""}`, fautes.length === 0);

  const refs = (os: string): PhotoRef[] => [...os].map((o, i) => ({ id: `p${i}`, nom: `p${i}`, l: o === "L" ? 3000 : 2000, h: o === "L" ? 2000 : 3000, date: null }));
  let jamaisEnTete = true, auTiroir = true;
  for (const os of ["P", "L", "PP", "PL", "LL"]) {
    const liste = O.gabaritsClasses("double", refs(os), null);
    const styles = liste.filter((x) => x.template.origine === "style");
    if (liste[0].template.origine === "style") jamaisEnTete = false;
    if (!styles.length) auTiroir = false;
    const premierStyle = liste.findIndex((x) => x.template.origine === "style");
    if (liste.slice(0, premierStyle).some((x) => x.template.origine === "genere" || x.template.origine === "grille") === false && liste.some((x) => x.template.origine === "epingle" && liste.indexOf(x) > premierStyle)) jamaisEnTete = false;
  }
  ok(`styles : jamais proposée d'office (MALUS_STYLE = ${MALUS_STYLE} : derrière tous les autres dessinés, pour une ou deux photos de toute orientation), mais toujours au tiroir`,
    jamaisEnTete && auTiroir && MALUS_STYLE >= 1);
  const sans = O.gabaritsClasses("double", refs("PL"), null).filter((x) => x.template.origine !== "style").map((x) => x.template.id).join();
  ok("styles : le classement des autres gabarits ne bouge pas (même ordre une fois les doubles style retirées de la liste)",
    sans.length > 0 && !sans.includes("ST-") && O.gabaritsClasses("double", refs("PL"), null).filter((x) => x.template.origine !== "style").every((x, i, l) => i === 0 || l[i - 1].note <= x.note + 1e-9));
  /* fusion du 03/12 avec les accords photos ↔ gabarits (C25) : le compositeur ne pose jamais une double style de lui-même */
  ok("styles : le compositeur ne les pose jamais d'office (`horsCompositeur` : les 33 doubles style et rien d'autre parmi les dessinés)",
    TEMPLATES_STYLES.length === 33 && TEMPLATES_STYLES.every(horsCompositeur) && TEMPLATES_DESSINES.filter(horsCompositeur).length === TEMPLATES_STYLES.length);
}
