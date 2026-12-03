/**
 * LE BANC A/B DES DOUBLES (03/12/2026) : les MÊMES photos posées de plusieurs manières, chacune étiquetée, rendue comme l'aperçu client,
 * éliminée d'abord par les mesures gratuites, puis notée par un juge IA de vision avec la grille du DA. Tout reste HORS GIT dans
 * `design-explorations/banc-ab-2026-12-03/`. Jamais l'édition Audencia, jamais une base, aucun mail.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-ab.ts variantes <config.json>     # gratuit : variantes, étiquettes, mesures, JPG
 *
 * config.json : { "sortie": "<dossier>", "bancs": [{ "nom": "madere", "banc": "<dossier du banc>", "projet": "madere", "type": "…",
 *   "reglages": { …ReglagesV2 du témoin… }, "couleurs": "<propositions-banc.json>", "doubles": 6 }], "largeur": 1024 }
 * Le TÉMOIN d'une double est ce que la pose fait aujourd'hui avec les réglages du banc ; les variantes viennent de la même trame sous
 * le niveau 3 (`Poseur.variantesDePlanche` : les candidats mêmes de la pose), plus des fonds tirés des accords de couleurs (méthode de
 * dérivation de `design-explorations/couleurs-2026-12-02/`, branchée dans le banc SEULEMENT) et un titre vrai (le lieu lu).
 */

import fs from "node:fs";
import path from "node:path";
import { composerAvecTrame, REGLAGES_V2_DEFAUT, type ReglagesV2, type PhotoCompo } from "@/lib/mise-en-page/compositeur";
import { Poseur, type VarianteDePlanche, type Trame } from "@/lib/mise-en-page/compositeur/pose";
import type { Magazine, Planche } from "@/lib/mise-en-page/magazine";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { entreeBibliotheque } from "@/lib/mise-en-page/bibliotheque";
import { baseDeId } from "@/lib/mise-en-page/reglagesGabarit";
import { completerChaleur, entreeDuBanc, luminancesDuBanc, ouvrirBanc } from "./compositeur-banc";
import { gabaritVu, mesuresMagazine, mesuresPlanche } from "./banc-ab-mesures";
import { rendrePlancheJpeg, magazineDUnePlanche } from "./banc-ab-rendu";
import { CRITERES, Juge, cleOpenAI, consigne, enDataUrl, prefixeA, score, verdict, type Exemple, type NoteA, type Notes } from "./banc-ab-juge";
import type { ModeleLecture } from "@/lib/mise-en-page/editeur";

type Accord = { id: string; nom: string; niveau: string; roles: Record<string, string> };
export type ConfigBanc = { nom: string; banc: string; projet: string; type: string; reglages: Partial<ReglagesV2>; couleurs?: string; doubles?: number };
export type Config = { sortie: string; bancs: ConfigBanc[]; largeur?: number; parDouble?: number };

export type Contexte = {
  nombre: number; orientations: string; personnes: number; noteMax: number; noteMin: number; ecartNotes: number;
  sujets: string[]; moments: string[]; ville: string | null; classe: string; idee: string;
};
export type Etiquettes = {
  sorte: "temoin" | "forme" | "fond" | "texte" | "regle";
  gabarit: string; origine: string; forme: "gabarit" | "deux pages"; niveauVu: 1 | 2 | 3; raisonsNiveau: string[];
  tons: string[]; formes: string[]; miroir: boolean; reconnaissable: boolean; pleineDouble: boolean; pleinesPages: number; bord: boolean;
  fond: "aucun" | "clair" | "profond"; fondCote: "gauche" | "droite" | "deux" | null; accord: string | null; texte: boolean;
  /** la règle du choix qui écarterait cette forme dans la pose, ou « admise » */
  admise: string;
  plusGrandePart: number; parts: number[];
};
export type VarianteBanc = {
  id: string; banc: string; type: string; planche: number; n: number; photos: string[]; contexte: Contexte; etiquettes: Etiquettes;
  fautesDures: string[]; blancMort: boolean; pages: { page: string; occupee: number; vide: number; mort: boolean }[];
  elimine: string | null; s1: number | null; image: string; planche_json: Planche;
  /** tour 2 : la ou les règles de goût allumées (absent : le témoin) */
  regle?: string;
};

const lireJson = <X>(f: string): X => JSON.parse(fs.readFileSync(f, "utf8")) as X;

function idsDe(pl: Planche): string[] {
  return [pl.double, pl.gauche, pl.droite].flatMap((d) => d?.photos.map((a) => a.photoId ?? "") ?? []).filter(Boolean);
}

/** La planche d'une variante (une double, ou deux pages). */
function plancheDe(v: VarianteDePlanche, id: string): Planche {
  return v.pagesPosees ? { id, mode: "pages", double: null, gauche: v.pagesPosees.gauche, droite: v.pagesPosees.droite } : { id, mode: "double", double: v.disposition, gauche: null, droite: null };
}

/** La signature VISUELLE d'une planche (cadres photo et texte remplis, arrondis à 6 mm, fonds) : deux variantes qui se voient pareil sont une. */
function signatureVisuelle(pl: Planche): string {
  const t = gabaritVu(pl);
  return JSON.stringify([t.cadres.map((c) => [c.role === "photo" ? "p" : "t", Math.round(c.x / 6), Math.round(c.y / 6), Math.round(c.l / 6), Math.round(c.h / 6)]).sort(), pl.fond ?? null]);
}

function etiquettes(pl: Planche, v: VarianteDePlanche | null, sorte: Etiquettes["sorte"], fond: Etiquettes["fond"], fondCote: Etiquettes["fondCote"], accord: string | null, mes: ReturnType<typeof mesuresPlanche>): Etiquettes {
  const vu = etiquettesDe(gabaritVu(pl));
  const ids = [pl.double, pl.gauche, pl.droite].map((d) => d?.templateId).filter((x): x is string => !!x);
  const entrees = ids.map((id) => entreeBibliotheque(baseDeId(id))).filter((e) => !!e);
  const cad = gabaritVu(pl).cadres.filter((c) => c.role === "photo");
  const parts = cad.map((c) => Math.round((Math.max(0, Math.min(c.x + c.l, 420) - Math.max(c.x, 0)) * Math.max(0, Math.min(c.y + c.h, 297) - Math.max(c.y, 0)) / (420 * 297)) * 100) / 100).sort((a, b) => b - a);
  const pleinesPages = cad.filter((c) => c.l >= 205 && c.h >= 292 && (c.x + c.l <= 215 || c.x >= 205)).length;
  return {
    sorte, gabarit: ids.join("|"), origine: v?.origine ?? "", forme: v?.forme ?? (pl.mode === "pages" ? "deux pages" : "gabarit"),
    niveauVu: vu.niveau, raisonsNiveau: vu.raisonsNiveau,
    tons: [...new Set(entrees.flatMap((e) => e!.ton))], formes: [...new Set(entrees.flatMap((e) => e!.forme))],
    miroir: ids.some((x) => x.includes("@R1.m")), reconnaissable: vu.reconnaissable,
    pleineDouble: cad.some((c) => c.l >= 410 && c.h >= 290), pleinesPages, bord: vu.raisonsNiveau.some((r) => /bord/.test(r)),
    fond, fondCote, accord, texte: gabaritVu(pl).cadres.some((c) => c.role !== "photo"),
    admise: v?.exclu ? v.exclu.split(" ")[0] : "admise", plusGrandePart: mes.plusGrandePart, parts,
  };
}

/** Le contexte des photos d'une double (ce que les constats croisent) : nombre, orientations, personnes, notes, sujets, moments. */
function contexte(ids: string[], photos: ReadonlyMap<string, PhotoCompo>, trame: Trame, n: number): Contexte {
  const ps = ids.map((id) => photos.get(id)!).filter(Boolean);
  const notes = ids.map((id) => trame.choix?.notes[id] ?? 0);
  const or = ps.map((p) => (p.l / p.h >= 1.15 ? "L" : p.l / p.h <= 0.9 ? "P" : "C")).sort().join("");
  const villes = ps.map((p) => p.ville).filter((x): x is string => !!x);
  const ville = villes.length ? [...villes].sort((a, b) => villes.filter((x) => x === b).length - villes.filter((x) => x === a).length)[0] : null;
  const pt = trame.planches.find((x) => x.n === n);
  const pers = ps.map((p) => Math.max(p.visages.length, p.ia?.personnesNombre ?? 0, p.ia?.personnes === "groupe" ? 3 : Number(p.ia?.personnes ?? 0) || 0));
  return {
    nombre: ids.length, orientations: or, personnes: pers.filter((x) => x > 0).length, noteMax: Math.max(...notes), noteMin: Math.min(...notes),
    ecartNotes: Math.round((Math.max(...notes) - Math.min(...notes)) * 100) / 100,
    sujets: [...new Set(ps.map((p) => p.ia?.sujet ?? "?"))], moments: [...new Set(ps.map((p) => p.ia?.momentJournee ?? "?"))], ville,
    classe: String((pt as { classe?: string } | undefined)?.classe ?? ""), idee: String(pt?.idee ?? ""),
  };
}

/** Les doubles retenues pour le banc : réparties par nombre de photos (1, 2, 3 à 4, 5 et plus), dans l'ordre du livre. */
function choisirDoubles(m: Magazine, trame: Trame, voulu: number): number[] {
  const cand = m.planches.map((pl, i) => ({ i, k: idsDe(pl).length, n: trame.planches[i]?.n })).filter((x) => x.i > 0 && x.i < m.planches.length - 1 && x.k >= 1 && x.k <= 8);
  const classes = [(k: number) => k === 2, (k: number) => k >= 3 && k <= 4, (k: number) => k >= 5, (k: number) => k === 1];
  const quota = [Math.ceil(voulu * 0.34), Math.ceil(voulu * 0.34), Math.ceil(voulu * 0.17), Math.max(1, Math.floor(voulu * 0.15))];
  const out: number[] = [];
  classes.forEach((f, c) => {
    const l = cand.filter((x) => f(x.k));
    const pas = Math.max(1, Math.floor(l.length / Math.max(1, quota[c])));
    for (let j = 0; j < l.length && out.filter((i) => f(idsDe(m.planches[i]).length)).length < quota[c]; j += pas) out.push(l[j].i);
  });
  return [...new Set(out)].sort((a, b) => a - b).slice(0, voulu);
}

async function variantes(conf: Config, base: string): Promise<void> {
  const sortie = path.resolve(base, conf.sortie);
  const largeur = conf.largeur ?? 1024;
  const tout: VarianteBanc[] = [];
  for (const cb of conf.bancs) {
    const b = ouvrirBanc(path.resolve(base, cb.banc), cb.projet);
    const e0 = entreeDuBanc(b);
    await completerChaleur(b, e0.photos);
    const lum = await luminancesDuBanc(b, e0.photos.map((p) => p.id));
    const photos = new Map(e0.photos.map((p) => [p.id, p]));
    const compo = (r: Partial<ReglagesV2>) => composerAvecTrame({ ...e0, luminances: lum, couverture: null, fiche: { ...b.ficheDeBase, taille: "machine" }, v2: { ...REGLAGES_V2_DEFAUT, ...r }, corrections: null });
    const temoin = compo(cb.reglages);
    const ouvert = compo({ ...cb.reglages, niveauGraphique: 3 });
    const m = temoin.resultat.jet.magazine;
    if (JSON.stringify(temoin.trame.planches.map((p) => p.n)) !== JSON.stringify(ouvert.trame.planches.map((p) => p.n))) throw new Error(`${cb.nom} : la trame du niveau 3 n'est pas celle du témoin`);
    const accords = cb.couleurs ? (lireJson<Record<string, { propositions: Accord[] }>>(path.resolve(base, cb.couleurs))[cb.nom]?.propositions ?? []) : [];
    const poseur = new Poseur(ouvert.trame, lum, e0.quand);
    const doubles = choisirDoubles(m, temoin.trame, cb.doubles ?? 6);
    const sources = { v1024: b.v1024, fichierDe: b.fichierDe };
    console.log(`${cb.nom} : ${m.planches.length} planches, doubles retenues ${doubles.join(", ")}`);
    for (const i of doubles) {
      const pt = temoin.trame.planches[i];
      const ids = idsDe(m.planches[i]);
      const ctx = contexte(ids, photos, temoin.trame, pt.n);
      const vus = new Set<string>();
      let k = 0;
      const ajouter = async (pl: Planche, v: VarianteDePlanche | null, sorte: Etiquettes["sorte"], fond: Etiquettes["fond"] = "aucun", fondCote: Etiquettes["fondCote"] = null, accord: string | null = null): Promise<VarianteBanc | null> => {
        const sig = signatureVisuelle(pl);
        if (vus.has(sig)) return null;
        vus.add(sig);
        const mag = magazineDUnePlanche(m, pl);
        const mes = mesuresPlanche(mag, 1);
        const id = `${cb.nom}-D${String(i).padStart(2, "0")}-v${String(k++).padStart(2, "0")}`;
        const image = path.join("images", `${id}.jpg`);
        await rendrePlancheJpeg(mag, 1, sources, largeur, path.join(sortie, image));
        const fautes = v ? v.fautesDures : [];
        const vb: VarianteBanc = {
          id, banc: cb.nom, type: cb.type, planche: i, n: pt.n, photos: idsDe(pl), contexte: ctx, etiquettes: etiquettes(pl, v, sorte, fond, fondCote, accord, mes),
          fautesDures: fautes, blancMort: mes.blancMort, pages: mes.pages.map((p) => ({ page: p.page, occupee: Math.round(p.occupee * 100) / 100, vide: Math.round(p.vide * 100) / 100, mort: p.mort })),
          elimine: fautes.length ? `faute dure : ${fautes.join(" ; ")}` : mes.blancMort ? "blanc mort (CG-16)" : null, s1: v?.s1 ?? null, image, planche_json: pl,
        };
        tout.push(vb);
        return vb;
      };
      /* 1. le témoin : ce que la pose fait aujourd'hui */
      await ajouter(m.planches[i], null, "temoin", m.planches[i].fond ? "clair" : "aucun", null, null);
      /* 2. les formes : les candidats de la pose sous le niveau 3, le meilleur sans faute de chaque niveau VU, de chaque sorte de forme */
      const vs = poseur.variantesDePlanche(pt.n, { max: 60, parFamille: 1 }) ?? [];
      const propres = vs.filter((v) => !v.fautesDures.length);
      const choix: VarianteDePlanche[] = [];
      const cle = (v: VarianteDePlanche) => { const pl = plancheDe(v, "x"); const e = etiquettesDe(gabaritVu(pl)); return `${e.niveau}|${v.forme}|${v.exclu ? "x" : "a"}`; };
      const prises = new Set<string>();
      for (const v of propres) { const c = cle(v); if (prises.has(c)) continue; prises.add(c); choix.push(v); }
      /* une forme fautive (la meilleure), pour que le juge voie aussi ce que les mesures gratuites éliminent */
      const fautive = vs.find((v) => v.fautesDures.length);
      for (const v of [...choix.slice(0, conf.parDouble ?? 6), ...(fautive ? [fautive] : [])]) await ajouter(plancheDe(v, `pl-v`), v, "forme");
      /* 3. les fonds : sur la meilleure forme sans faute (hors pleine double), l'accord éditorial en clair d'un côté (le moins imprimé), puis
         le même en profond (inversé, textes clairs) ; la pose de METHODE-DERIVATION.md § 7 */
      const tete = propres[0];
      const acc = accords.find((a) => a.niveau === "éditorial") ?? accords[0];
      if (tete && acc) {
        const pl = plancheDe(tete, "pl-f");
        const mes = mesuresPlanche(magazineDUnePlanche(m, pl), 1);
        const cote = [...mes.pages].sort((a, b) => a.occupee - b.occupee)[0]?.page ?? "droite";
        if ((mes.pages.find((p) => p.page === cote)?.occupee ?? 1) < 0.97) {
          await ajouter({ ...pl, fond: { [cote]: acc.roles.clair } }, tete, "fond", "clair", cote, acc.id);
          const inv = JSON.parse(JSON.stringify(pl)) as Planche;
          for (const d of [inv.double, inv.gauche, inv.droite]) for (const t of d?.textes ?? []) if (t.contenu.trim()) t.couleur = acc.roles.clair as never;
          await ajouter({ ...inv, fond: { [cote]: acc.roles.profond } }, tete, "fond", "profond", cote, acc.id);
        }
      }
      /* 4. un titre vrai : le lieu lu (D30), posé par la pose dans le meilleur gabarit qui a une place pour lui */
      if (ctx.ville && !(pt.textes ?? []).length) {
        const vt = (poseur.variantesDePlanche(pt.n, { max: 40, parFamille: 1, textes: [{ role: "titre", contenu: ctx.ville }] }) ?? [])
          .find((v) => !v.fautesDures.length && v.textes.some((t) => t.place === "gabarit" && t.contenu === ctx.ville));
        if (vt) await ajouter(plancheDe(vt, "pl-t"), vt, "texte");
      }
      console.log(`  D${i} (${ids.length} photos, ${ctx.orientations}) : ${tout.filter((x) => x.banc === cb.nom && x.planche === i).length} variantes, ${tout.filter((x) => x.banc === cb.nom && x.planche === i && x.elimine).length} éliminées`);
    }
  }
  fs.writeFileSync(path.join(sortie, "variantes.json"), JSON.stringify(tout, null, 1));
  console.log(`variantes.json : ${tout.length} variantes, ${tout.filter((v) => v.elimine).length} éliminées par les mesures gratuites`);
}

/* ─────────────────────────── le tour 2 : les règles rejouées ─────────────────────────── */

export type ConfigRejeu = Config & { regles: { id: string; gout: string[] }[] };

/** LE REJEU : chaque banc composé ENTIER avec ses réglages (le témoin), puis avec chaque règle de goût allumée (`ReglagesV2.gout`) ;
 *  les planches qui changent sont rendues (témoin et règle) pour le juge, et le magazine entier est mesuré (fautes dures du contrôle,
 *  répétition de famille, ouvertures identiques, blancs morts). Gratuit. */
async function rejouer(conf: ConfigRejeu, base: string): Promise<void> {
  const sortie = path.resolve(base, conf.sortie);
  const largeur = conf.largeur ?? 1024;
  const tout: VarianteBanc[] = [];
  const magazines: Record<string, unknown>[] = [];
  for (const cb of conf.bancs) {
    const b = ouvrirBanc(path.resolve(base, cb.banc), cb.projet);
    const e0 = entreeDuBanc(b);
    await completerChaleur(b, e0.photos);
    const lum = await luminancesDuBanc(b, e0.photos.map((p) => p.id));
    const photos = new Map(e0.photos.map((p) => [p.id, p]));
    const compo = (r: Partial<ReglagesV2>) => composerAvecTrame({ ...e0, luminances: lum, couverture: null, fiche: { ...b.ficheDeBase, taille: "machine" }, v2: { ...REGLAGES_V2_DEFAUT, ...r }, corrections: null });
    const sources = { v1024: b.v1024, fichierDe: b.fichierDe };
    const temoin = compo(cb.reglages);
    const mT = temoin.resultat.jet.magazine;
    fs.mkdirSync(path.join(sortie, "magazines"), { recursive: true });
    const garder = (nom: string, m: Magazine) => fs.writeFileSync(path.join(sortie, "magazines", `${cb.nom}-${nom}.json`), JSON.stringify({ magazine: m, photos: Object.fromEntries(b.fichierDe) }));
    garder("temoin", mT);
    const ligne = (nom: string, r: typeof temoin, changees: number[]) => {
      const mm = mesuresMagazine(r.resultat.jet.magazine);
      const l = { banc: cb.nom, type: cb.type, regle: nom, planches: r.resultat.jet.magazine.planches.length, fautesControle: r.resultat.controle.fautes.length, fautes: r.resultat.controle.fautes.map((f) => `${f.ou} : ${f.faute} (${f.detail})`), changees, ...mm, familles: undefined };
      magazines.push(l);
      console.log(`${cb.nom} ${nom} : ${l.fautesControle} fautes du contrôle, ${mm.blancsMorts} blancs morts, ${mm.ouverturesIdentiques} ouvertures identiques, ${mm.suitesIdentiques} suites, famille la plus fréquente ${Math.round(mm.plusFrequente.part * 100)} % ; ${changees.length} planches changées`);
    };
    ligne("temoin", temoin, []);
    const rendues = new Set<number>();
    const ajouter = async (m: Magazine, i: number, trame: Trame, regle: string | undefined): Promise<void> => {
      const pl = m.planches[i];
      const mag = magazineDUnePlanche(m, pl);
      const mes = mesuresPlanche(mag, 1);
      const id = `${cb.nom}-P${String(i).padStart(2, "0")}-${regle ?? "temoin"}`;
      const image = path.join("images", `${id}.jpg`);
      await rendrePlancheJpeg(mag, 1, sources, largeur, path.join(sortie, image));
      tout.push({
        id, banc: cb.nom, type: cb.type, planche: i, n: trame.planches[i]?.n ?? i, photos: idsDe(pl), contexte: contexte(idsDe(pl), photos, trame, trame.planches[i]?.n ?? i),
        etiquettes: etiquettes(pl, null, regle ? "regle" : "temoin", pl.fond ? "clair" : "aucun", null, null, mes), fautesDures: [], blancMort: mes.blancMort,
        pages: mes.pages.map((p) => ({ page: p.page, occupee: Math.round(p.occupee * 100) / 100, vide: Math.round(p.vide * 100) / 100, mort: p.mort })),
        elimine: mes.blancMort ? "blanc mort (CG-16)" : null, s1: null, image, planche_json: pl, ...(regle ? { regle } : {}),
      });
    };
    for (const rg of conf.regles) {
      const r = compo({ ...cb.reglages, gout: rg.gout });
      const m = r.resultat.jet.magazine;
      garder(rg.id, m);
      const changees = m.planches.length === mT.planches.length ? m.planches.map((pl, i) => i).filter((i) => i > 0 && i < m.planches.length - 1 && JSON.stringify({ ...m.planches[i], id: "" }) !== JSON.stringify({ ...mT.planches[i], id: "" })) : [];
      ligne(rg.id, r, changees);
      if (m.planches.length !== mT.planches.length) { console.log(`  ${rg.id} : ${m.planches.length} planches contre ${mT.planches.length} : comparaison planche à planche impossible`); continue; }
      for (const i of changees) {
        if (!rendues.has(i)) { rendues.add(i); await ajouter(mT, i, temoin.trame, undefined); }
        await ajouter(m, i, r.trame, rg.id);
      }
    }
  }
  fs.writeFileSync(path.join(sortie, "variantes.json"), JSON.stringify(tout, null, 1));
  fs.writeFileSync(path.join(sortie, "magazines.json"), JSON.stringify(magazines, null, 1));
  console.log(`variantes.json : ${tout.length} planches rendues (${tout.filter((v) => v.regle).length} sous une règle)`);
}

/* ─────────────────────────── le juge ─────────────────────────── */

const ARGS = process.argv.slice(2);
const option = (nom: string): string | null => { const i = ARGS.indexOf(nom); return i >= 0 ? ARGS[i + 1] ?? null : null; };
type DoubleEtalon = { id: string; fichier: string; double: number; notes: Notes; verdict: string; score_sur_100: number; raison: string };
const EXEMPLES = ["a-20", "a-15", "c-11"];
const RACINE = "/Users/mathiasdurand/bellajour-prelaunch";

/** Le juge et le préfixe commun (consigne A, trois exemples de l'étalon en 640 px, les fichiers mêmes du DA). */
async function jugeEtPrefixe(dossierDa: string): Promise<{ juge: Juge; prefixe: ReturnType<typeof prefixeA>; etalon: DoubleEtalon[] }> {
  const env = option("--env");
  if (!env) throw new Error("--env <.env.local> obligatoire");
  const modele = (option("--modele") ?? "gpt-5.1") as ModeleLecture;
  const effort = (option("--effort") ?? "none") as "none" | "minimal" | "low";
  const juge = new Juge(path.join(dossierDa, "depense.json"), Math.min(3, Number(option("--plafond") ?? "3")), cleOpenAI(env), modele, effort, Number(option("--estimation") ?? "0.05"));
  const etalon = lireJson<{ doubles: DoubleEtalon[] }>(path.join(dossierDa, "ETALON.json")).doubles;
  const ex: Exemple[] = [];
  for (const id of EXEMPLES) { const d = etalon.find((x) => x.id === id)!; ex.push({ image: await enDataUrl(path.join(RACINE, d.fichier), 640), notes: d.notes, verdict: d.verdict, raison: d.raison }); }
  return { juge, prefixe: prefixeA(consigne(path.join(dossierDa, "CONSIGNE-JUGE-IA.md"), "Consigne A"), ex), etalon };
}

/** L'ÉTALONNAGE : le juge note les 20 doubles du DA (ses fichiers de 640 px), puis l'accord se mesure (CONSIGNE-JUGE-IA.md, fin). */
async function etalonner(dossierDa: string): Promise<void> {
  const { juge, prefixe, etalon } = await jugeEtPrefixe(dossierDa);
  const passe = option("--passe") ?? "1";
  const fr = path.join(dossierDa, `etalonnage-${juge.modele}-${passe}.json`);
  const faits = fs.existsSync(fr) ? lireJson<Record<string, NoteA>>(fr) : {};
  const limite = Number(option("--limite") ?? "99");
  let n = 0;
  for (const d of etalon) {
    if (faits[d.id] || n >= limite) continue;
    const r = await juge.noter(`étalon ${d.id}`, prefixe, await enDataUrl(path.join(RACINE, d.fichier), 640));
    n++;
    if ("arret" in r) { console.log(`ARRÊT : ${r.arret}`); break; }
    if ("erreur" in r) { console.log(`${d.id} : non jugée (${r.erreur})`); continue; }
    faits[d.id] = r;
    fs.writeFileSync(fr, JSON.stringify(faits, null, 1));
    console.log(`${d.id} : IA ${score(r.notes)} ${verdict(r.notes)} · DA ${d.score_sur_100} ${d.verdict}`);
  }
  accord(etalon, faits);
}

const pearson = (a: number[], b: number[]): number => {
  const n = a.length; if (n < 3) return NaN;
  const ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  let s = 0, sa = 0, sb = 0;
  for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; }
  return sa && sb ? s / Math.sqrt(sa * sb) : NaN;
};

/** L'accord du juge avec le DA, tel quel : verdicts, refus manqués, écart et corrélation par critère, corrélation du score, biais. */
export function accord(etalon: DoubleEtalon[], faits: Record<string, NoteA>): Record<string, unknown> {
  const ls = etalon.filter((d) => faits[d.id]);
  const hors = ls.filter((d) => !EXEMPLES.includes(d.id));
  const ligne = (l: DoubleEtalon[]) => {
    const v = l.filter((d) => verdict(faits[d.id].notes) === d.verdict).length;
    const manques = l.filter((d) => d.verdict === "refuser" && verdict(faits[d.id].notes) === "garder").map((d) => d.id);
    const parCritere: Record<string, { n: number; ecart: number; biais: number; r: number }> = {};
    for (const c of CRITERES) {
      const p = l.filter((d) => d.notes[c] !== null && faits[d.id].notes[c] !== null);
      const a = p.map((d) => faits[d.id].notes[c] as number), b = p.map((d) => d.notes[c] as number);
      parCritere[c] = { n: p.length, ecart: p.length ? Math.round((a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / p.length) * 100) / 100 : NaN, biais: p.length ? Math.round((a.reduce((s, x, i) => s + x - b[i], 0) / p.length) * 100) / 100 : NaN, r: Math.round(pearson(a, b) * 100) / 100 };
    }
    const sIA = l.map((d) => score(faits[d.id].notes)), sDA = l.map((d) => d.score_sur_100);
    return { doubles: l.length, verdicts: `${v}/${l.length}`, refusManques: manques, correlationScore: Math.round(pearson(sIA, sDA) * 100) / 100, biaisScore: Math.round((sIA.reduce((s, x, i) => s + x - sDA[i], 0) / Math.max(1, l.length)) * 10) / 10, parCritere };
  };
  const r = { tout: ligne(ls), horsExemples: ligne(hors) };
  console.log(JSON.stringify(r, null, 1));
  return r;
}

/** LE TOUR : chaque variante SURVIVANTE des mesures gratuites est notée (consigne A, image de `--largeur` px, 1 024 par défaut) ;
 *  `--eliminees N` en note aussi N éliminées (pour vérifier que le juge les refuse aussi). Reprend là où il s'est arrêté. */
async function juger(dossierDa: string, tour: string): Promise<void> {
  const { juge, prefixe } = await jugeEtPrefixe(dossierDa);
  const dt = path.join(dossierDa, tour);
  const vs = lireJson<VarianteBanc[]>(path.join(dt, "variantes.json"));
  const fn = path.join(dt, `notes-${juge.modele}.json`);
  const faits = fs.existsSync(fn) ? lireJson<Record<string, NoteA>>(fn) : {};
  const nElim = Number(option("--eliminees") ?? "0");
  const elim = vs.filter((v) => v.elimine);
  const pas = Math.max(1, Math.floor(elim.length / Math.max(1, nElim)));
  const aNoter = [...vs.filter((v) => !v.elimine), ...(nElim ? elim.filter((_, i) => i % pas === 0).slice(0, nElim) : [])];
  const largeur = Number(option("--largeur") ?? "1024");
  for (const v of aNoter) {
    if (faits[v.id]) continue;
    const r = await juge.noter(`${tour} ${v.id}`, prefixe, await enDataUrl(path.join(dt, v.image), largeur));
    if ("arret" in r) { console.log(`ARRÊT : ${r.arret}`); break; }
    if ("erreur" in r) { console.log(`${v.id} : non jugée (${r.erreur})`); continue; }
    faits[v.id] = r;
    fs.writeFileSync(fn, JSON.stringify(faits, null, 1));
    console.log(`${v.id} ${v.etiquettes.sorte} : ${score(r.notes)} ${verdict(r.notes)}${v.elimine ? ` (éliminée : ${v.elimine.slice(0, 60)})` : ""}`);
  }
}

/** LES PAIRES (consigne B, deux ordres) : `--paires <fichier.json>` = [{ "regle": "R03", "a": "<id variante>", "b": "<id>" }] ; A = la règle.
 *  Le gagnant qui change avec l'ordre vaut « égalité » (consigne du DA). */
async function paires(dossierDa: string, tour: string): Promise<void> {
  const { juge } = await jugeEtPrefixe(dossierDa);
  const texte = consigne(path.join(dossierDa, "CONSIGNE-JUGE-IA.md"), "Consigne B");
  const dt = path.join(dossierDa, tour);
  const vs = new Map(lireJson<VarianteBanc[]>(path.join(dt, "variantes.json")).map((v) => [v.id, v]));
  const ps = lireJson<{ regle: string; a: string; b: string }[]>(path.resolve(option("--paires")!));
  const fr = path.join(dt, `paires-${juge.modele}.json`);
  const faits = fs.existsSync(fr) ? lireJson<Record<string, { regle: string; a: string; b: string; ab: unknown; ba: unknown; issue: string }>>(fr) : {};
  const largeur = Number(option("--largeur") ?? "1024");
  for (const p of ps) {
    const cle = `${p.regle}|${p.a}|${p.b}`;
    if (faits[cle]) continue;
    const ia = await enDataUrl(path.join(dt, vs.get(p.a)!.image), largeur), ib = await enDataUrl(path.join(dt, vs.get(p.b)!.image), largeur);
    const ab = await juge.comparer(`${tour} paire ${cle} (A en X)`, texte, ia, ib);
    if ("arret" in ab) { console.log(`ARRÊT : ${ab.arret}`); break; }
    const ba = await juge.comparer(`${tour} paire ${cle} (A en Y)`, texte, ib, ia);
    if ("arret" in ba) { console.log(`ARRÊT : ${ba.arret}`); break; }
    const g1 = "erreur" in ab ? null : ab.gagnante === "X" ? "a" : ab.gagnante === "Y" ? "b" : "egalite";
    const g2 = "erreur" in ba ? null : ba.gagnante === "Y" ? "a" : ba.gagnante === "X" ? "b" : "egalite";
    const issue = g1 && g1 === g2 ? g1 : "egalite";
    faits[cle] = { ...p, ab, ba, issue };
    fs.writeFileSync(fr, JSON.stringify(faits, null, 1));
    console.log(`${cle} : ${issue} (${g1} / ${g2})`);
  }
}

/* ─────────────────────────── les constats par étiquette ─────────────────────────── */

const classeNombre = (n: number) => (n === 1 ? "1 photo" : n === 2 ? "2 photos" : n <= 4 ? "3-4 photos" : "5+ photos");
const tranche = (x: number) => (x >= 0.45 ? "≥45 %" : x >= 0.25 ? "25-45 %" : "<25 %");
/** Les dimensions lues sur chaque variante (étiquettes, puis contexte des photos pour les croisements). */
export const DIMENSIONS: Record<string, (v: VarianteBanc) => string> = {
  sorte: (v) => v.etiquettes.sorte,
  niveau: (v) => `niveau ${v.etiquettes.niveauVu}`,
  forme: (v) => v.etiquettes.forme,
  fond: (v) => v.etiquettes.fond,
  texte: (v) => (v.etiquettes.texte ? "avec texte" : "sans texte"),
  pleinesPages: (v) => (v.etiquettes.pleineDouble ? "pleine double" : `${Math.min(2, v.etiquettes.pleinesPages)} pleine(s) page(s)`),
  plusGrande: (v) => `plus grande photo ${tranche(v.etiquettes.plusGrandePart)} de la double`,
  miroir: (v) => (v.etiquettes.miroir ? "miroir" : "sens dessiné"),
  admise: (v) => (v.etiquettes.admise === "admise" ? "admise par CG" : `écartée par ${v.etiquettes.admise}`),
  origine: (v) => (v.etiquettes.gabarit.includes("PB1-") || v.etiquettes.gabarit.includes("OS1-") ? "bibliothèque" : "éditeur"),
  reconnaissable: (v) => (v.etiquettes.reconnaissable ? "reconnaissable" : "discret"),
};
export const CROISEMENTS: Record<string, (v: VarianteBanc) => string> = {
  nombre: (v) => classeNombre(v.contexte.nombre), banc: (v) => v.banc, personnes: (v) => (v.contexte.personnes ? "avec personnes" : "sans personne"),
  orientation: (v) => (/^P+$/.test(v.contexte.orientations) ? "toutes verticales" : /^L+$/.test(v.contexte.orientations) ? "toutes couchées" : "mêlées"),
};

export type Constat = { dimension: string; valeur: string; croisement: string; groupe: string; n: number; doubles: number; ecartMoyen: number; gagne: number; perd: number; bancs: string[] };

/** Pour chaque étiquette : l'écart moyen de sa note à la moyenne de SA double (mêmes photos), et sur combien de doubles sa meilleure
 *  variante bat la meilleure des autres valeurs (gagne / perd). Croisé par nombre de photos, banc, personnes, orientation. */
export function constats(vs: VarianteBanc[], notes: Record<string, NoteA>): Constat[] {
  const notees = vs.filter((v) => notes[v.id] && !v.elimine);
  const parDouble = new Map<string, VarianteBanc[]>();
  for (const v of notees) { const k = `${v.banc}|${v.planche}`; parDouble.set(k, [...(parDouble.get(k) ?? []), v]); }
  const sc = (v: VarianteBanc) => score(notes[v.id].notes);
  const out: Constat[] = [];
  for (const [croisement, fc] of [["tout", () => "tout"] as [string, (v: VarianteBanc) => string], ...Object.entries(CROISEMENTS)]) {
    for (const [dim, fd] of Object.entries(DIMENSIONS)) {
      const acc = new Map<string, { ecarts: number[]; doubles: Set<string>; gagne: number; perd: number; bancs: Set<string> }>();
      for (const [k, l] of parDouble) {
        if (l.length < 2) continue;
        const moy = l.reduce((s, v) => s + sc(v), 0) / l.length;
        const valeurs = new Set(l.map(fd));
        for (const v of l) {
          const cle = `${fd(v)}§${fc(v)}`;
          const a = acc.get(cle) ?? { ecarts: [], doubles: new Set(), gagne: 0, perd: 0, bancs: new Set() };
          a.ecarts.push(sc(v) - moy); a.doubles.add(k); a.bancs.add(v.banc); acc.set(cle, a);
        }
        if (valeurs.size < 2) continue;
        for (const val of valeurs) {
          const best = Math.max(...l.filter((v) => fd(v) === val).map(sc)), autre = Math.max(...l.filter((v) => fd(v) !== val).map(sc));
          const a = acc.get(`${val}§${fc(l[0])}`);
          if (!a) continue;
          if (best > autre) a.gagne++; else if (best < autre) a.perd++;
        }
      }
      for (const [cle, a] of acc) {
        const [valeur, groupe] = cle.split("§");
        out.push({ dimension: dim, valeur, croisement, groupe, n: a.ecarts.length, doubles: a.doubles.size, ecartMoyen: Math.round((a.ecarts.reduce((x, y) => x + y, 0) / a.ecarts.length) * 10) / 10, gagne: a.gagne, perd: a.perd, bancs: [...a.bancs] });
      }
    }
  }
  return out;
}

async function bilan(dossierDa: string, tour: string): Promise<void> {
  const dt = path.join(dossierDa, tour);
  const modele = option("--modele") ?? "gpt-5.1";
  const vs = lireJson<VarianteBanc[]>(path.join(dt, "variantes.json"));
  const notes = lireJson<Record<string, NoteA>>(path.join(dt, `notes-${modele}.json`));
  const cs = constats(vs, notes);
  fs.writeFileSync(path.join(dt, "constats.json"), JSON.stringify(cs, null, 1));
  const L = [`# Constats ${tour} (${modele}) : écart à la moyenne de la double, gagne / perd`, "", "| croisement | groupe | dimension | valeur | variantes | doubles | écart moyen | gagne | perd | bancs |", "|---|---|---|---|---|---|---|---|---|---|"];
  for (const c of cs.filter((x) => x.doubles >= 2).sort((a, b) => a.croisement.localeCompare(b.croisement) || a.groupe.localeCompare(b.groupe) || a.dimension.localeCompare(b.dimension) || b.ecartMoyen - a.ecartMoyen)) L.push(`| ${c.croisement} | ${c.groupe} | ${c.dimension} | ${c.valeur} | ${c.n} | ${c.doubles} | ${c.ecartMoyen} | ${c.gagne} | ${c.perd} | ${c.bancs.join(", ")} |`);
  /* le témoin contre la meilleure variante de sa double */
  L.push("", "## Le témoin (la pose d'aujourd'hui) contre la meilleure variante de sa double", "", "| double | témoin | meilleure | sa sorte | ses étiquettes |", "|---|---|---|---|---|");
  const parDouble = new Map<string, VarianteBanc[]>();
  for (const v of vs.filter((x) => notes[x.id] && !x.elimine)) { const k = `${v.banc}|${v.planche}`; parDouble.set(k, [...(parDouble.get(k) ?? []), v]); }
  for (const [k, l] of parDouble) {
    const t = l.find((v) => v.etiquettes.sorte === "temoin");
    const b = [...l].sort((x, y) => score(notes[y.id].notes) - score(notes[x.id].notes))[0];
    L.push(`| ${k} | ${t ? score(notes[t.id].notes) : "éliminé"} | ${score(notes[b.id].notes)} | ${b.etiquettes.sorte} | niveau ${b.etiquettes.niveauVu}, ${b.etiquettes.forme}, fond ${b.etiquettes.fond}, ${b.etiquettes.texte ? "texte" : "sans texte"}, ${b.etiquettes.gabarit} |`);
  }
  fs.writeFileSync(path.join(dt, "CONSTATS.md"), L.join("\n") + "\n");
  console.log(L.slice(0, 4).join("\n"));
  console.log(`${cs.length} constats écrits ; ${parDouble.size} doubles`);
}

async function main(): Promise<void> {
  const [cmd, f] = process.argv.slice(2);
  if (cmd === "accord") {
    const et = lireJson<{ doubles: DoubleEtalon[] }>(path.join(path.resolve(f), "ETALON.json")).doubles;
    const faits = lireJson<Record<string, NoteA>>(path.resolve(option("--fichier")!));
    /* --avec-mesures <variantes du rejeu> : le JUGE COMBINÉ, la mesure gratuite du blanc mort (CG-16) force « blanc » à 0 avant le verdict */
    const dv = option("--avec-mesures");
    if (dv) {
      const col: Record<string, string> = { a: "D-revue-DA-complete", b: "E-niveau-2", c: "F-niveau-3" };
      for (const d of et) {
        if (!faits[d.id]) continue;
        const m = lireJson<{ magazine: Magazine }>(path.join(path.resolve(dv), col[d.id[0]], "premier-jet.json")).magazine;
        if (mesuresPlanche(m, d.double).blancMort) faits[d.id] = { ...faits[d.id], notes: { ...faits[d.id].notes, blanc: 0 } };
      }
    }
    const r = accord(et, faits);
    if (option("--ecrire")) fs.writeFileSync(path.resolve(option("--ecrire")!), JSON.stringify(r, null, 1));
    return;
  }
  if (cmd === "bilan") return bilan(path.resolve(f), option("--tour") ?? "tour-1");
  if (cmd === "etalonner") return etalonner(path.resolve(f));
  if (cmd === "juger") return juger(path.resolve(f), option("--tour") ?? "tour-1");
  if (cmd === "paires") return paires(path.resolve(f), option("--tour") ?? "tour-1");
  if (!cmd || !f) { console.error("usage : banc-ab.ts variantes <config.json>"); process.exit(2); }
  const conf = lireJson<Config>(f);
  const base = path.dirname(path.resolve(f));
  if (cmd === "variantes") return variantes(conf, base);
  if (cmd === "rejouer") return rejouer(conf as ConfigRejeu, base);
  console.error(`commande inconnue : ${cmd}`); process.exit(2);
}
if (process.argv[1] && /banc-ab\.ts$/.test(process.argv[1])) void main();
