/**
 * Les tests de la TRACE D'UNE ANALYSE (30/11/2026, `compositeur/trace.ts`), lancés par `verif-atelier.ts`. Sans base, sans réseau, sans
 * photo : les lots fabriqués de `verif-mep-compositeur.ts`, composés en v1 (le témoin) et en v2.1 (ce que l'éditeur compose).
 * Ce qui est contrôlé : chaque photo du dossier y est une fois ; chaque photo non posée a une raison et au moins une règle ; une posée
 * a sa place ; aucun pixel ni aucune boîte de visage (D29) ; l'aller-retour JSON ; le validateur refuse l'énorme et le malformé ; le
 * déterminisme hors date ; la proposition refaite pour l'écran ; la route (garde, table, clé, bornes) et le client (échec silencieux).
 */

import { readFileSync } from "node:fs";
import { composerSur, REGLAGES_EDITEUR, type EntreeCompo } from "@/lib/mise-en-page/compositeur";
import {
  FORMAT_TRACE, PREFIXE_CLE_TRACE, TRACE_OCTETS_MAX, TRACE_PHOTOS_MAX, cleEcranValide, lireTrace, resultatDeTrace, traceDe, versionColonneTrace, type TraceAnalyse,
} from "@/lib/mise-en-page/compositeur/trace";
import { versionRegles } from "@/lib/mise-en-page/regles";
import { entree, feteDeNuit, minuscule, rafales, sansDate, voyageLarge } from "./verif-mep-compositeur";

type Ok = (nom: string, reussi: boolean) => void;

const LOTS: [string, () => EntreeCompo][] = [
  ["voyage large", () => entree(voyageLarge(), { fiche: { theme: "road_trip" } })],
  ["fête de nuit", () => entree(feteDeNuit(), { fiche: { ambiance: "stylise" } })],
  ["sans date", () => entree(sansDate())],
  ["rafales", () => entree(rafales(), { piles: 3 })],
  ["minuscule", () => entree(minuscule())],
];

export async function verifierMepTrace(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("Trace de l'analyse (30/11) : pourquoi chaque photo est posée ou laissée, gardée en base");
  const vr = versionRegles();
  const lumi = { moyenne: 120, noirs: 0.01, blancs: 0.02 };
  let premiere: TraceAnalyse | null = null;

  for (const version of ["v1", "v2"] as const) {
    for (const [nom, fab] of LOTS) {
      const e0 = fab();
      const e: EntreeCompo = version === "v2" ? { ...e0, v2: REGLAGES_EDITEUR, corrections: { marques: { coeurs: [e0.photos[0].id] } } } : e0;
      const issue = composerSur(e);
      if (!issue.ok) { ok(`trace ${version} · ${nom} : la composition aboutit (${issue.technique})`, false); continue; }
      const mesures = Object.fromEntries(e.photos.map((p) => [p.id, { lumi }]));
      const t = traceDe(issue.r, e, { versionRegles: vr, quand: "2026-11-30T10:00:00.000Z", mesures, dollars: 0.12 });
      premiere ??= t;
      const ids = t.photos.map((p) => p.id);
      ok(`trace ${version} · ${nom} : chaque photo du dossier y est une fois (${ids.length})`, ids.length === e.photos.length && new Set(ids).size === ids.length && e.photos.every((p) => ids.includes(p.id)));
      const nonPosees = t.photos.filter((p) => p.etat !== "posee");
      ok(`trace ${version} · ${nom} : chaque non-posée a une raison et au moins une règle (${nonPosees.length})`, nonPosees.every((p) => p.raison.trim().length > 0 && p.regles.length > 0 && p.regles.every((r) => r.trim().length > 0)));
      ok(`trace ${version} · ${nom} : chaque posée a sa place (planche, gabarit) et une règle`, t.photos.filter((p) => p.etat === "posee").every((p) => !!p.place && p.place.planche >= 0 && !!p.place.gabarit && p.regles.length > 0));
      ok(`trace ${version} · ${nom} : le compte suit la sélection du compositeur`, (["posee", "couverture", "reserve", "ecartee"] as const).every((k) => t.compte[k] === issue.r.selection.compte[k]));
      ok(`trace ${version} · ${nom} : les tags lus sont là (visages COMPTÉS, netteté, lumière)`, t.photos.every((p) => !!p.tags && typeof p.tags.visages === "number" && typeof p.tags.nettete === "number" && p.tags.lumiere?.moyenne === 120));
      const json = JSON.stringify(t);
      ok(`trace ${version} · ${nom} : ni pixel, ni boîte de visage, ni image (D29)`, !/data:image|"visages":\[|"zone":|"palette":|"chaleur":|"empreinte":/.test(json));
      const relu = lireTrace(JSON.parse(json));
      ok(`trace ${version} · ${nom} : aller-retour JSON relu à l'identique`, relu.ok && JSON.stringify(relu.trace) === json);
      const issue2 = composerSur({ ...e, quand: "2027-01-01T00:00:00.000Z" });
      const t2 = issue2.ok ? traceDe(issue2.r, e, { versionRegles: vr, quand: "2027-01-01T00:00:00.000Z", mesures, dollars: 0.12 }) : null;
      ok(`trace ${version} · ${nom} : déterministe hors date`, !!t2 && JSON.stringify({ ...t2, quand: "" }) === JSON.stringify({ ...t, quand: "" }));
      if (version === "v2") ok(`trace v2 · ${nom} : les cinq notes et leurs crans`, t.photos.filter((p) => p.etat !== "ecartee" || p.notes).every((p) => !p.notes || Object.keys(p.notes).length === 5));
      const res = resultatDeTrace(t);
      ok(`trace ${version} · ${nom} : « Posées et laissées » se refait depuis la trace`, res.selection.photos.length === t.photos.length && res.selection.photos.every((p, i) => p.raison === t.photos[i].raison && p.etat === t.photos[i].etat) && res.chapitres.length === t.chapitres.length);
      ok(`trace ${version} · ${nom} : versions des règles, des réglages et des seuils`, t.versionRegles === vr && /^r[0-9a-f]{8}$/.test(t.versionReglages) && /^c[0-9a-f]{8}$/.test(t.versionCompositeur.seuils) && t.versionCompositeur.moteur === (version === "v2" ? 2 : 1));
      ok(`trace ${version} · ${nom} : la fiche saisie, devinée et effective`, !!t.fiche.saisie && !!t.fiche.devinee && !!t.fiche.effective && (nom !== "voyage large" || t.fiche.effective.theme === "road_trip"));
    }
  }

  /* le validateur : il refuse le malformé et l'énorme, il ne jette jamais */
  const t = premiere!;
  const avec = (f: (x: Record<string, unknown>) => void): unknown => { const x = JSON.parse(JSON.stringify(t)) as Record<string, unknown>; f(x); return x; };
  const refuse = (x: unknown): boolean => { try { return !lireTrace(x).ok; } catch { return false; } };
  ok("trace : le validateur refuse ce qui n'est pas une trace (null, tableau, texte, autre format, autre version)", [null, [], "trace", 12, avec((x) => { x.format = "autre"; }), avec((x) => { x.version = 2; })].every(refuse));
  ok("trace : le validateur refuse une clé inconnue à la racine", refuse(avec((x) => { x.pixels = "…"; })));
  ok("trace : le validateur refuse une photo sans id, en double, d'état inconnu", [
    avec((x) => { (x.photos as Record<string, unknown>[])[0].id = ""; }),
    avec((x) => { (x.photos as unknown[]).push((x.photos as unknown[])[0]); }),
    avec((x) => { (x.photos as Record<string, unknown>[])[0].etat = "perdue"; }),
  ].every(refuse));
  ok("trace : le validateur refuse des boîtes de visage dans les tags (D29)", refuse(avec((x) => { ((x.photos as Record<string, unknown>[])[0].tags as Record<string, unknown>).visages = [{ x: 0.1, y: 0.1, l: 0.1, h: 0.1 }]; })));
  ok("trace : le validateur refuse un cran inconnu et une date illisible", [
    avec((x) => { (x.photos as Record<string, unknown>[])[0].notes = { technique: { valeur: 0.5, cran: "superbe" } }; }),
    avec((x) => { x.quand = "hier"; }),
  ].every(refuse));
  const enorme = avec((x) => { (x.photos as Record<string, unknown>[])[0].detail = "x".repeat(TRACE_OCTETS_MAX); });
  ok("trace : le validateur refuse l'énorme (plus de 2,5 Mo)", refuse(enorme));
  ok("trace : le validateur refuse plus de 3 000 photos", refuse(avec((x) => { x.photos = Array.from({ length: TRACE_PHOTOS_MAX + 1 }, (_, i) => ({ ...(x.photos as Record<string, unknown>[])[0], id: `p${i}` })); })));
  ok("trace : le validateur refuse un texte trop long", refuse(avec((x) => { (x.photos as Record<string, unknown>[])[0].raison = "y".repeat(5000); })));
  ok("trace : format et version de colonne", t.format === FORMAT_TRACE && versionColonneTrace(t).startsWith("trace-v1 g"));

  /* les clés : seules celles de l'éditeur */
  ok("trace : clé d'écran admise (dossier, édition, libre)", ["dossier:" + "a".repeat(32), "edition:0616d278-0000-4000-8000-000000000000:11111111-2222-4333-8444-555555555555", "libre:abc-123"].every(cleEcranValide));
  ok("trace : clé d'écran refusée (vide, token court, préfixe inconnu, trop longue, injection)", ["", "dossier:court", "numero:" + "a".repeat(32), "libre:" + "x".repeat(200), "libre:a,b", "edition:x:y", 12, null].every((c) => !cleEcranValide(c)));
  ok("trace : préfixe de clé distinct des instantanés d'export", PREFIXE_CLE_TRACE === "trace:");

  /* la proposition de couverture d'un autre module, lue sans rien supposer de sa forme */
  const issue0 = composerSur(entree(voyageLarge()));
  /* le résultat SANS les propositions de C22, pour lire le repli (`couverturesProposees`) et la couverture posée seule */
  const issue = issue0.ok ? { ok: true as const, r: (({ propositionsCouverture: _p, ...reste }) => { void _p; return reste; })(issue0.r) } : issue0;
  if (issue.ok) {
    const r = { ...issue.r, couverturesProposees: [{ premiere: ["v1"], quatrieme: [], raison: "la plus forte du lot", regles: ["M-03"] }, { photos: ["v2"], pourquoi: "un paysage sans personne" }, { rien: true }, "texte"] } as typeof issue.r;
    const tc = traceDe(r, entree(voyageLarge()), { versionRegles: vr, quand: "2026-11-30T10:00:00.000Z" });
    const rc = { ...issue.r, propositionsCouverture: [{ type: "groupe", gabarit: "CV-01", raison: "tout le groupe (M-04)", place: "active" as const, premiere: ["v3"], quatrieme: ["v4"] }] };
    const tcp = traceDe(rc, entree(voyageLarge()), { versionRegles: vr, quand: "2026-11-30T10:00:00.000Z" });
    ok("trace : `propositionsCouverture` (C22) reprises avec type, place, gabarit, raison et règle citée", tcp.couverturesProposees.length === 1 && tcp.couverturesProposees[0].type === "groupe" && tcp.couverturesProposees[0].place === "active" && tcp.couverturesProposees[0].gabarit === "CV-01" && tcp.couverturesProposees[0].regles.includes("M-04") && lireTrace(JSON.parse(JSON.stringify(tcp))).ok);
    ok("trace : couvertures proposées reprises avec leur raison (les malformées ignorées)", tc.couverturesProposees.length === 2 && tc.couverturesProposees[0].raison === "la plus forte du lot" && tc.couverturesProposees[1].premiere[0] === "v2" && lireTrace(JSON.parse(JSON.stringify(tc))).ok);
    if (issue0.ok && issue0.r.propositionsCouverture?.length) {
      const avecC22 = traceDe(issue0.r, entree(voyageLarge()), { versionRegles: vr, quand: "2026-11-30T10:00:00.000Z" });
      ok("trace : les propositions de couverture du compositeur (C22) sont dans la trace, chacune avec une raison", avecC22.couverturesProposees.length === Math.min(12, issue0.r.propositionsCouverture.length) && avecC22.couverturesProposees.every((c) => c.raison.length > 0 && c.premiere.length > 0));
    }
    const sans = traceDe(issue.r, entree(voyageLarge()), { versionRegles: vr, quand: "2026-11-30T10:00:00.000Z" });
    ok("trace : sans proposition, la couverture posée est citée", !issue.r.couverture || (sans.couverturesProposees.length === 1 && sans.couverturesProposees[0].raison.length > 0));
  } else ok("trace : le voyage large se compose", false);

  /* la route et le client, relus dans le code */
  const route = readFileSync("src/app/api/admin/atelier/mise-en-page/traces/route.ts", "utf8");
  ok("trace · route : garde admin dans GET et POST", (route.match(/quiEstConnecteRequete\(request\)/g) ?? []).length === 2);
  ok("trace · route : corps borné, trace relue, clé relue", route.includes("lireCorpsBorne(request, TAILLE_MAX)") && route.includes("lireTrace(corps.trace)") && route.includes("cleTraceValide(corps.cle)"));
  ok("trace · route : seule table écrite mep_instantanes, en insertion (une ligne par composition)", (route.match(/\.insert\(/g) ?? []).length === 1 && route.includes('.from("mep_instantanes")\n      .insert(') && !/\.(update|upsert|delete)\(/.test(route));
  ok("trace · route : table absente = 503 nommé en écriture, trace nulle en lecture", route.includes("tableMepAbsente(error.code)) return refus(503") && route.includes("trace: null, traces: [], migration: false"));
  ok("trace · route : la liste des précédentes sans leur contenu", route.includes('.select("id, version, qui, created_at")'));
  const client = readFileSync("src/app/admin/atelier/mise-en-page/[id]/composerClient.ts", "utf8");
  const ecran = readFileSync("src/app/admin/atelier/mise-en-page/[id]/Composer.tsx", "utf8");
  ok("trace · client : l'envoi ne jette jamais et se dit en console", /export async function envoyerTrace[\s\S]{0,900}catch \(err\)[\s\S]{0,120}console\.warn/.test(client));
  ok("trace · client : la fabrication est sous try, composer ne dépend pas d'elle", /function tracer\([\s\S]{0,400}try \{[\s\S]{0,300}traceDe\([\s\S]{0,300}catch \(err\)/.test(ecran));
  ok("trace · client : une composition aboutie part (analyse, Mise en page, autre taille, M-10)", (ecran.match(/tracer\(cleProjet, /g) ?? []).length >= 4);
  ok("trace · client : sans proposition locale, la dernière trace de la base remplit l'écran", client.includes("const t = await lireDerniereTrace(cle);") && client.includes("o.proposition = propositionDeTrace(t)"));
  ok("trace · client : la proposition de la base ne se prend jamais pour l'intérieur chargé", client.includes('EMPREINTE_BASE = "base"') && client.includes("empreinte: EMPREINTE_BASE"));
}
