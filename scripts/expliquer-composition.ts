/**
 * EXPLIQUER UNE COMPOSITION (30/11/2026) : pourquoi la machine a posé, gardé en réserve ou écarté chaque photo d'un dossier, lu dans la
 * dernière trace enregistrée (`compositeur/trace.ts`, table `mep_instantanes`, clé `trace:<clé d'écran>`).
 *
 *     npx tsx --tsconfig tsconfig.json scripts/expliquer-composition.ts <id de mise en page | token du dossier | clé d'écran> [--toutes]
 *
 * ⚠️ LIT LA BASE DE PRODUCTION (`.env.local` : la base est unique). LECTURE SEULE : aucune écriture, aucun mail, aucun tiers.
 * Sans argument valide, sans la table ou sans trace, il le dit et s'arrête.
 *
 * Imprime en français : la composition (date, versions, taille, profil, fiche), puis par chapitre chaque photo, son état, sa raison, ses
 * règles et ses notes ; puis les photos laissées (réserve, écartées) avec leur raison ; puis les couvertures proposées ; puis le contrôle.
 * `--toutes` liste en plus les traces précédentes du même projet (dates et versions des règles), pour comparer.
 */

import { readFileSync } from "node:fs";
for (const l of (() => { try { return readFileSync(".env.local", "utf8").split("\n"); } catch { return []; } })()) {
  const m = /^([A-Z_]+)=(.*)$/.exec(l);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}

import { PREFIXE_CLE_TRACE, cleEcranValide, lireTrace, type PhotoTrace, type TraceAnalyse } from "@/lib/mise-en-page/compositeur/trace";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{32}$/;
const MOT_ETAT: Readonly<Record<PhotoTrace["etat"], string>> = { posee: "posée", couverture: "couverture", reserve: "en réserve", ecartee: "écartée" };

type Sb = ReturnType<typeof import("@/lib/supabase").makeSupabase>;
type Ligne = { id: string; cle: string; version: string; qui: string | null; created_at: string; mise_en_page_id: string | null };

/** La clé d'écran du projet, depuis ce que l'atelier a sous la main. */
async function cleDe(sb: Sb, arg: string): Promise<{ cle: string | null; miseEnPageId: string | null }> {
  if (cleEcranValide(arg)) return { cle: arg, miseEnPageId: null };
  if (TOKEN.test(arg)) return { cle: `dossier:${arg}`, miseEnPageId: null };
  if (!UUID.test(arg)) return { cle: null, miseEnPageId: null };
  const { data } = await sb.from("mises_en_page").select("id, source, numero_id, edition_id, magazine_id").eq("id", arg).maybeSingle();
  if (!data) return { cle: null, miseEnPageId: arg };
  if (data.source === "particulier" && data.numero_id) {
    const { data: n } = await sb.from("numeros").select("token").eq("id", data.numero_id).maybeSingle();
    return { cle: n?.token ? `dossier:${n.token}` : null, miseEnPageId: arg };
  }
  if (data.source === "edition" && data.edition_id && data.magazine_id) return { cle: `edition:${data.edition_id}:${data.magazine_id}`, miseEnPageId: arg };
  return { cle: null, miseEnPageId: arg };
}

const notes = (p: PhotoTrace): string => (p.notes ? Object.entries(p.notes).map(([k, n]) => `${k} ${n.cran} (${n.valeur.toFixed(2)})`).join(", ") : "");
const tags = (p: PhotoTrace): string => {
  const t = p.tags;
  if (!t) return "";
  const l: string[] = [`${t.visages} visage${t.visages > 1 ? "s" : ""} compté${t.visages > 1 ? "s" : ""}`];
  if (t.nettete !== undefined) l.push(`netteté ${t.nettete.toFixed(2)}`);
  if (t.lumiere) l.push(`lumière ${Math.round(t.lumiere.moyenne)}`);
  for (const k of ["role", "plan", "momentJournee", "ambiance", "personnes"] as const) if (t[k]) l.push(`${k} ${t[k]}`);
  if (t.interet !== undefined) l.push(`intérêt ${t.interet.toFixed(2)}`);
  return l.join(", ");
};
function ligne(p: PhotoTrace): string {
  const l = [`    ${p.nom}  ·  ${MOT_ETAT[p.etat]}  ·  ${p.raison}`];
  if (p.detail && p.detail !== p.raison) l.push(`        pourquoi : ${p.detail}`);
  l.push(`        règles : ${p.regles.join(", ") || "aucune"}  ·  note S-001 ${p.note.toFixed(2)}${p.place ? `  ·  ${p.place.mots ?? `planche ${p.place.planche}`} (${p.place.gabarit})` : ""}`);
  if (p.notes) l.push(`        notes : ${notes(p)}`);
  if (p.serie) l.push(`        série ${p.serie.id} (${p.serie.type})${p.serie.elue ? " : l'élue" : ""}`);
  const tg = tags(p);
  if (tg) l.push(`        lu : ${tg}`);
  return l.join("\n");
}

function expliquer(t: TraceAnalyse): void {
  const quand = new Date(t.quand).toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
  console.log(`\nComposition du ${quand}  ·  règles ${t.versionRegles}  ·  réglages ${t.versionReglages}  ·  moteur v${t.versionCompositeur.moteur} (seuils ${t.versionCompositeur.seuils})`);
  console.log(`${t.taille.pages} pages (demandé : ${t.taille.demandee}, composé : ${t.taille.composee}, ${t.taille.origine})${t.taille.pagesCommandees ? `  ·  ${t.taille.pagesCommandees} pages commandées` : ""}  ·  profil ${t.profil}${t.sobre ? ", sobre" : ""}${t.dollars !== undefined ? `  ·  ${t.dollars} $ d'IA` : ""}`);
  if (t.taille.ajustement) console.log(`Taille ajustée : ${t.taille.ajustement.phrase}`);
  console.log(`Fiche saisie : ${JSON.stringify(t.fiche.saisie)}`);
  console.log(`Fiche devinée : ${JSON.stringify(t.fiche.devinee)}`);
  console.log(`${t.compte.posee} posées · ${t.compte.couverture} en couverture · ${t.compte.reserve} en réserve · ${t.compte.ecartee} écartées${t.lectureDouteuse ? `  ·  lecture douteuse (${t.lectureDouteuse.photos} photos) : ${t.lectureDouteuse.raison}` : ""}`);

  const titres = new Map(t.chapitres.map((c) => [c.numero, c]));
  const parChap = new Map<string, PhotoTrace[]>();
  for (const p of t.photos) { const k = p.chapitre !== null && titres.has(p.chapitre) ? String(p.chapitre) : "-"; parChap.set(k, [...(parChap.get(k) ?? []), p]); }
  console.log("\n— Par chapitre —");
  for (const [k, ps] of [...parChap].sort((a, b) => (a[0] === "-" ? 1 : b[0] === "-" ? -1 : Number(a[0]) - Number(b[0])))) {
    const c = k === "-" ? null : titres.get(Number(k))!;
    console.log(`\n  ${c ? `${c.numero} · ${c.titre}${c.statut ? ` (${c.statut})` : ""}${c.repli ? ` · repli : ${c.repli}` : ""}` : "Hors chapitre"}  ·  ${ps.length} photos`);
    for (const p of ps.filter((x) => x.etat === "posee" || x.etat === "couverture")) console.log(ligne(p));
  }

  const laissees = t.photos.filter((p) => p.etat === "reserve" || p.etat === "ecartee");
  console.log(`\n— Laissées (${laissees.length}) —`);
  if (!laissees.length) console.log("  aucune");
  for (const p of laissees) console.log(ligne(p));

  console.log("\n— Couvertures proposées —");
  if (!t.couverturesProposees.length) console.log("  aucune");
  t.couverturesProposees.forEach((c, i) => {
    const nom = (id: string) => t.photos.find((p) => p.id === id)?.nom ?? id;
    console.log(`  ${i + 1}. ${c.premiere.map(nom).join(", ")}${c.quatrieme.length ? ` / 4e : ${c.quatrieme.map(nom).join(", ")}` : ""}${c.gabarit ? ` (${c.gabarit})` : ""}  ·  ${c.raison || "sans raison dite"}${c.regles.length ? `  ·  ${c.regles.join(", ")}` : ""}`);
  });

  console.log("\n— Contrôle —");
  if (!t.controle.fautes.length && !t.controle.signaux.length) console.log("  rien à signaler");
  for (const f of t.controle.fautes) console.log(`  FAUTE ${f.faute} · ${f.ou} · ${f.detail} (${f.regle})`);
  for (const f of t.controle.signaux) console.log(`  signal ${f.faute} · ${f.ou} · ${f.detail} (${f.regle})`);
  console.log(`\n${t.decisions.length} décisions au journal${t.decisionsTronquees ? ` (+${t.decisionsTronquees} au-delà de la borne)` : ""}.`);
}

async function main(): Promise<void> {
  const arg = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (!arg) { console.log("Usage : scripts/expliquer-composition.ts <id de mise en page | token du dossier | clé d'écran> [--toutes]"); return; }
  const { makeSupabase } = await import("@/lib/supabase");
  const sb = makeSupabase();
  const { cle, miseEnPageId } = await cleDe(sb, arg);
  let q = sb.from("mep_instantanes").select("id, cle, version, qui, created_at, mise_en_page_id").order("created_at", { ascending: false }).limit(50);
  if (cle) q = q.eq("cle", `${PREFIXE_CLE_TRACE}${cle}`);
  else if (miseEnPageId) q = q.eq("mise_en_page_id", miseEnPageId).like("cle", `${PREFIXE_CLE_TRACE}%`);
  else { console.log("Ni un id de mise en page, ni un token de dossier, ni une clé d'écran (dossier:…, edition:…:…, libre:…)."); return; }
  const { data, error } = await q;
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") { console.log("La table mep_instantanes n'existe pas : appliquer supabase/migrations/20261110_mep_lecons.sql."); return; }
    throw new Error(`${error.code} ${error.message}`);
  }
  const lignes = (data ?? []) as Ligne[];
  if (!lignes.length) { console.log(`Aucune trace pour ${cle ?? miseEnPageId}. Une trace part à chaque composition aboutie depuis le 30/11.`); return; }
  console.log(`${lignes.length} trace(s) pour ${lignes[0].cle.slice(PREFIXE_CLE_TRACE.length)}${lignes[0].mise_en_page_id ? ` (mise en page ${lignes[0].mise_en_page_id})` : ""}.`);
  if (process.argv.includes("--toutes")) for (const l of lignes) console.log(`  ${l.created_at}  ${l.version}  ${l.qui ?? ""}`);
  const { data: c, error: e2 } = await sb.from("mep_instantanes").select("contenu").eq("id", lignes[0].id).maybeSingle();
  if (e2) throw new Error(`${e2.code} ${e2.message}`);
  const lu = lireTrace(c?.contenu);
  if (!lu.ok) { console.log(`La dernière trace est illisible (${lu.raison}).`); return; }
  expliquer(lu.trace);
}

main().catch((err) => { console.error((err as Error).message); process.exit(1); });
