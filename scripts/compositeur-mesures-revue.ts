/**
 * LES MESURES DE LA REVUE DU DA (01/12/2026) : ce que la revue du directeur artistique (DA-11 à DA-18) compte, relu sur les sorties
 * d'un rejeu (`compositeur-rejeu.ts --matrice`). Lecture seule ; écrit `mesures-revue.json` dans le dossier du rejeu.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/compositeur-mesures-revue.ts <banc> <projet> <dossier des variantes> <variante> [<variante>…]
 *
 * Pour chaque variante : fautes dures et signaux par type ; photos non posées et leur raison ; doubles « à rebours » (la photo la plus tôt
 * sur la page de droite, ou dans la moitié droite d'une double) ; cadres de texte vides hors photo (bandes vides) ; photos sous 35 cm² ;
 * titres qui sont une ville du GPS ; paires à une minute coupées (deux doubles ou deux pages) ; groupe du projet ; couvertures ; dernière page.
 * Aucun réseau, rien en base, aucun nom de client ici.
 */

import fs from "node:fs";
import path from "node:path";
import { cadresDe, type Disposition, type Magazine } from "@/lib/mise-en-page/magazine";
import { REGLAGES_POSE, REGLAGES_V2 } from "@/lib/mise-en-page/compositeur";
import { PAGE_L } from "@/lib/mise-en-page/geometrie";

type J = Record<string, unknown>;
const lire = <X>(f: string): X => JSON.parse(fs.readFileSync(f, "utf8")) as X;
const [banc, projet, dossier, ...variantes] = process.argv.slice(2);
if (!banc || !projet || !dossier || !variantes.length) { console.error("usage : compositeur-mesures-revue.ts <banc> <projet> <variantes> <variante>…"); process.exit(2); }

type PhotoBanc = { fichier: string; nom: string; c1: { date: string | null; ville?: string | null } };
const photos = lire<PhotoBanc[]>(path.join(banc, "sorties", projet, "passe-1", "photos.json"));
const parId = new Map(photos.map((p) => [p.fichier.slice(0, 3), p]));
const nom = (id: string) => (parId.get(id)?.nom ?? id).replace(/\.[^.]+$/, "");
const temps = (id: string) => { const d = parId.get(id)?.c1.date; return d ? Date.parse(`${d.slice(0, 19)}Z`) : null; };
const villes = new Set(photos.map((p) => p.c1.ville).filter((v): v is string => !!v));
const MOITIE_MM = PAGE_L;
const PART_SUR_PHOTO = 0.5;

type Selection = { selection: { photos: { id: string; etat: string; raison: string; detail?: string; note: number }[] }; controle: { fautes: { faute: string; ou: string; detail: string }[]; signaux: { faute: string; ou: string; detail: string }[] }; decisions: { quoi: string; ou: string; detail: string }[] };
type Jet = { magazine: Magazine };

const compter = (l: string[]) => Object.fromEntries([...l.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]));
const inter = (a: { x: number; y: number; l: number; h: number }, b: { x: number; y: number; l: number; h: number }) => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

function mesurer(v: string): J {
  const s = lire<Selection>(path.join(dossier, v, "selection.json"));
  const m = lire<Jet>(path.join(dossier, v, "premier-jet.json")).magazine;
  const placeDe = new Map<string, { planche: number; page: "gauche" | "droite" }>();
  const rebours: string[] = [], bandes: string[] = [], vignettes: string[] = [], titresVille: string[] = [];
  m.planches.forEach((pl, i) => {
    const parts: [Disposition, "double" | "gauche" | "droite"][] = pl.mode === "double" ? (pl.double ? [[pl.double, "double"]] : []) : ([[pl.gauche, "gauche"], [pl.droite, "droite"]] as const).filter((x): x is [Disposition, "gauche" | "droite"] => !!x[0]);
    const cote = new Map<string, "gauche" | "droite">();
    for (const [d, cible] of parts) {
      const cadres = cadresDe(d, cible);
      const ph = cadres.filter((c) => c.role === "photo");
      const tx = cadres.filter((c) => c.role !== "photo");
      ph.forEach((c, k) => {
        const id = d.photos[k]?.photoId;
        if (!id) return;
        const page = c.x + c.l / 2 < MOITIE_MM ? "gauche" : "droite";
        cote.set(id, page); placeDe.set(id, { planche: i, page });
        if ((c.l * c.h) / 100 < REGLAGES_POSE.AIRE_MIN_CM2) vignettes.push(`${nom(id)} ${Math.round((c.l * c.h) / 100)} cm² (planche ${i})`);
      });
      tx.forEach((c, k) => {
        const t = d.textes[k]?.contenu.trim() ?? "";
        const surPhoto = ph.some((f) => inter(c, f) > PART_SUR_PHOTO * c.l * c.h);
        if (!t && !surPhoto) bandes.push(`planche ${i} ${d.templateId}`);
        if (t && villes.has(t)) titresVille.push(`planche ${i} : ${t}`);
      });
    }
    const g = [...cote].filter(([, c]) => c === "gauche").map(([id]) => temps(id)).filter((x): x is number => x !== null);
    const dr = [...cote].filter(([, c]) => c === "droite").map(([id]) => temps(id)).filter((x): x is number => x !== null);
    if (g.length && dr.length && Math.min(...dr) < Math.min(...g)) rebours.push(`planche ${i}`);
  });
  /* les paires à une minute (DA-18) : posées toutes les deux, mais sur deux doubles ou deux pages */
  const datees = photos.filter((p) => p.c1.date).sort((a, b) => (a.c1.date! < b.c1.date! ? -1 : 1));
  const coupees: string[] = [];
  for (let k = 0; k + 1 < datees.length; k++) {
    const a = datees[k].fichier.slice(0, 3), b = datees[k + 1].fichier.slice(0, 3);
    if ((temps(b)! - temps(a)!) / 1000 > REGLAGES_V2.PAIRE_SECONDES) continue;
    const pa = placeDe.get(a), pb = placeDe.get(b);
    if (pa && pb && (pa.planche !== pb.planche || pa.page !== pb.page)) coupees.push(`${nom(a)} / ${nom(b)} (${pa.planche === pb.planche ? "pli" : "deux doubles"})`);
  }
  /* 01/12 au soir (DA-20) : les RUPTURES du temps : une planche du milieu dont la photo la plus tôt est prise avant la plus tardive des
     planches d'avant (une ouverture plus tardive que la double qui la suit en est une) */
  const ruptures: string[] = [];
  let tardive = -Infinity;
  m.planches.slice(1, -1).forEach((pl, k) => {
    const ts = [pl.double, pl.gauche, pl.droite].flatMap((x) => x?.photos ?? []).map((a) => (a.photoId ? temps(a.photoId) : null)).filter((x): x is number => x !== null);
    if (!ts.length) return;
    if (Math.min(...ts) < tardive) ruptures.push(`planche ${k + 1}`);
    tardive = Math.max(tardive, ...ts);
  });
  /* DA-19 : les groupes d'un même motif (le journal du compositeur) restés sur plusieurs doubles */
  const motifsCoupes = s.decisions.filter((x) => x.quoi === "motif" && !x.detail.includes("sur la même double")).map((x) => `${x.ou} : ${x.detail.split(" : même motif")[0]}`);
  const d = (q: string) => s.decisions.find((x) => x.ou === q || x.quoi === q)?.detail ?? "";
  const derniere = m.planches[m.planches.length - 1]?.gauche?.photos[0]?.photoId;
  return {
    variante: v, pages: 2 * (m.planches.length - 1),
    posees: s.selection.photos.filter((p) => p.etat === "posee").length,
    fautes: s.controle.fautes.length, fautesParType: compter(s.controle.fautes.map((f) => f.faute)),
    signaux: s.controle.signaux.length, signauxParType: compter(s.controle.signaux.map((f) => f.faute)),
    nonPosees: s.selection.photos.filter((p) => p.etat !== "posee").map((p) => `${nom(p.id)} · ${p.etat} · ${p.detail ?? p.raison}`),
    rebours, bandesVides: bandes, vignettes, titresVille, pairesCoupees: coupees,
    groupe: d("groupe du projet"), derniere: derniere ? nom(derniere) : null, ruptures, motifsCoupes,
    page1: m.planches[0]?.droite?.photos[0]?.photoId ? nom(m.planches[0].droite.photos[0].photoId) : null,
    couvertures: [m.couverture, ...(m.couverturesProposees ?? [])].filter(Boolean).map((c) => `${c!.templateId} : ${c!.photos.map((a) => (a.photoId ? nom(a.photoId) : "-")).join(" + ")}`),
    sousPlancherPosees: s.selection.photos.filter((p) => p.etat === "posee" && p.note < REGLAGES_V2.PLANCHER_PAGE_SEULE).map((p) => `${nom(p.id)} ${p.note}`),
  };
}

const out = variantes.map(mesurer);
fs.writeFileSync(path.join(dossier, "mesures-revue.json"), JSON.stringify(out, null, 1));
for (const x of out) console.log(`${String(x.variante).padEnd(20)} ${x.pages} p · ${x.posees} posées · fautes ${x.fautes} · signaux ${x.signaux} · rebours ${(x.rebours as string[]).length} · bandes vides ${(x.bandesVides as string[]).length} · vignettes ${(x.vignettes as string[]).length} · lieux écrits ${(x.titresVille as string[]).length} · paires coupées ${(x.pairesCoupees as string[]).length} · dernière ${x.derniere}`);
