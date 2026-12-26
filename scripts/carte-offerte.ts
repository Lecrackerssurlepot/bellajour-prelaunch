/**
 * Crée une CARTE OFFERTE ILLIMITÉE (26/12/2026, décision de Mathias) : une
 * carte cadeau qui paie toute la commande d'un numéro, exemplaires et port
 * compris, valable douze mois. Jamais vendue : aucune session Stripe, aucun
 * mail envoyé. Le script rend le lien de la carte, que Mathias transmet
 * lui-même (SMS, message, mail écrit à la main).
 *
 *   npx tsx --tsconfig tsconfig.json scripts/carte-offerte.ts \
 *     --pour "Melissa et Hugo" --code-prenom MELISSA \
 *     --de-prenom Mathias --de-email <adresse> [--message "…"] --vraiment
 *
 * Sans `--vraiment`, il montre ce qu'il écrirait et n'écrit rien.
 * ⚠️ ÉCRIT EN PRODUCTION (la base de .env.local) avec `--vraiment`.
 * Prérequis : la migration 20261226_cartes_illimitees.sql (appliquée le 26/12).
 *
 * L'acheteur (`--de-email`) reçoit GC7 quand la carte a servi : c'est le seul
 * mail que cette carte déclenche. Remise « imprimer » : la carte ne part
 * jamais seule par la relève des cartes programmées.
 */
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { codeDepuisOctets, expirationCarte, MESSAGE_CARTE_MAX, PRENOM_CARTE_MAX } from "../src/lib/atelier/carteCadeau";

function sansGuillemets(v: string): string {
  const t = v.trim();
  return t.length > 1 && (t[0] === '"' || t[0] === "'") && t.at(-1) === t[0] ? t.slice(1, -1) : t;
}

function chargerEnv(): void {
  for (const ligne of readFileSync(".env.local", "utf8").split("\n")) {
    const m = ligne.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = sansGuillemets(m[2]);
  }
}

function arg(nom: string): string | null {
  const i = process.argv.indexOf(`--${nom}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : null;
}

/** Le montant posé avant usage : le plafond de la contrainte, jamais affiché. */
const MONTANT_AVANT_USAGE = 20000;

async function main(): Promise<void> {
  chargerEnv();
  const pour = arg("pour")?.trim() ?? "";
  const codePrenom = arg("code-prenom") ?? pour;
  const dePrenom = arg("de-prenom")?.trim() || null;
  const deEmail = arg("de-email")?.trim() ?? "";
  const message = arg("message")?.trim() || null;
  const vraiment = process.argv.includes("--vraiment");

  if (!pour || pour.length > PRENOM_CARTE_MAX) throw new Error(`--pour : 1 à ${PRENOM_CARTE_MAX} caractères`);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(deEmail)) throw new Error("--de-email : une adresse");
  if (message && message.length > MESSAGE_CARTE_MAX) throw new Error(`--message : ${MESSAGE_CARTE_MAX} caractères au plus`);

  let code: string | null = null;
  while (!code) code = codeDepuisOctets(randomBytes(16), codePrenom);
  const token = randomBytes(24).toString("base64url");
  const ligne = {
    code,
    token,
    montant_centimes: MONTANT_AVANT_USAGE,
    illimitee: true,
    acheteur_email: deEmail,
    acheteur_prenom: dePrenom,
    destinataire_prenom: pour,
    destinataire_email: null,
    message,
    remise: "imprimer",
    stripe_session_id: `offerte:${token}`,
    livemode: true,
    statut: "payee",
    expire_le: expirationCarte(new Date()).toISOString(),
  };
  const lien = `https://bellajour.fr/carte/${token}`;

  if (!vraiment) {
    console.log("Rien d'écrit (ajouter --vraiment). Ligne prévue :", { ...ligne, token: "…", stripe_session_id: "offerte:…" });
    return;
  }
  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !cle) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_KEY absentes de .env.local");
  const supabase = createClient(url, cle, { auth: { persistSession: false } });
  const r = await supabase.from("cartes_cadeau").insert(ligne).select("id, code, expire_le").single();
  if (r.error) throw new Error(`insertion refusée : ${r.error.code} ${r.error.message}`);
  console.log(`Carte créée pour ${pour} : ${r.data.code}, valable jusqu'au ${r.data.expire_le.slice(0, 10)}`);
  console.log(`Lien : ${lien}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
