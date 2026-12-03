/**
 * LE MAGAZINE DE A À Z (03/12/2026) : Madère recomposé EN ENTIER, couvertures comprises, avec toutes les clés du compositeur allumées
 * (recadrage v2.1, `place`, `geometrie`, `dossierClient`, la revue du DA, `niveauGraphique: 2`, le goût et les accords du banc A/B), et
 * pour chaque double le POURQUOI : gabarit et niveau, chaque photo et son rôle, le fond, chaque texte, les règles qui ont joué.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/magazine-a-z.ts [<dossier de sortie>] [--sans-images] [--largeur 1600]
 *
 * Sortie par défaut : `design-explorations/magazine-a-z-2026-12-03/` (HORS GIT : ce sont des photos de clients, jamais ailleurs) :
 * `00-couverture-active.jpg`, `01-couverture-proposee-….jpg`, `NN-page-1.jpg` … `NN-double-K.jpg` … `NN-derniere-page.jpg`,
 * `MAGAZINE.jpg` (planche contact, 4 par ligne), `POURQUOI.md`, `MANQUES.md`, `magazine.json` (le magazine et la trace).
 * Lit les bancs hors git (`banc-accords-mesures.ts`) ; ni base, ni réseau, AUCUN appel d'IA (les lectures déjà payées seulement).
 * Ce que le client a écrit dans /composer pour ce voyage (occasion, histoire) est recopié ici tel que Mathias l'a donné le 03/12 : le
 * dossier n'est pas lu en base. Son TITRE n'est pas connu (le nom du projet du banc n'est pas forcément le sien) : il n'est pas passé.
 */

import fs from "node:fs";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { composerAvecTrame, REGLAGES_V2_DEFAUT, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { ficheAvecDossier, lireDossierClient } from "@/lib/mise-en-page/compositeur/dossierClient";
import type { PlancheTrame, PhotoPlanche, TexteTrame } from "@/lib/mise-en-page/compositeur/pose";
import { avecLieuxParDefaut, pagesDe } from "@/lib/mise-en-page/editeur";
import { planPdf, planPdfCouverture, type PagePdf } from "@/lib/mise-en-page/pdf";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { paireParId } from "@/lib/mise-en-page/style";
import type { Couverture } from "@/lib/mise-en-page/couverture";
import { dosDeLaCouverture } from "@/app/admin/atelier/mise-en-page/[id]/dosCouverture";
import { BANCS_REJOUABLES, BASE_BANC_AB, REGLAGES_BANC, VARIANTES, mesurer } from "./banc-accords-mesures";
import { completerChaleur, entreeDuBanc, luminancesDuBanc, ouvrirBanc } from "./compositeur-banc";
import { gabaritVu, mesuresPlanche } from "./banc-ab-mesures";
import { rendrePageJpeg } from "./banc-ab-rendu";

const SORTIE_DEFAUT = "/Users/mathiasdurand/bellajour-prelaunch/design-explorations/magazine-a-z-2026-12-03";
/** Ce que le client a écrit (03/12, donné par Mathias) : occasion (les cases cochées) et histoire. */
const DOSSIER_MADERE = {
  occasion: "Un road trip · Un voyage · Un été · Voyage en amoureux",
  histoire: "Voyage à Madère. 10 jours en amoureux. Randonnées, balades, paysages, baignades.",
};
/** Le goût du banc A/B au dernier tour (`tour-2-final`) : CG-16 (pas de blanc mort), CG-20 (fond profond), CG-21. */
const GOUT_BANC = ["CG-16", "CG-20", "CG-21"] as const;
const ENTAMES = new Set(["zone importante coupée", "sujet entamé par le recadrage", "zone importante entamée", "recadrage sans sujet connu", "personne en pied coupée"]);

const option = (nom: string): string | null => { const i = process.argv.indexOf(nom); return i > 0 ? process.argv[i + 1] ?? null : null; };

/** TOUTES les clés qui existent, allumées. */
export const REGLAGES_A_Z: ReglagesV2 = {
  ...REGLAGES_V2_DEFAUT, ...REGLAGES_BANC,
  recadrage: "normal", place: true, geometrie: true, dossierClient: true, niveauGraphique: 2,
  gout: [...GOUT_BANC], accords: VARIANTES.tous,
};

const nomPlanche = (i: number, n: number) => (i === 0 ? "page 1" : i === n - 1 ? "dernière page" : `double ${i}`);
const fichierPlanche = (i: number, n: number) => (i === 0 ? "page-1" : i === n - 1 ? "derniere-page" : `double-${String(i).padStart(2, "0")}`);

/** Les photos de la trame d'une planche, avec leur rôle. */
function photosTrame(t: PlancheTrame | undefined): (PhotoPlanche & { cote: string })[] {
  if (!t) return [];
  return [...(t.photos ?? []).map((p) => ({ ...p, cote: "double" })), ...(t.gauche?.photos ?? []).map((p) => ({ ...p, cote: "gauche" })), ...(t.droite?.photos ?? []).map((p) => ({ ...p, cote: "droite" }))];
}
function textesTrame(t: PlancheTrame | undefined): TexteTrame[] {
  if (!t) return [];
  return [...(t.textes ?? []), ...(t.gauche?.textes ?? []), ...(t.droite?.textes ?? [])];
}

const ROLE_MOT: Record<string, string> = { heros: "héros", satellite: "satellite", pleine: "pleine page", double: "photo à cheval sur le pli", detail: "détail", vue_ensemble: "vue d'ensemble" };
const mm = (x: number) => Math.round(x);
const police = (id: string) => id;

async function main(): Promise<void> {
  const dossier = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : SORTIE_DEFAUT;
  if (!path.resolve(dossier).includes(`${path.sep}design-explorations${path.sep}`)) throw new Error("sortie refusée : les photos de clients ne s'écrivent que sous design-explorations/ (hors git)");
  fs.mkdirSync(dossier, { recursive: true });
  const images = !process.argv.includes("--sans-images");
  const largeur = Number(option("--largeur") ?? 1600);

  const cb = BANCS_REJOUABLES.find((x) => x.nom === "madere")!;
  const b = ouvrirBanc(path.resolve(BASE_BANC_AB, cb.banc), cb.projet);
  const e0 = entreeDuBanc(b);
  await completerChaleur(b, e0.photos);
  const lum = await luminancesDuBanc(b, e0.photos.map((p) => p.id));
  const fiche = ficheAvecDossier({ ...b.ficheDeBase, taille: "machine" }, DOSSIER_MADERE);
  const t0 = Date.now();
  const { resultat: r, trame } = composerAvecTrame({ ...e0, luminances: lum, couverture: null, fiche, v2: REGLAGES_A_Z, corrections: null });
  console.log(`composé en ${((Date.now() - t0) / 1000).toFixed(1)} s : ${r.pages} pages, profil ${r.profil}, ${r.controle.fautes.length} faute(s) dure(s)`);

  const m = r.jet.magazine;
  const mag = avecLieuxParDefaut(m, new Map());
  const plan = planPdf(mag);
  const n = m.planches.length;
  const style = m.style ?? null;
  const nomDe = (id: string) => e0.photos.find((p) => p.id === id)?.nom ?? id;
  const sources = { v1024: b.v1024, fichierDe: b.fichierDe };
  const sel = new Map(r.selection.photos.map((p) => [p.id, p]));
  const manques: string[] = [];
  const policesVues = new Map<string, number>();
  const corpsVus = new Set<string>();
  const fichiers: { fichier: string; titre: string }[] = [];

  /* ── les couvertures ── */
  const dosInfo = dosDeLaCouverture(null, null, { pagesMagazine: pagesDe(m) });
  const couvertures: { c: Couverture; place: string; prop: NonNullable<ResultatCompo["propositionsCouverture"]>[number] | undefined }[] = [];
  if (m.couverture) couvertures.push({ c: m.couverture, place: "active", prop: r.propositionsCouverture?.find((p) => p.place === "active") });
  (m.couverturesProposees ?? []).forEach((c, k) => couvertures.push({ c, place: `proposee-${k + 1}`, prop: r.propositionsCouverture?.filter((p) => p.place === "proposee")[k] }));
  const sectionsCouv: string[] = [];
  for (const [k, { c, place, prop }] of couvertures.entries()) {
    const titre = place === "active" ? "Couverture active" : `Couverture proposée ${place.split("-")[1]}`;
    const f = `${String(k).padStart(2, "0")}-couverture-${place}.jpg`;
    const lignes = [`### ${titre} (${f})`, ""];
    lignes.push(`- Gabarit : ${c.templateId}${prop?.gabarit && prop.gabarit !== c.templateId ? ` (la trame voulait ${prop.gabarit})` : ""}.`);
    lignes.push(`- Pourquoi : ${prop?.raison ?? "aucune raison rendue par le compositeur pour cette couverture."}${prop?.type ? ` Type « ${prop.type} ».` : ""}`);
    const ids = c.photos.map((a) => a.photoId).filter((x): x is string => !!x);
    for (const id of ids) {
      const face = prop?.premiere.includes(id) ? "1re de couverture" : prop?.quatrieme.includes(id) ? "4e de couverture" : "couverture";
      lignes.push(`- ${nomDe(id)} : ${face}. ${sel.get(id)?.raison ?? ""}`.trim());
    }
    for (const t of c.textes) lignes.push(t.contenu.trim() ? `- Texte « ${t.contenu.trim()} »${t.taille ? ` (${t.taille} pt au gabarit)` : ""}.` : "- Un cadre de texte vide (non imprimé).");
    if (dosInfo.dos === null) { lignes.push(`- Non rendue : dos inconnu (${dosInfo.manque}).`); manques.push(`${titre} : non rendue, le dos est inconnu (${dosInfo.manque}).`); }
    else {
      const page = planPdfCouverture(c, dosInfo.dos, style);
      for (const o of page.objets) if (o.type === "texte" && o.contenu.trim()) { const pol = o.style?.police ?? "Helvetica (sans style)"; policesVues.set(pol, (policesVues.get(pol) ?? 0) + 1); lignes.push(`  - police ${police(pol)}, ${o.style ? `${o.style.corps.toFixed(1)} pt` : `${o.taille} pt`} pour « ${o.contenu.trim().slice(0, 40)} »`); }
      if (images) await rendrePageJpeg(page, sources, largeur, path.join(dossier, f));
      fichiers.push({ fichier: f, titre });
    }
    sectionsCouv.push(lignes.join("\n"));
  }
  if (!couvertures.length) manques.push("Aucune couverture dans le magazine proposé.");
  if (dosInfo.finitionParDefaut && dosInfo.dos !== null) manques.push(`Le dos des couvertures (${dosInfo.dos} mm) est calculé sur les ${dosInfo.pages} pages COMPOSÉES et la finition par défaut documentée (brillant) : ni pages payées ni finition du dossier connues ici.`);

  /* ── les planches ── */
  let pagesBlanches = 0, pagesColorees = 0, pagesPleines = 0, pagesTotal = 0, sansTexte = 0, sansRaisonFond = 0, sansRaisonGabarit = 0;
  const fondsHex = new Map<string, number>();
  const sections: string[] = [];
  for (let i = 0; i < n; i++) {
    const pl = m.planches[i];
    const t = trame.planches[i];
    const titre = nomPlanche(i, n);
    const f = `${String(couvertures.length + i).padStart(2, "0")}-${fichierPlanche(i, n)}.jpg`;
    const page: PagePdf = plan[i];
    const L: string[] = [`### ${titre[0].toUpperCase()}${titre.slice(1)} (${f})`, ""];
    /* gabarit */
    const g = (r.gabarits ?? []).filter((x) => x.planche === i);
    const niveauVu = etiquettesDe(gabaritVu(pl)).niveau;
    const disps = [["double", pl.double], ["gauche", pl.gauche], ["droite", pl.droite]].filter(([, d]) => !!d) as ["double" | "gauche" | "droite", NonNullable<typeof pl.double>][];
    for (const [cote, d] of disps) {
      const gg = g.find((x) => x.cote === cote);
      L.push(`- Gabarit ${cote === "double" ? "de la double" : `page ${cote}`} : ${d.templateId}${gg?.niveau ? `, niveau ${gg.niveau}` : ""}. ${gg ? gg.raison : "Aucune raison de gabarit rendue (page 1, dernière page ou gabarit imposé par la trame)."}`);
      if (!gg) sansRaisonGabarit++;
      for (const e of gg?.ecartes ?? []) L.push(`  - écarté ${e.id} : ${e.raison}`);
    }
    L.push(`- Niveau graphique VU (cadres remplis) : ${niveauVu}.`);
    /* l'idée de la planche */
    const pd = (r.doubles ?? []).find((d) => t && d.planche === t.n);
    if (t?.idee || t?.raison) L.push(`- L'idée : ${t.idee ?? ""}${t.raison ? ` (${t.raison})` : ""}.`);
    if (pd) L.push(`- Pourquoi ${pd.photos} photo${pd.photos > 1 ? "s" : ""} ici : ${pd.phrase}.`);
    /* photos */
    const roles = new Map(photosTrame(t).map((p) => [p.id, p]));
    const posees = disps.flatMap(([cote, d]) => d.photos.filter((a) => a.photoId).map((a) => ({ id: a.photoId!, cote, a })));
    for (const { id, cote, a } of posees) {
      const rp = roles.get(id), s = sel.get(id);
      const role = rp ? ROLE_MOT[String(rp.role)] ?? String(rp.role) : "posée par l'atelier ou une règle tardive (pas dans la trame)";
      const z = a.recadrage.zoom > 1.001 ? `, resserrée ×${a.recadrage.zoom.toFixed(2)}` : "";
      L.push(`- ${nomDe(id)} (${cote}) : ${role}${rp?.poids ? `, poids ${rp.poids}` : ""}${z}. ${s?.raison ?? ""}${s?.detail ? ` (${s.detail})` : ""}`.trim());
    }
    if (!posees.length) L.push("- Aucune photo.");
    /* fond */
    const fonds = page.objets.filter((o): o is Extract<typeof o, { type: "fond" }> => o.type === "fond");
    const fa = (r.accords?.fonds ?? []).filter((x) => x.planche === i || (t && x.planche === t.n));
    const mp = i > 0 && i < n - 1 ? mesuresPlanche(m, i) : null;
    if (fonds.length) {
      for (const fo of fonds) { fondsHex.set(fo.couleur, (fondsHex.get(fo.couleur) ?? 0) + 1); }
      L.push(`- Fond : ${fonds.map((fo) => `${fo.couleur} (${String(fo.teinte)})`).join(", ")}. ${fa.length ? fa.map((x) => `${x.cote ?? "double"} ${x.sorte} : ${x.raison}`).join(" ; ") : pd?.couleur ? `La trame : ${pd.couleur}.` : "Aucune raison rendue pour ce fond."}`);
      if (!fa.length && !pd?.couleur) sansRaisonFond++;
    } else L.push(`- Fond : papier blanc${fa.length ? `. ${fa.map((x) => `${x.cote ?? "double"} ${x.sorte} : ${x.raison}`).join(" ; ")}` : ". Aucune règle n'a demandé de couleur ici."}`);
    if (mp) for (const p of mp.pages) { pagesTotal++; if (p.coloree) pagesColorees++; else if (p.occupee >= 0.9) pagesPleines++; else pagesBlanches++; }
    else { pagesTotal++; const occ = page.objets.some((o) => o.type === "fond"); if (occ) pagesColorees++; else pagesBlanches++; }
    /* textes */
    const textes = page.objets.filter((o): o is Extract<typeof o, { type: "texte" }> => o.type === "texte" && !!o.contenu.trim());
    const tt = textesTrame(t);
    if (textes.length) for (const o of textes) {
      const pol = o.style?.police ?? "Helvetica (sans style)";
      policesVues.set(pol, (policesVues.get(pol) ?? 0) + 1);
      const corps = o.style ? o.style.corps : o.taille;
      corpsVus.add(`${pol} ${Math.round(corps)}`);
      const src = tt.find((x) => x.contenu.trim() === o.contenu.trim());
      L.push(`- Texte « ${o.contenu.trim().slice(0, 80)} » : ${o.cadre.role}, ${police(pol)} ${o.style ? `graisse ${o.style.graisse}, ` : ""}${corps.toFixed(1)} pt, cadre ${mm(o.cadre.l)} × ${mm(o.cadre.h)} mm. ${src?.raison ?? (src?.source ? `source : ${src.source}` : "Aucune raison rendue pour ce texte (texte par défaut du gabarit : lieu ou fait).")}`);
    }
    else {
      sansTexte++;
      const vides = disps.reduce((s, [, d]) => s + d.textes.filter((x) => !x.contenu.trim()).length, 0);
      L.push(`- Pas de texte : ${vides ? `${vides} cadre(s) de texte du gabarit restés vides (jamais imprimés, D2) : la trame n'avait rien de vrai à y dire` : "le gabarit n'a pas de cadre de texte et la trame n'en a pas demandé"}.`);
    }
    /* règles */
    const regles = new Set<string>([...(pd?.regles ?? []), ...(t?.regles ?? [])]);
    const dec = r.decisions.filter((d) => d.quoi === `planche ${t?.n ?? i}` || (i === 0 && d.ou === "page 1") || (i === n - 1 && d.ou === "dernière page"));
    for (const d of dec) { for (const x of d.regles) regles.add(x); L.push(`- Décision : ${d.detail} (${d.regles.join(", ")}).`); }
    const fautes = r.controle.fautes.filter((x) => x.ou === `double ${i}` || x.ou === titre);
    for (const x of fautes) L.push(`- FAUTE DURE : ${x.faute}, ${x.detail} (${x.regle}).`);
    const signaux = r.controle.signaux.filter((x) => x.ou === `double ${i}` || x.ou === titre);
    for (const x of signaux) L.push(`- Signal : ${x.faute}, ${x.detail} (${x.regle}).`);
    L.push(`- Règles qui ont joué : ${[...regles].join(", ") || "aucune citée"}.`);
    sections.push(L.join("\n"));
    if (images) await rendrePageJpeg(page, sources, largeur, path.join(dossier, f));
    fichiers.push({ fichier: f, titre });
    process.stdout.write(".");
  }
  console.log("");

  /* ── le bilan ── */
  const mz = mesurer(r, trame);
  const entames = [...r.controle.fautes, ...r.controle.signaux].filter((f) => ENTAMES.has(f.faute));
  const lu = lireDossierClient(fiche);
  const paire = style ? paireParId(style.paire) : null;
  const clientDit = r.decisions.filter((d) => d.regles.some((x) => /^CG-(3[7-9]|4[01])$/.test(x)));
  const bilan = [
    "# Madère de A à Z : pourquoi chaque chose", "",
    `Composé le 03/12/2026 par \`scripts/magazine-a-z.ts\` sur les lectures déjà payées du banc (aucun appel d'IA). Réglages : \`${JSON.stringify(REGLAGES_A_Z)}\`.`, "",
    "## Bilan", "",
    `- ${n - 2} doubles intérieures, page 1 et dernière page, ${couvertures.length} couverture(s) (${r.pages} pages), profil **${r.profil}**${r.sobre ? ", sobre" : ""}.`,
    `- Pages intérieures et pages seules (${pagesTotal}) : ${pagesBlanches} sur fond blanc non pleines (${Math.round((100 * pagesBlanches) / pagesTotal)} %), ${pagesColorees} à fond coloré (${Math.round((100 * pagesColorees) / pagesTotal)} %), ${pagesPleines} pleines pages imprimées à 90 % (${Math.round((100 * pagesPleines) / pagesTotal)} %).`,
    `- Fonds posés : ${[...fondsHex].map(([h, k]) => `${h} × ${k}`).join(", ") || "aucun"}. Accord retenu : ${r.accords?.retenu ?? "aucun"}.`,
    `- Style : paire ${style?.paire ?? "aucune"}${paire ? ` (${paire.titre} pour les titres, ${paire.texte} pour le texte)` : ""}. Polices imprimées : ${[...policesVues].map(([p, k]) => `${p} (${k} textes)`).join(", ") || "aucune"}. Corps distincts : ${corpsVus.size}.`,
    `- Fautes dures : ${r.controle.fautes.length}${r.controle.fautes.length ? ` (${r.controle.fautes.map((x) => `${x.faute} ${x.ou}`).join(" ; ")})` : ""}. Sujets entamés (fautes et signaux) : ${entames.length}${entames.length ? ` (${entames.map((x) => `${x.faute} ${x.ou}`).join(" ; ")})` : ""}.`,
    `- Sélection : ${r.selection.compte.posee} posées, ${r.selection.compte.couverture} en couverture, ${r.selection.compte.reserve} en réserve, ${r.selection.compte.ecartee} écartées. Blancs morts : ${mz.blancsMorts}. Pages presque vides : ${mz.presqueVides}. Doubles sans aucun texte : ${sansTexte} sur ${n}.`,
    "", "## Ce que le client a dit (CG-37 à CG-41)", "",
    `- Occasion : « ${DOSSIER_MADERE.occasion} » (${lu.cases.length} cases). Histoire : « ${DOSSIER_MADERE.histoire} ».`,
    ...clientDit.map((d) => `- ${d.detail} (${d.regles.join(", ")})`),
    "", "## Couvertures", "", ...sectionsCouv, "", "## Planches", "", ...sections, "",
  ];
  fs.writeFileSync(path.join(dossier, "POURQUOI.md"), bilan.join("\n"));

  /* ── ce que la machine n'a pas su décider ── */
  if (sansRaisonGabarit) manques.push(`${sansRaisonGabarit} partie(s) de planche sans raison de gabarit (page 1, dernière page, gabarit imposé) : la trace C24 n'est écrite que pour les doubles choisies en liste ordonnée.`);
  if (sansRaisonFond) manques.push(`${sansRaisonFond} fond(s) posé(s) sans raison rendue par les accords ni par la trame.`);
  if (!r.accords?.retenu) manques.push("Aucun accord de couleur retenu (CG-25).");
  manques.push("Les 137 accords de la PR 419 (`src/lib/mise-en-page/accords.ts`, C26) sont DISPONIBLES mais aucune clé du compositeur ne les fait jouer : le compositeur choisit dans sa propre copie (`accordsCatalogue.ts`, 111 accords, C25, sous `accords.nuancier`), les 137 ne servent qu'aux combos du panneau Style de l'éditeur. Les 26 accords ajoutés (V112 à V137) ne sont donc jamais choisis par la machine.");
  manques.push("Les 21 doubles style de la PR 419 (C27) ne sont jamais posées par le compositeur (`horsCompositeur`, à la fusion : « jamais proposées d'office ») : aucune règle ne sait quand une double à motif conviendrait.");
  if (policesVues.size <= 2) manques.push(`La typographie ne varie pas : ${policesVues.size} police(s) pour tout le magazine (${[...policesVues.keys()].join(", ")}), la paire du profil (\`PAIRE_DU_PROFIL\` : T-13 pour TOUS les profils). Aucune règle ne choisit une paire d'après les photos, le goût ou l'occasion.`);
  if (sansTexte > (n - 2) / 2) manques.push(`${sansTexte} planches sur ${n} n'ont aucun texte : la machine n'écrit que des faits (lieux lus, dates) ; elle ne sait pas rédiger de légende à partir de l'histoire du client (et ne doit rien inventer).`);
  manques.push("L'histoire du client n'est lue que pour ses activités (CG-41) et le couple (CG-38) : rien n'en sort en texte imprimé, ni en titre de chapitre.");
  manques.push("Le titre du client n'est pas connu ici (le dossier n'est pas lu en base) : le mot-titre des couvertures vient du lieu lu (V2-TXT-03 le ferait passer après le titre du client).");
  manques.push("Aucun selfie n'est connu sur ce banc (la lecture du banc ne porte pas `visages.selfie`) : la règle « un selfie à deux vaut une photo de personnes » (CG-40) n'a pas pu jouer.");
  manques.push(`Les couvertures ne passent ni par le niveau graphique, ni par le goût, ni par les accords : ${couvertures.length} gabarit(s) CV-… dans l'ordre du banc (ou du modèle du client, C22), le mot-titre et la période ; ${Math.max(0, couvertures.length - 1)} couverture(s) proposée(s) à côté de l'active. Aucune phrase ne dit pourquoi tel gabarit de couverture plutôt qu'un autre.`);
  manques.push("Le « pourquoi » d'un texte par défaut (lieu ou fait posé par `avecLieuxParDefaut` à l'export) n'est pas dans la trace du compositeur : il est reconstitué ici comme « texte par défaut du gabarit ».");
  fs.writeFileSync(path.join(dossier, "MANQUES.md"), ["# Ce que la machine n'a pas su décider ou expliquer (Madère de A à Z, 03/12)", "", ...manques.map((x) => `- ${x}`), ""].join("\n"));
  fs.writeFileSync(path.join(dossier, "magazine.json"), JSON.stringify({ reglages: REGLAGES_A_Z, magazine: m, decisions: r.decisions, doubles: r.doubles, gabarits: r.gabarits, accords: r.accords, controle: r.controle, selection: r.selection, propositionsCouverture: r.propositionsCouverture }, null, 1));

  /* ── la planche contact : 4 par ligne ── */
  if (images) {
    const L = 600, marge = 24, legende = 34;
    const tuiles = await Promise.all(fichiers.map(async ({ fichier, titre }) => {
      const buf = await sharp(path.join(dossier, fichier)).resize({ width: L }).jpeg({ quality: 82 }).toBuffer();
      const meta = await sharp(buf).metadata();
      return { buf, h: meta.height ?? 0, titre, fichier };
    }));
    const lignes: (typeof tuiles)[] = [];
    for (let k = 0; k < tuiles.length; k += 4) lignes.push(tuiles.slice(k, k + 4));
    const hauteurs = lignes.map((l) => Math.max(...l.map((x) => x.h)) + legende);
    const W = 4 * L + 5 * marge, H = hauteurs.reduce((s, h) => s + h + marge, marge);
    const comp: OverlayOptions[] = [];
    let y = marge;
    lignes.forEach((l, li) => {
      l.forEach((x, k) => {
        const xx = marge + k * (L + marge);
        comp.push({ input: x.buf, left: xx, top: y });
        const svg = `<svg width="${L}" height="${legende}"><text x="0" y="24" font-family="Helvetica" font-size="20" fill="#222">${x.fichier.replace(/\.jpg$/, "").replace(/&/g, "&amp;")}</text></svg>`;
        comp.push({ input: Buffer.from(svg), left: xx, top: y + x.h + 4 });
      });
      y += hauteurs[li] + marge;
    });
    await sharp({ create: { width: W, height: H, channels: 3, background: "#ececec" } }).composite(comp).jpeg({ quality: 80 }).toFile(path.join(dossier, "MAGAZINE.jpg"));
  }
  console.log(`écrit dans ${dossier} : ${fichiers.length} images, POURQUOI.md, MANQUES.md, magazine.json${images ? ", MAGAZINE.jpg" : ""}`);
}

if (process.argv[1]?.endsWith("magazine-a-z.ts")) void main();
