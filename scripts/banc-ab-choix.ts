/**
 * CHOIX A OU B (03/12/2026, fiche C25) : TRENTE paires à trancher à l'œil par Mathias, une par page, numérotées 1 à 30. Chaque paire = la
 * même double, les mêmes photos (sauf la règle qui DÉPLACE une photo : CG-24, CG-27, dit sous la paire), A et B côte à côte, en grand. Aucune
 * note, aucun verdict ; sous la paire, une ligne en mots simples : ce qui change, et quelle règle la paire teste. Le côté de la règle (A ou B)
 * est tiré au hasard FIXE (empreinte de la paire) : Mathias ne devine pas lequel est « le nouveau ».
 *
 * Écart minimum MESURÉ entre A et B (`ECART_MIN` : déplacement moyen des cadres en part de la planche, un fond ou une couleur de texte qui
 * change comptent) : jamais deux côtés presque identiques. Jamais deux pages pareilles (même paire de dispositions).
 *
 * Sorties (hors git) : `design-explorations/banc-ab-2026-12-03/CHOIX-A-OU-B.pdf`, `choix-a-ou-b.json` (ce que A et B valent sur chaque
 * règle), `choix-a-ou-b/` (les rendus). Réponses : `scripts/banc-ab-reponses.ts`. Ni base, ni réseau, AUCUN appel d'IA.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-ab-choix.ts
 */

import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ReglagesV2, ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { coutTable, type TagsAccord } from "@/lib/mise-en-page/compositeur/accords";
import { cadresDe, templateParId, type Magazine, type Planche } from "@/lib/mise-en-page/magazine";
import type { Template } from "@/lib/mise-en-page/types";
import { BANCS_REJOUABLES, BASE_BANC_AB, preparerBanc } from "./banc-accords-mesures";
import { rendrePlancheJpeg } from "./banc-ab-rendu";

const SORTIE = BASE_BANC_AB;
const PAIRES = 30;
/** L'écart minimum entre A et B : 6 % de la planche en moyenne sur les cadres, ou un fond, ou une photo en plus ou en moins. */
const ECART_MIN = 0.06;
const LARGEUR = 1400;

type Acc = ReglagesV2["accords"];
type Regle = { id: string; dit: string; ref: Partial<ReglagesV2>; essai: Partial<ReglagesV2>; memesPhotos: boolean };
const G = (gout: string[]): Partial<ReglagesV2> => ({ gout });
const A_ = (a: Acc): Partial<ReglagesV2> => ({ accords: a });

/** Les règles testées : la référence (la règle éteinte, ou son autre réglage) et l'essai (la règle allumée). */
const REGLES: readonly Regle[] = [
  { id: "CG-22", dit: "la table d'accords : la forme suit ce que montrent les photos, chaque photo à sa place (regard, principale, détail)", ref: {}, essai: A_({ table: true }), memesPhotos: true },
  { id: "CG-23", dit: "le type de magazine : « simple » contre « fou » (plus ou moins d'effets graphiques)", ref: A_({ table: true, type: "simple" }), essai: A_({ table: true, type: "fou" }), memesPhotos: true },
  { id: "CG-24", dit: "la pleine page obligatoire (tout le monde visible, beau paysage, moment important)", ref: {}, essai: A_({ pleinEcran: true }), memesPhotos: false },
  { id: "CG-26", dit: "un fond de couleur profond de l'accord retenu, là où la page a du blanc", ref: A_({ nuancier: "auto", fondClair: true }), essai: A_({ nuancier: "auto" }), memesPhotos: true },
  { id: "CG-25", dit: "les couleurs d'un accord du catalogue (et son fond profond là où il y a du blanc), au lieu des couleurs prélevées dans les photos", ref: {}, essai: A_({ nuancier: "auto" }), memesPhotos: true },
  { id: "CG-27", dit: "une double sans forme possible cède une photo (à la double voisine ou à la réserve)", ref: {}, essai: A_({ retour: true }), memesPhotos: false },
  { id: "CG-16", dit: "pas de blanc mort : une page à moitié vide se recompose (hypothèse R02 du DA)", ref: {}, essai: G(["CG-16"]), memesPhotos: true },
  { id: "CG-17", dit: "une page à moitié vide reçoit un fond (hypothèse R03 du DA)", ref: {}, essai: G(["CG-16", "CG-17"]), memesPhotos: true },
  { id: "CG-18", dit: "une photo forte commande : au moins deux fois la surface de la suivante (hypothèse R01 du DA)", ref: {}, essai: G(["CG-18"]), memesPhotos: true },
  { id: "CG-19", dit: "une forme d'ouverture sur deux seulement, l'autre varie (hypothèse R10 du DA)", ref: {}, essai: G(["CG-19"]), memesPhotos: true },
  { id: "CG-21", dit: "la page peu imprimée porte le texte de la double", ref: {}, essai: G(["CG-21"]), memesPhotos: true },
];

const fnv = (s: string): number => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };

type Rect = { x: number; y: number; l: number; h: number };
/** Les cadres posés d'une planche (repère planche), par photo, ses fonds, ses textes écrits, ses gabarits. */
function lire(pl: Planche) {
  const cadres = new Map<string, Rect>();
  const gabarits: string[] = [];
  const textes: string[] = [];
  const parts = (pl.mode === "double" ? [["double", pl.double]] : [["gauche", pl.gauche], ["droite", pl.droite]]) as ["double" | "gauche" | "droite", Planche["double"]][];
  for (const [cible, d] of parts) {
    if (!d) continue;
    gabarits.push(d.templateId);
    let ip = 0, it = 0;
    for (const c of cadresDe(d, cible)) {
      if (c.role === "photo") { const id = d.photos[ip++]?.photoId; if (id) cadres.set(id, { x: c.x, y: c.y, l: c.l, h: c.h }); continue; }
      const t = d.textes[it++];
      if (t?.contenu?.trim()) textes.push(`${t.contenu}|${t.couleur ?? ""}`);
    }
  }
  return { cadres, gabarits, textes, fond: `${pl.fond?.gauche ?? ""}|${pl.fond?.droite ?? ""}` };
}

/** L'écart MESURÉ entre deux planches, et ce qui change, en mots simples. */
function ecart(a: Planche, b: Planche, nom: (id: string) => string): { valeur: number; change: string[] } {
  const A = lire(a), B = lire(b);
  let somme = 0, n = 0;
  const change: string[] = [];
  const ids = new Set([...A.cadres.keys(), ...B.cadres.keys()]);
  let deplacees = 0, grandies = 0, seules = 0;
  for (const id of ids) {
    const ra = A.cadres.get(id), rb = B.cadres.get(id);
    if (!ra || !rb) { seules++; somme += 0.5; n++; continue; }
    const d = (Math.abs(ra.x - rb.x) + Math.abs(ra.l - rb.l)) / 840 + (Math.abs(ra.y - rb.y) + Math.abs(ra.h - rb.h)) / 594;
    somme += d; n++;
    if (Math.abs(ra.x + ra.l / 2 - (rb.x + rb.l / 2)) > 60 || Math.abs(ra.y + ra.h / 2 - (rb.y + rb.h / 2)) > 60) deplacees++;
    if (Math.abs(ra.l * ra.h - rb.l * rb.h) > 0.25 * Math.max(ra.l * ra.h, rb.l * rb.h)) grandies++;
  }
  let valeur = n ? somme / n : 0;
  if (A.gabarits.join() !== B.gabarits.join()) change.push("la forme de la double");
  if (deplacees) change.push(`la place de ${deplacees} photo${deplacees > 1 ? "s" : ""}`);
  if (grandies) change.push(`la taille de ${grandies} photo${grandies > 1 ? "s" : ""}`);
  if (seules) { const l = [...ids].filter((id) => !A.cadres.has(id) || !B.cadres.has(id)).map(nom); change.push(`${l.join(", ")} sur un seul des deux côtés`); }
  if (A.fond !== B.fond) { valeur += 0.2; change.push("le fond de couleur"); }
  if (A.textes.join("#") !== B.textes.join("#")) { valeur += 0.05; change.push("le texte (place ou couleur)"); }
  return { valeur, change };
}

type Candidat = { regle: Regle; banc: string; iRef: number; iEssai: number; ref: Magazine; essai: Magazine; valeur: number; change: string[]; lignes: string[]; photos: string[]; cle: string };

function templatesDe(pl: Planche): Template[] {
  return [pl.double, pl.gauche, pl.droite].map((d) => (d ? templateParId(d.templateId) : null)).filter((t): t is Template => !!t);
}

async function main(): Promise<void> {
  const dossier = path.join(SORTIE, "choix-a-ou-b");
  fs.mkdirSync(dossier, { recursive: true });
  const candidats: Candidat[] = [];
  const sources = new Map<string, Awaited<ReturnType<typeof preparerBanc>>["sources"]>();
  for (const cb of BANCS_REJOUABLES) {
    const { compo, sources: s, b } = await preparerBanc(cb);
    sources.set(cb.nom, s);
    const nom = (id: string) => `la photo ${(b.fichierDe.get(id) ?? id).replace(/^\d+-/, "").replace(/\.[a-z]+$/i, "")}`;
    const cache = new Map<string, { r: ResultatCompo; tags: Record<string, TagsAccord> }>();
    const composerAvec = (r: Partial<ReglagesV2>) => {
      const k = JSON.stringify(r);
      if (!cache.has(k)) {
        /* la composition du banc avec ces réglages (accords et goût PAR-DESSUS ceux du banc) ; les tags sont relus d'une table allumée */
        const { resultat, trame } = compo2(compo, r);
        cache.set(k, { r: resultat, tags: trame.accords?.table?.tags ?? {} });
      }
      return cache.get(k)!;
    };
    const tagsBanc = composerAvec(A_({ table: true })).tags;
    for (const regle of REGLES) {
      const ref = composerAvec(regle.ref).r.jet.magazine, essai = composerAvec(regle.essai).r.jet.magazine;
      const ensemble = (pl: Planche) => [pl.double, pl.gauche, pl.droite].flatMap((d) => d?.photos.map((a) => a.photoId) ?? []).filter((x): x is string => !!x).sort();
      const parEnsemble = new Map(ref.planches.map((pl, i) => [ensemble(pl).join(), i]));
      essai.planches.forEach((pl, iE) => {
        if (iE === 0 || iE === essai.planches.length - 1) return;
        const ens = ensemble(pl);
        if (ens.length === 0) return;
        let iR = parEnsemble.get(ens.join());
        if (iR === undefined && !regle.memesPhotos) {
          /* la règle déplace une photo : la double de référence qui partage le plus de photos avec celle-ci */
          let best = -1, kBest = 0;
          ref.planches.forEach((q, k) => { if (k === 0 || k === ref.planches.length - 1) return; const c = ensemble(q).filter((x) => ens.includes(x)).length; if (c > best) { best = c; kBest = k; } });
          if (best >= Math.max(1, ens.length - 1)) iR = kBest;
        }
        if (iR === undefined || iR === 0 || iR === ref.planches.length - 1) return;
        const e = ecart(ref.planches[iR], pl, nom);
        if (e.valeur < ECART_MIN || !e.change.length) return;
        const tags = ens.map((id) => tagsBanc[id] ?? {});
        const payeRef = new Set(templatesDe(ref.planches[iR]).flatMap((t) => coutTable(tags, t).lignes));
        const payeEssai = new Set(templatesDe(pl).flatMap((t) => coutTable(tags, t).lignes));
        const lignes = regle.id === "CG-22" ? [...payeRef].filter((l) => !payeEssai.has(l)) : [];
        const cle = `${JSON.stringify(lire(ref.planches[iR]).gabarits)}~${JSON.stringify(lire(pl).gabarits)}~${lire(ref.planches[iR]).fond}~${lire(pl).fond}~${ens.join()}`;
        candidats.push({ regle, banc: cb.nom, iRef: iR, iEssai: iE, ref, essai, valeur: e.valeur, change: e.change, lignes, photos: ens, cle });
      });
    }
  }

  /* trente paires : tour à tour par règle (puis par banc), la plus nette d'abord ; jamais deux pages pareilles ni la même double deux
     fois pour la même règle */
  const parRegle = new Map<string, Candidat[]>();
  for (const c of candidats) parRegle.set(c.regle.id, [...(parRegle.get(c.regle.id) ?? []), c]);
  for (const l of parRegle.values()) l.sort((a, b) => b.valeur - a.valeur || (a.banc < b.banc ? -1 : 1) || a.iEssai - b.iEssai);
  const choisis: Candidat[] = [];
  const vus = new Set<string>();
  const dejaDouble = new Set<string>();
  /* d'abord une seule paire par (règle, banc, ce qui change) : jamais trois fois le même contraste ; puis, s'il manque des paires, on relâche */
  const memeContraste = new Set<string>();
  for (const relache of [false, true]) for (let tour = 0; choisis.length < PAIRES && tour < 50; tour++) {
    for (const r of REGLES) {
      if (choisis.length >= PAIRES) break;
      const l = parRegle.get(r.id) ?? [];
      const bancVoulu = BANCS_REJOUABLES[tour % 2].nom;
      const libre = (x: Candidat) => !vus.has(x.cle) && !dejaDouble.has(`${x.regle.id}|${x.banc}|${x.photos.join()}`) && (relache || !memeContraste.has(`${x.regle.id}|${x.banc}|${x.change.join()}`));
      const c = l.find((x) => libre(x) && x.banc === bancVoulu) ?? l.find(libre);
      if (!c) continue;
      vus.add(c.cle); dejaDouble.add(`${c.regle.id}|${c.banc}|${c.photos.join()}`); memeContraste.add(`${c.regle.id}|${c.banc}|${c.change.join()}`);
      choisis.push(c);
    }
  }

  /* le PDF : une paire par page, côte à côte, en grand ; le numéro ; une ligne */
  const pdf = await PDFDocument.create();
  const police = await pdf.embedFont(StandardFonts.Helvetica), gras = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 1800, H = 820, marge = 24, larg = (W - 3 * marge) / 2, haut = larg * (303 / 426);
  const json: unknown[] = [];
  for (let k = 0; k < choisis.length; k++) {
    const c = choisis[k], n = k + 1;
    const essaiEnA = fnv(`${c.regle.id}|${c.banc}|${c.iEssai}`) % 2 === 1;
    const fA = path.join(dossier, `${String(n).padStart(2, "0")}-A.jpg`), fB = path.join(dossier, `${String(n).padStart(2, "0")}-B.jpg`);
    const s = sources.get(c.banc)!;
    const [mA, iA, mB, iB] = essaiEnA ? [c.essai, c.iEssai, c.ref, c.iRef] : [c.ref, c.iRef, c.essai, c.iEssai];
    await rendrePlancheJpeg(mA, iA, s, LARGEUR, fA);
    await rendrePlancheJpeg(mB, iB, s, LARGEUR, fB);
    const page = pdf.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.93, 0.93, 0.92) });
    page.drawText(String(n), { x: marge, y: H - 58, size: 40, font: gras, color: rgb(0.1, 0.1, 0.1) });
    const yImg = H - 80 - haut;
    for (const [f, x, lettre] of [[fA, marge, "A"], [fB, 2 * marge + larg, "B"]] as const) {
      const im = await pdf.embedJpg(fs.readFileSync(f));
      page.drawImage(im, { x, y: yImg, width: larg, height: haut });
      page.drawText(`${n}${lettre}`, { x: x + larg - 70, y: H - 58, size: 32, font: gras, color: rgb(0.1, 0.1, 0.1) });
    }
    const quoi = c.change.slice(0, 3).join(", ");
    const ligne = `Ce qui change : ${quoi}. Règle testée : ${c.regle.dit} (${c.regle.id}).`;
    page.drawText(ligne.length > 230 ? `${ligne.slice(0, 227)}...` : ligne, { x: marge, y: yImg - 34, size: 17, font: police, color: rgb(0.15, 0.15, 0.15) });
    page.drawText(c.banc === "madere" ? "Madère" : "le long voyage en famille", { x: marge + 60, y: H - 52, size: 18, font: police, color: rgb(0.4, 0.4, 0.4) });
    const cote = essaiEnA ? "A" : "B";
    json.push({
      paire: n, banc: c.banc, regle: c.regle.id, quoi: c.regle.dit, change: c.change, ecart: Math.round(c.valeur * 1000) / 1000,
      A: { planche: iA, reglages: essaiEnA ? c.regle.essai : c.regle.ref }, B: { planche: iB, reglages: essaiEnA ? c.regle.ref : c.regle.essai },
      /* ce que A et B valent sur chaque règle : 1 = la règle allumée (l'essai), 0 = la règle éteinte ou son autre réglage */
      valeurs: { [c.regle.id]: { A: cote === "A" ? 1 : 0, B: cote === "B" ? 1 : 0 }, ...Object.fromEntries(c.lignes.map((l) => [l, { A: cote === "A" ? 1 : 0, B: cote === "B" ? 1 : 0 }])) },
      photos: c.photos,
    });
  }
  fs.writeFileSync(path.join(SORTIE, "CHOIX-A-OU-B.pdf"), await pdf.save());
  fs.writeFileSync(path.join(SORTIE, "choix-a-ou-b.json"), JSON.stringify({
    date: "2026-12-03", bancs: BANCS_REJOUABLES.map((b) => `${b.nom} (${b.type})`), ecartMin: ECART_MIN, paires: json,
    regles: REGLES.map((r) => ({ id: r.id, quoi: r.dit, ref: r.ref, essai: r.essai })),
    candidatsParRegle: Object.fromEntries([...parRegle].map(([k, v]) => [k, v.length])),
  }, null, 1));
  console.log(`${choisis.length} paires (${[...new Set(choisis.map((c) => c.regle.id))].map((id) => `${id} ${choisis.filter((c) => c.regle.id === id).length}`).join(", ")}) ; candidats : ${[...parRegle].map(([k, v]) => `${k} ${v.length}`).join(", ")}`);
}

/** La composition du banc, avec des réglages PAR-DESSUS : le goût et les accords s'ajoutent à ceux du banc. */
function compo2(compo: Awaited<ReturnType<typeof preparerBanc>>["compo"], r: Partial<ReglagesV2>) {
  return compo(r.accords, r.gout);
}

void main();
