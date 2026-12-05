/**
 * T-076 — refermer les dossiers abandonnés, sans jamais les supprimer.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/anonymiser-dossiers.ts
 *   npx tsx --tsconfig tsconfig.json scripts/anonymiser-dossiers.ts --vraiment
 *
 * ══════════════════════════════════════════════════════════════════════════
 * IL NE FAIT RIEN PAR DÉFAUT, ET CE N'EST PAS UNE POLITESSE
 *
 * Sans `--vraiment`, il LIT et il RACONTE. C'est son mode normal, celui qu'on
 * lance pour savoir où on en est. Il faut taper le mot pour qu'il efface,
 * comme `recette.mjs nettoyer`.
 *
 * ⚠️ LA MÉCANIQUE VIT DANS `src/lib/atelier/retentionAbandons.ts` depuis le
 * 01/12/2026 (déplacée au geste près) ; ce script n'est plus qu'un appelant
 * qui LIT, RACONTE, et n'agit qu'avec le mot. Le même module sert la passe
 * quotidienne d'après la relève (`retentionServeur.ts`), COUPÉE tant que
 * `ATELIER_RETENTION_AUTO` n'est pas posée sur Vercel : une tâche qui efface
 * des photos de clientes tous les matins ne s'allume que par le geste de
 * Mathias, après des passages lancés ici à la main.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * ══════════════════════════════════════════════════════════════════════════
 * CE QU'IL FAIT, DANS CET ORDRE, ET POURQUOI CET ORDRE
 *
 * 1. Il n'invente AUCUNE règle. Qui est éligible, à partir de quand, et qui
 *    est épargné : tout vient de `@/lib/atelier/retention`, module pur
 *    éprouvé par `scripts/verif-atelier.ts`. Ce fichier ne fait qu'obéir.
 *
 * 2. Il exige que le PRÉAVIS soit parti depuis 7 jours (M10). Un dossier qui
 *    a dépassé 90 jours mais n'a jamais été prévenu n'est PAS refermé : il
 *    attend son mail. C'est la décision de Mathias prise au mot. Sauf s'il
 *    n'y a personne à prévenir (`personneAPrevenir`) : aucune adresse, ou un
 *    dossier ARCHIVÉ (lien mort, jamais balayé par la relève, 01/12).
 *
 * 3. Il efface R2 AVANT de toucher la base, et il abandonne le dossier en
 *    entier si une seule suppression échoue. La raison est l'idempotence :
 *    un DELETE S3 sur une clé déjà partie répond OK, donc une reprise est
 *    inoffensive ; alors qu'une base vidée en face d'un coffre encore plein
 *    produirait des photos que plus RIEN ne rattache à personne, donc que
 *    plus rien ne pourra jamais effacer.
 *
 * 4. Il ne supprime AUCUNE LIGNE. Ni `numeros`, ni `photos`, ni `evenements`.
 *    Les horodatages et les compteurs restent : /admin/atelier/metriques doit
 *    lire exactement la même histoire du produit avant et après.
 *
 * 5. Il journalise dans `evenements`, comme toute écriture de l'atelier.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * ⚠️ LA COLONNE `anonymise_le` (migration 20260901_atelier_retention) :
 * en lecture, son absence est rattrapée (repli 42703) et le script continue
 * de raconter. En écriture, il REFUSE d'agir sans elle. Voir le commentaire
 * de la migration : c'est le seul repli asymétrique du dépôt, et il l'est
 * parce que le revers habituel du repli (le champ disparaît en silence)
 * effacerait ici des photos sans laisser la moindre trace de l'avoir fait.
 */

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { PREAVIS_JOURS, RETENTION_JOURS, TEXTE_MOTIF } from "@/lib/atelier/retention";
import { planAbandons, refermerDossier, type DossierAbandon } from "@/lib/atelier/retentionAbandons";

/* ⚠️ Les valeurs de .env.local peuvent être entre guillemets (cf. recette.mjs). */
function sansGuillemets(v: string): string {
  const t = v.trim();
  return t.length > 1 && (t[0] === '"' || t[0] === "'") && t.at(-1) === t[0] ? t.slice(1, -1) : t;
}

/**
 * `.env.local` versé dans `process.env`.
 *
 * Même geste que `vignettes-rattrapage.ts`, et pour la même raison : `r2.ts`
 * est écrit pour Next, qui charge `.env.local` tout seul. Un script lancé par
 * tsx n'a pas ce service et s'arrêterait sur un « R2_ENDPOINT manquant » qui
 * ne dit pas d'où vient le manque.
 */
function chargerEnv(): void {
  for (const ligne of readFileSync(".env.local", "utf8").split("\n")) {
    const m = ligne.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = sansGuillemets(m[2]);
  }
}

chargerEnv();

/* ─────────────────────────────── le rapport ─────────────────────────────── */

const jours = (n: number | null) => (n === null ? "  ?  " : n.toFixed(0).padStart(4));

function ligne(d: DossierAbandon, n: number | null, suffixe = ""): string {
  const titre = (d.titre ?? "(sans titre)").slice(0, 26).padEnd(26);
  const photos = String(d.nb_photos ?? 0).padStart(3);
  return `  ${titre} ${d.etat.padEnd(21)} ${photos} ph  ${jours(n)} j${suffixe}`;
}

async function main(): Promise<void> {
  const vraiment = process.argv.includes("--vraiment");
  const maintenant = new Date();

  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !cle) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_KEY absentes de .env.local");
  const supabase = createClient(url, cle);

  /* Toute la décision (lectures, pré-tri, verdict, préavis, archivés) vient du module. */
  const { dossiers, colonnePosee, parMotif, retenus, aRefermer } = await planAbandons(supabase, maintenant);

  console.log(`\n  Rétention : ${RETENTION_JOURS} jours, préavis ${PREAVIS_JOURS} jours avant (T-076).`);
  console.log(`  ${dossiers.length} dossier(s) en base.`);
  if (!colonnePosee) {
    console.log("\n  ⚠️  La colonne `anonymise_le` n'existe pas encore.");
    console.log("      supabase/migrations/20260901_atelier_retention.sql n'a pas été appliquée.");
    console.log("      La lecture continue (repli 42703), mais --vraiment REFUSERA d'agir :");
    console.log("      anonymiser sans pouvoir le noter, c'est recommencer indéfiniment.");
  }

  /* ── ce qui est épargné, par motif ───────────────────────────────────
     Le compte par motif est la vraie preuve que le script ne mord pas :
     « 4 dossiers, 0 à refermer » ne dit pas POURQUOI. */
  if (parMotif.size) {
    console.log("\n  Épargnés :");
    for (const [motif, n] of parMotif) {
      console.log(`    ${String(n).padStart(4)} — ${TEXTE_MOTIF[motif]}`);
    }
  }
  for (const r of retenus) {
    console.log(`\n  Retenu au dernier moment :\n${ligne(r.d, r.jours, `  ${r.pourquoi}`)}`);
  }

  if (!aRefermer.length) {
    console.log("\n  Aucun dossier à refermer aujourd'hui.\n");
    return;
  }

  const nbPhotos = aRefermer.reduce((s, x) => s + x.photos.length, 0);
  console.log(
    `\n  ${aRefermer.length} dossier(s) à refermer, ${nbPhotos} photo(s) à effacer du coffre :\n`,
  );
  for (const x of aRefermer) {
    console.log(ligne(x.d, x.jours));
    /* Le token ENTIER, et seulement pour ceux-là : c'est la seule façon
       d'ouvrir /admin/atelier/<token> et de regarder avant de dire oui. La
       console est locale, ce n'est pas un log Vercel (T-041). */
    console.log(`  ${"".padEnd(26)} ${x.d.token}  préavis : ${x.preavis.slice(0, 10)}`);
  }

  if (!vraiment) {
    console.log("\n  Rien n'a été modifié. Relancer avec --vraiment pour refermer ces dossiers.");
    console.log("  Ce qui partira : email, prénom, téléphone, occasion, histoire, titre,");
    console.log("  adresse, et toutes les photos du coffre. Ce qui reste : la ligne, ses");
    console.log("  dates, ses compteurs, son journal. Aucune ligne n'est supprimée.\n");
    return;
  }

  if (!colonnePosee) {
    console.log("\n  REFUS. La colonne `anonymise_le` manque : appliquer d'abord");
    console.log("  supabase/migrations/20260901_atelier_retention.sql.\n");
    process.exit(1);
  }

  console.log("\n  Fermeture en cours…\n");
  let faits = 0;
  let rates = 0;

  for (const x of aRefermer) {
    /* R2 d'abord, la base ensuite : l'ordre vit dans `refermerDossier`. */
    const r = await refermerDossier(supabase, x, { maintenant, par: "script" });
    if (r.statut === "coffre") {
      console.error(`  ✗ ${x.d.titre ?? x.d.token} — coffre : ${r.echec}`);
      console.error(`     rien n'a été touché en base, relancer le script réessaiera.`);
      rates++;
      continue;
    }
    if (r.statut === "base") {
      console.error(`  ✗ ${x.d.titre ?? x.d.token} — base : ${r.code} ${r.message}`);
      console.error(`     ${r.effaces} objet(s) déjà effacé(s) du coffre : relancer le script.`);
      rates++;
      continue;
    }
    if (r.statut === "exception") {
      console.error(`  ✗ ${x.d.titre ?? x.d.token} — exception : ${r.message}`);
      console.error(`     relancer le script : ce qui est fait n'est pas refait.`);
      rates++;
      continue;
    }
    for (const i of r.incidents) {
      if (i.quoi === "noms") console.error(`  ! ${x.d.token} — noms de fichiers non effacés : ${i.code}`);
      else if (i.quoi === "facture") console.error(`  ! ${x.d.token} — job de facture non vidé : ${i.code}`);
      else console.error(`  ! ${x.d.token} — journal : ${i.code}`);
    }

    console.log(`  ✓ ${(x.d.titre ?? x.d.token).slice(0, 26).padEnd(26)} ${r.effaces} objet(s) effacé(s)`);
    faits++;
  }

  console.log(`\n  ${faits} dossier(s) refermé(s).`);
  if (rates) console.log(`  ${rates} en échec — relancer le script, ce qui est fait n'est pas refait.`);
  console.log("");
}

main().catch((err) => {
  console.error("\n  Anonymisation interrompue :", (err as Error)?.message, "\n");
  process.exit(1);
});
