/**
 * Le banc du dépôt des participants pour un GROS événement (04/12/2026) : N personnes
 * derrière UNE adresse IP (le Wi-Fi du lieu), contre un serveur LOCAL que le banc lance
 * lui-même (`next start`, donc les vrais seuils de production). Jamais contre bellajour.fr.
 *
 *   npm run build   (une fois : le banc sert le build)
 *   npx tsx --tsconfig tsconfig.json scripts/banc-depot-evenement.ts                       (les FREINS, 500 personnes, fausse base)
 *   npx tsx --tsconfig tsconfig.json scripts/banc-depot-evenement.ts --personnes 300
 *   npx tsx --tsconfig tsconfig.json scripts/banc-depot-evenement.ts --durees --vraiment   (les DURÉES, 20 personnes, vraie base)
 *   npx tsx --tsconfig tsconfig.json scripts/banc-depot-evenement.ts --durees --personnes 50 --vraiment
 *   npx tsx --tsconfig tsconfig.json scripts/banc-depot-evenement.ts --nettoyer --vraiment (une édition du banc restée après une coupure)
 *
 * ══════════════════════════════════════════════════════════════════════════
 * DEUX MODES, ET POURQUOI
 *
 * 1. LES FREINS (par défaut). Le serveur local parle à une FAUSSE base (un petit serveur du
 *    banc qui répond « aucune ligne » à tout) : aucune donnée réelle n'est lue ni écrite. Les
 *    freins des routes passent AVANT toute lecture de la base, donc une demande qui les
 *    franchit répond 404 (lien inconnu) et une demande freinée répond 429. Le banc joue, dans
 *    UNE minute, ce que `freins.ts` prévoit par personne (`GESTES_PAR_PERSONNE`), exige zéro
 *    429, puis insiste comme un script et relève à quelle demande le 429 tombe.
 *    Le seuil par HEURE ne se joue pas ici (il faudrait une heure) : le harnais
 *    (`verif-collectif.ts`) le rejoue en avançant l'horloge.
 *
 * 2. LES DURÉES (`--durees --vraiment`). Le serveur local parle à la VRAIE base (celle de
 *    `.env.local` : il n'y en a qu'une). Le banc crée UNE édition de test par la route de
 *    l'atelier (aucun mail), y présente N personnes (20 par défaut) qui lisent l'album et
 *    déclarent une photo (rien n'est envoyé au coffre), mesure chaque route, puis SUPPRIME
 *    l'édition (toutes ses lignes partent avec elle, `on delete cascade`). Volontairement
 *    petit : 500 personnes pour de vrai, c'est des centaines de lectures par seconde sur la
 *    base de production. À ne monter qu'en connaissance de cause.
 *
 * Il ne touche jamais une autre édition que la sienne (organisation `ORGANISATION_BANC`),
 * et refuse tout identifiant qui commence par 0616d278 (Audencia, un vrai client).
 * ══════════════════════════════════════════════════════════════════════════
 */

import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { signAdminCookie } from "../src/lib/admin-auth";
import { VERSION_ACCORD } from "../src/lib/collectif/accord";
import { FREIN_LARGE, FREINS_DEPOT, GESTES_PAR_PERSONNE, PERSONNES_PAR_ADRESSE } from "../src/lib/collectif/freins";

const ORGANISATION_BANC = "Banc de charge Bellajour (à supprimer)";
const INTERDIT = "0616d278";
const PORT = 3217;
const PORT_FAUSSE_BASE = 3218;
const BASE = `http://127.0.0.1:${PORT}`;
/* Des adresses de documentation (RFC 5737) : le lieu, le serveur de Cloudflare qui le relaie, un voisin. */
const IP_LIEU = "203.0.113.50";
const IP_RELAIS = "198.51.100.20";
const IP_VOISIN = "203.0.113.51";

const args = process.argv.slice(2);
const drapeau = (n: string) => args.includes(n);
const valeur = (n: string): string | null => {
  const i = args.indexOf(n);
  return i >= 0 ? (args[i + 1] ?? null) : null;
};

/* ─────────────────────────────── l'environnement ─────────────────────────────── */

function sansGuillemets(v: string): string {
  const t = v.trim();
  return t.length > 1 && (t[0] === '"' || t[0] === "'") && t.at(-1) === t[0] ? t.slice(1, -1) : t;
}

function lireEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  if (!existsSync(".env.local")) return env;
  for (const ligne of readFileSync(".env.local", "utf8").split("\n")) {
    const m = ligne.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = sansGuillemets(m[2]);
  }
  return env;
}

/* ─────────────────────────────── les serveurs ─────────────────────────────── */

/** La fausse base : PostgREST qui ne connaît aucune ligne. Compte ce qu'on lui demande. */
function lancerFausseBase(): Promise<{ serveur: Server; demandes: () => number }> {
  let n = 0;
  const serveur = createServer((req, res) => {
    n++;
    req.resume();
    req.on("end", () => {
      if ((req.headers.accept ?? "").includes("vnd.pgrst.object")) {
        res.writeHead(406, { "content-type": "application/json" });
        res.end(JSON.stringify({ code: "PGRST116", details: "The result contains 0 rows", hint: null, message: "JSON object requested, multiple (or no) rows returned" }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json", "content-range": "*/0" });
      res.end("[]");
    });
  });
  return new Promise((resolve) => serveur.listen(PORT_FAUSSE_BASE, "127.0.0.1", () => resolve({ serveur, demandes: () => n })));
}

async function lancerSite(env: Record<string, string>): Promise<ChildProcess> {
  if (!existsSync(".next/BUILD_ID")) throw new Error("Pas de build : lancer `npm run build` d'abord (le banc sert le build, avec les seuils de production).");
  const site = spawn("npx", ["next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env: { ...process.env, ...env, COLLECTIF_OUVERT: "1", ATELIER_MAILS_COUPES: "1" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  let sorti = false;
  let journal = "";
  site.stdout?.on("data", (d: Buffer) => (journal += d.toString()));
  site.stderr?.on("data", (d: Buffer) => (journal += d.toString()));
  site.on("exit", () => (sorti = true));
  for (let i = 0; i < 120; i++) {
    if (sorti) throw new Error(`Le serveur local s'est arrêté :\n${journal.slice(-800)}`);
    try {
      const r = await fetch(`${BASE}/api/collectif/depot/album`, { method: "POST", body: "x" });
      if (r.status === 400) return site;
      if (r.status === 404) throw new Error("L'Édition collective est fermée sur le serveur local (COLLECTIF_OUVERT).");
    } catch (e) {
      if (e instanceof Error && e.message.includes("fermée")) throw e;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Le serveur local ne répond pas après 60 s.");
}

function arreter(site: ChildProcess | null): void {
  if (!site?.pid) return;
  try {
    process.kill(-site.pid, "SIGTERM");
  } catch {
    /* déjà parti */
  }
}

/* ─────────────────────────────── les demandes ─────────────────────────────── */

type Rendu = { status: number; ms: number; json: Record<string, unknown>; cookie: string | null };

async function poster(chemin: string, corps: Record<string, unknown>, o: { ip?: string; relais?: string; cookie?: string | null } = {}): Promise<Rendu> {
  const t = performance.now();
  try {
    const r = await fetch(`${BASE}${chemin}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "cf-connecting-ip": o.ip ?? IP_LIEU,
        "x-forwarded-for": o.relais ?? IP_RELAIS,
        ...(o.cookie ? { cookie: o.cookie } : {}),
      },
      body: JSON.stringify(corps),
    });
    let json: Record<string, unknown> = {};
    try {
      json = (await r.json()) as Record<string, unknown>;
    } catch {
      /* corps vide */
    }
    const pose = r.headers.getSetCookie?.().map((c) => c.split(";")[0]).find((c) => c.startsWith("bj_depot_appareil=")) ?? null;
    return { status: r.status, ms: performance.now() - t, json, cookie: pose };
  } catch {
    return { status: 0, ms: performance.now() - t, json: {}, cookie: null };
  }
}

/** Jouer des tâches avec au plus `largeur` en vol. */
async function enParallele<T>(taches: (() => Promise<T>)[], largeur: number): Promise<T[]> {
  const rendus: T[] = new Array(taches.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(largeur, taches.length) }, async () => {
      while (i < taches.length) {
        const k = i++;
        rendus[k] = await taches[k]();
      }
    })
  );
  return rendus;
}

const compterStatuts = (r: { status: number }[]): string => {
  const m = new Map<number, number>();
  for (const x of r) m.set(x.status, (m.get(x.status) ?? 0) + 1);
  return [...m].sort((a, b) => a[0] - b[0]).map(([s, n]) => `${s} × ${n}`).join(", ");
};
const centile = (v: number[], p: number): number => {
  const t = [...v].sort((a, b) => a - b);
  return t.length ? Math.round(t[Math.min(t.length - 1, Math.floor((p / 100) * t.length))]) : 0;
};

let echecs = 0;
function ok(nom: string, vrai: boolean, detail = ""): void {
  if (!vrai) echecs++;
  console.log(`  ${vrai ? "ok" : "KO"}  ${nom}${detail ? `  (${detail})` : ""}`);
}

/* ─────────────────────────────── mode 1 : les freins ─────────────────────────────── */

const ROUTES = {
  presenter: "/api/collectif/depot/participant",
  album: "/api/collectif/depot/album",
  supprimer: "/api/collectif/depot/supprimer",
} as const;
type Geste = keyof typeof ROUTES;

function corpsDe(geste: Geste, token: string, i: number): Record<string, unknown> {
  if (geste === "presenter") return { token, p: null, action: "presenter", email: `banc-${i}@banc.bellajour.invalid` };
  if (geste === "album") return { token, p: null, vue: i % 2 ? "miennes" : "album", page: 0 };
  return { token, p: null, photoIds: ["00000000-0000-4000-8000-000000000000"] };
}

async function bancFreins(personnes: number): Promise<void> {
  /* Deux liens à la forme d'un token (32 caractères) que la fausse base ne connaît pas : la réponse attendue est 404. */
  const LIEN = "BancDeChargeLienA000000000000001";
  const AUTRE_LIEN = "BancDeChargeLienB000000000000002";
  const base = await lancerFausseBase();
  let site: ChildProcess | null = null;
  try {
    site = await lancerSite({ SUPABASE_URL: `http://127.0.0.1:${PORT_FAUSSE_BASE}`, SUPABASE_SERVICE_KEY: "fausse-cle-du-banc" });
    console.log(`\n— LES FREINS : ${personnes} personnes derrière ${IP_LIEU}, un seul lien, une seule minute (serveur local ${BASE}, fausse base) —`);
    console.log(`  seuils par minute (freins.ts) : presenter ${FREINS_DEPOT.presenter}, album ${FREINS_DEPOT.album}, supprimer ${FREINS_DEPOT.supprimer}, large ${FREIN_LARGE}`);

    const gestes: Geste[] = ["presenter", "album", "supprimer"];
    const faites: Record<Geste, number> = { presenter: 0, album: 0, supprimer: 0 };
    /* Chaque personne fait TOUS ses gestes de la minute, personnes entremêlées. */
    const taches: (() => Promise<Rendu & { geste: Geste }>)[] = [];
    for (const g of gestes) {
      for (let k = 0; k < GESTES_PAR_PERSONNE[g]; k++) {
        for (let i = 0; i < personnes; i++) {
          taches.push(async () => ({ ...(await poster(ROUTES[g], corpsDe(g, LIEN, i))), geste: g }));
          faites[g]++;
        }
      }
    }
    const debut = performance.now();
    const rendus = await enParallele(taches, 64);
    const duree = (performance.now() - debut) / 1000;
    for (const g of gestes) {
      const r = rendus.filter((x) => x.geste === g);
      ok(`${g} : ${r.length} demandes (${personnes} × ${GESTES_PAR_PERSONNE[g]}), aucune freinée, toutes arrivées jusqu'à la base (404 : lien inconnu de la fausse base)`,
        r.every((x) => x.status === 404), compterStatuts(r));
    }
    ok(`le tout dans UNE minute (sinon la fenêtre du frein se rouvre et le banc ne prouve rien)`, duree < 55, `${rendus.length} demandes en ${duree.toFixed(1)} s`);

    if (personnes <= PERSONNES_PAR_ADRESSE && duree < 55) {
      console.log(`\n— ET UN SCRIPT QUI INSISTE, même adresse, même lien, même minute —`);
      for (const g of gestes) {
        const reste = FREINS_DEPOT[g] - faites[g];
        const suite: Rendu[] = [];
        /* L'un après l'autre : le rang du premier refus doit être exact. */
        for (let i = 0; i < reste + 5; i++) suite.push(await poster(ROUTES[g], corpsDe(g, LIEN, 100_000 + i)));
        const premier = suite.findIndex((x) => x.status === 429);
        ok(`${g} : le refus (429) tombe à la demande n° ${FREINS_DEPOT[g] + 1} de la minute, pas avant, et tient ensuite`,
          premier === reste && suite.slice(reste).every((x) => x.status === 429) && suite.slice(0, reste).every((x) => x.status === 404),
          `premier 429 au rang ${premier < 0 ? "jamais" : faites[g] + premier + 1}`);
      }
      const total = (performance.now() - debut) / 1000;
      const [autreLien, voisin, qui] = await Promise.all([
        poster(ROUTES.presenter, corpsDe("presenter", AUTRE_LIEN, 1)),
        poster(ROUTES.presenter, corpsDe("presenter", LIEN, 1), { ip: IP_VOISIN }),
        poster(ROUTES.presenter, { token: LIEN, p: null, action: "qui" }),
      ]);
      ok("pendant ce temps : un autre lien depuis la même adresse passe, une autre adresse sur le même lien passe, et « qui » (qui ne lit aucune adresse) n'est jamais freiné",
        autreLien.status === 404 && voisin.status === 404 && qui.status === 404 && total < 58, `${autreLien.status}, ${voisin.status}, ${qui.status} ; ${total.toFixed(1)} s depuis le début`);
    } else if (personnes > PERSONNES_PAR_ADRESSE) {
      console.log(`  (au-delà de ${PERSONNES_PAR_ADRESSE} personnes : c'est l'effectif pour lequel les seuils sont calculés ; des 429 ci-dessus sont alors attendus)`);
    }
    console.log(`  la fausse base a reçu ${base.demandes()} demandes ; la vraie : aucune.`);
  } finally {
    arreter(site);
    base.serveur.close();
  }
}

/* ─────────────────────────────── mode 2 : les durées ─────────────────────────────── */

function clientBase(env: Record<string, string>) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_KEY absentes de .env.local");
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY);
}

/** Supprimer les éditions du banc, et elles seules : par leur organisation, jamais Audencia. */
async function nettoyer(env: Record<string, string>, id: string | null): Promise<number> {
  const supabase = clientBase(env);
  const { data, error } = await supabase.from("collectif_editions").select("id, organisation").eq("organisation", ORGANISATION_BANC);
  if (error) throw new Error(`lecture des éditions du banc : ${error.code}`);
  let n = 0;
  for (const e of (data ?? []) as { id: string; organisation: string }[]) {
    if (e.id.startsWith(INTERDIT) || e.organisation !== ORGANISATION_BANC || (id && e.id !== id)) continue;
    const { error: err } = await supabase.from("collectif_editions").delete().eq("id", e.id).eq("organisation", ORGANISATION_BANC);
    if (err) throw new Error(`suppression de l'édition du banc ${e.id} : ${err.code} ${err.message}`);
    n++;
  }
  return n;
}

async function bancDurees(personnes: number, env: Record<string, string>): Promise<void> {
  const mdp = env.ADMIN_PASSWORD_MATHIAS;
  if (!mdp) throw new Error("ADMIN_PASSWORD_MATHIAS absent de .env.local (le banc crée son édition par la route de l'atelier).");
  let site: ChildProcess | null = null;
  let id: string | null = null;
  try {
    site = await lancerSite({});
    console.log(`\n— LES DURÉES : ${personnes} personnes, vraie base, serveur local ${BASE} —`);
    const cookie = `bj_admin=${encodeURIComponent(await signAdminCookie("mathias", mdp, Date.now() + 600_000))}`;
    const cree = await fetch(`${BASE}/api/admin/collectif/editions`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        organisation: ORGANISATION_BANC,
        evenement: `Banc du ${new Date().toISOString().slice(0, 16)}`,
        registre: "entreprise_vous",
        responsable_nom: "Banc de charge",
        responsable_email: "banc@banc.bellajour.invalid",
      }),
    });
    const corps = (await cree.json().catch(() => ({}))) as { id?: string; erreurs?: unknown };
    if (cree.status !== 201 || !corps.id) throw new Error(`création de l'édition de test refusée (${cree.status}) : ${JSON.stringify(corps.erreurs ?? corps)}`);
    id = corps.id;
    if (id.startsWith(INTERDIT)) throw new Error("identifiant interdit");
    const supabase = clientBase(env);
    const { data: ed } = await supabase.from("collectif_editions").select("token_depot").eq("id", id).single<{ token_depot: string }>();
    if (!ed?.token_depot) throw new Error("token de dépôt illisible");
    const token = ed.token_depot;
    console.log(`  édition de test créée (${id.slice(0, 8)}…), aucun mail.`);

    const etapes = ["presenter (adresse seule)", "presenter (prénom et nom)", "album", "mes photos", "presign (1 photo déclarée)", "album (sondage)", "qui"] as const;
    const mesures: Record<string, Rendu[]> = Object.fromEntries(etapes.map((e) => [e, []]));
    const debut = performance.now();
    await enParallele(
      Array.from({ length: personnes }, (_, i) => async () => {
        const email = `banc-${String(i).padStart(4, "0")}@banc.bellajour.invalid`;
        const a = await poster(ROUTES.presenter, { token, p: null, action: "presenter", email });
        mesures[etapes[0]].push(a);
        const b = await poster(ROUTES.presenter, { token, p: null, action: "presenter", email, prenom: `Banc${i}`, nom: "Essai" });
        mesures[etapes[1]].push(b);
        const c = b.cookie;
        const [al, mi] = await Promise.all([poster(ROUTES.album, { token, p: null, vue: "album", page: 0 }, { cookie: c }), poster(ROUTES.album, { token, p: null, vue: "miennes", page: 0 }, { cookie: c })]);
        mesures[etapes[2]].push(al);
        mesures[etapes[3]].push(mi);
        mesures[etapes[4]].push(
          await poster("/api/collectif/depot/presign", { token, p: null, accord: true, accordVersion: VERSION_ACCORD, fichiers: [{ cle: `banc-${i}.jpg|123456|1700000000000`, nom: `banc-${i}.jpg`, taille: 123456, type: "image/jpeg", tailleVignette: 9000, ordre: 0 }] }, { cookie: c })
        );
        mesures[etapes[5]].push(await poster(ROUTES.album, { token, p: null, vue: "album", page: 0, depuis: new Date().toISOString() }, { cookie: c }));
        mesures[etapes[6]].push(await poster(ROUTES.presenter, { token, p: null, action: "qui" }, { cookie: c }));
      }),
      personnes
    );
    const duree = (performance.now() - debut) / 1000;
    const attendu: Record<string, number> = { [etapes[0]]: 200, [etapes[1]]: 201, [etapes[2]]: 200, [etapes[3]]: 200, [etapes[4]]: 200, [etapes[5]]: 200, [etapes[6]]: 200 };
    console.log(`  ${personnes} personnes en même temps, ${duree.toFixed(1)} s en tout. Durées en millisecondes :`);
    console.log(`  ${"étape".padEnd(30)} ${"médiane".padStart(8)} ${"95 %".padStart(8)} ${"max".padStart(8)}   statuts`);
    for (const e of etapes) {
      const r = mesures[e];
      const ms = r.map((x) => x.ms);
      console.log(`  ${e.padEnd(30)} ${String(centile(ms, 50)).padStart(8)} ${String(centile(ms, 95)).padStart(8)} ${String(Math.round(Math.max(...ms))).padStart(8)}   ${compterStatuts(r)}`);
    }
    for (const e of etapes) ok(`${e} : ${personnes} réponses ${attendu[e]}, aucun 429`, mesures[e].length === personnes && mesures[e].every((x) => x.status === attendu[e]), compterStatuts(mesures[e]));
    const { count } = await supabase.from("collectif_participants").select("id", { count: "exact", head: true }).eq("edition_id", id);
    ok(`${personnes} personnes créées dans l'édition de test`, count === personnes, `${count}`);
  } finally {
    arreter(site);
    if (id) {
      const n = await nettoyer(env, id);
      const supabase = clientBase(env);
      const { count } = await supabase.from("collectif_participants").select("id", { count: "exact", head: true }).eq("edition_id", id);
      ok("l'édition de test est supprimée, ses personnes et ses déclarations avec elle (rien n'a été envoyé au coffre)", n === 1 && count === 0, `édition ${n}, personnes restantes ${count}`);
    }
  }
}

/* ─────────────────────────────── le lancement ─────────────────────────────── */

async function principal(): Promise<void> {
  const env = lireEnv();
  const vraiment = drapeau("--vraiment");
  const personnesLues = valeur("--personnes");
  if (drapeau("--nettoyer")) {
    if (!vraiment) return console.log("Sans --vraiment : rien n'est supprimé. Ce geste supprime les éditions dont l'organisation est exactement « " + ORGANISATION_BANC + " ».");
    return console.log(`${await nettoyer(env, null)} édition(s) du banc supprimée(s).`);
  }
  if (drapeau("--durees")) {
    const n = personnesLues ? Number(personnesLues) : 20;
    if (!Number.isInteger(n) || n < 1 || n > 500) throw new Error("--personnes : un entier de 1 à 500");
    if (!vraiment) {
      return console.log(`Sans --vraiment : rien n'est fait. Avec, le banc crée UNE édition de test dans la vraie base (aucun mail), y présente ${n} personnes, mesure, puis la supprime.`);
    }
    await bancDurees(n, env);
  } else {
    const n = personnesLues ? Number(personnesLues) : PERSONNES_PAR_ADRESSE;
    if (!Number.isInteger(n) || n < 1 || n > 5000) throw new Error("--personnes : un entier de 1 à 5000");
    await bancFreins(n);
  }
  console.log(echecs ? `\n${echecs} ECHEC(S)` : "\nTOUT PASSE");
  process.exit(echecs ? 1 : 0);
}

principal().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
