/**
 * T-076 : refermer les dossiers ABANDONNÉS (CGV 4bis.2 : jamais payés, 90 jours),
 * sans jamais les supprimer. Module À EFFETS (Supabase, R2, service key) :
 * serveur et scripts uniquement. Les règles sont dans `retention.ts` (pur, au
 * harnais) ; ici, les lectures et l'ORDRE des gestes, rien d'autre.
 *
 * Deux appelants, une seule façon de refermer (déplacé de
 * `scripts/anonymiser-dossiers.ts` le 01/12/2026, au geste près) :
 * - `scripts/anonymiser-dossiers.ts` : lecture seule par défaut, `--vraiment`
 *   pour agir, et l'affichage ;
 * - `retentionServeur.ts` (`retentionQuotidienneAtelier`), APRÈS la réponse de
 *   la relève, COUPÉ tant que `ATELIER_RETENTION_AUTO` n'est pas ouvert.
 *
 * CE QUI NE CHANGE PAS, ET POURQUOI :
 * 1. Aucune règle inventée ici : qui est éligible, à partir de quand, qui est
 *    épargné, tout vient de `retention.ts`.
 * 2. Le PRÉAVIS M10 vieux de 7 jours est exigé (`preavisRespecte`), sauf s'il
 *    n'y a personne à prévenir (`personneAPrevenir` : aucune adresse, ou un
 *    dossier ARCHIVÉ, dont le lien est mort et que la relève ne balaie pas).
 * 3. R2 AVANT la base, et le dossier abandonné en entier si une seule
 *    suppression échoue (un DELETE S3 sur une clé partie répond OK : une
 *    reprise est inoffensive ; une base vidée en face d'un coffre plein
 *    laisserait des photos que plus rien ne rattache à personne).
 * 4. AUCUNE LIGNE supprimée : les métriques lisent la même histoire.
 * 5. Journalisé dans `evenements` (`dossier_anonymise`).
 *
 * ⚠️ `anonymise_le` (migration 20260901) : lecture repliée (42703), écriture
 * REFUSÉE sans elle (le seul repli asymétrique du dépôt : sans marqueur, on
 * effacerait sans trace et on recommencerait indéfiniment).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { makeR2, bucket } from "./r2";
import { effacerLectureGardee } from "./effacerLecture";
import { lireIdsArchives } from "./archivage";
import { lireIdsEssai } from "./essai";
import { lireRetouchesMagazine } from "./retouchesMagazine";
import {
  PREAVIS_JOURS,
  RETENTION_JOURS,
  TEXTE_MOTIF,
  meriteUnRegardDeRetention,
  patchAnonymisation,
  personneAPrevenir,
  preavisRespecte,
  verdictRetention,
  type Jalons,
  type MotifEpargne,
  type NumeroPourRetention,
} from "./retention";

/* Les colonnes que la règle et le rapport ont besoin de lire. `anonymise_le`
   est à part : c'est elle qui peut manquer. */
const CHAMPS_BASE =
  "id, token, titre, prenom, email, etat, nb_photos, consent_photos, " +
  "stripe_payment_intent, created_at, etat_maj_le";

export type DossierAbandon = NumeroPourRetention & {
  id: string;
  token: string;
  titre: string | null;
  prenom: string | null;
  email: string | null;
  nb_photos: number | null;
};

export type PhotoAbandon = {
  id: string;
  numero_id: string;
  r2_key: string;
  vignette_key: string | null;
  created_at: string;
};

/* ─────────────────────────────── les lectures (lèvent sur une panne) ─────────────────────────────── */

/**
 * Lecture des dossiers, avec le repli 42703. Rend aussi si la colonne était
 * là : le rapport doit le DIRE, et l'écriture le refuser.
 */
export async function lireDossiersAbandons(
  supabase: SupabaseClient,
): Promise<{ dossiers: DossierAbandon[]; colonnePosee: boolean }> {
  const avec = await supabase
    .from("numeros")
    .select(`${CHAMPS_BASE}, anonymise_le`)
    .order("created_at", { ascending: true })
    .returns<DossierAbandon[]>();

  if (!avec.error) return { dossiers: avec.data ?? [], colonnePosee: true };
  if (avec.error.code !== "42703") {
    throw new Error(`Lecture des dossiers échouée : ${avec.error.code} ${avec.error.message}`);
  }

  const sans = await supabase
    .from("numeros")
    .select(CHAMPS_BASE)
    .order("created_at", { ascending: true })
    .returns<DossierAbandon[]>();
  if (sans.error) {
    throw new Error(`Lecture des dossiers échouée : ${sans.error.code} ${sans.error.message}`);
  }
  return { dossiers: sans.data ?? [], colonnePosee: false };
}

/** Les photos d'un lot de dossiers, groupées. */
async function lirePhotos(supabase: SupabaseClient, ids: string[]): Promise<Map<string, PhotoAbandon[]>> {
  const parDossier = new Map<string, PhotoAbandon[]>();
  if (!ids.length) return parDossier;

  const { data, error } = await supabase
    .from("photos")
    .select("id, numero_id, r2_key, vignette_key, created_at")
    .in("numero_id", ids)
    .order("created_at", { ascending: true })
    .returns<PhotoAbandon[]>();
  if (error) throw new Error(`Lecture des photos échouée : ${error.code} ${error.message}`);

  for (const p of data ?? []) {
    parDossier.set(p.numero_id, [...(parDossier.get(p.numero_id) ?? []), p]);
  }
  return parDossier;
}

/**
 * LA DATE DU DÉPÔT (population B). Elle vit au journal (`consentements`, même
 * source que `donnees.ts` T2-5 et `mesure.ts`). On prend le PLUS RÉCENT : la
 * rétention cherche la DERNIÈRE activité. Seules les lignes portant
 * `consent_photos: true` datent un dépôt.
 */
async function lireDepots(supabase: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const par = new Map<string, string>();
  if (!ids.length) return par;

  const { data, error } = await supabase
    .from("evenements")
    .select("numero_id, payload, created_at")
    .eq("type", "consentements")
    .in("numero_id", ids)
    .order("created_at", { ascending: true })
    .returns<Array<{ numero_id: string; payload: Record<string, unknown>; created_at: string }>>();
  if (error) throw new Error(`Lecture des dépôts échouée : ${error.code} ${error.message}`);

  for (const e of data ?? []) {
    if (e.payload?.consent_photos === true) par.set(e.numero_id, e.created_at);
  }
  return par;
}

/** La date d'envoi de M10 pour chaque dossier, s'il est parti. */
async function lirePreavis(supabase: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const parDossier = new Map<string, string>();
  if (!ids.length) return parDossier;

  const { data, error } = await supabase
    .from("mails_envoyes")
    .select("numero_id, envoye_le")
    .eq("code", "M10")
    .in("numero_id", ids)
    .returns<Array<{ numero_id: string; envoye_le: string }>>();
  if (error) throw new Error(`Lecture des préavis échouée : ${error.code} ${error.message}`);

  for (const m of data ?? []) parDossier.set(m.numero_id, m.envoye_le);
  return parDossier;
}

/* ─────────────────────────────── le plan ─────────────────────────────── */

export type ARefermer = { d: DossierAbandon; jours: number; photos: PhotoAbandon[]; preavis: string; archive: boolean };
export type Retenu = { d: DossierAbandon; jours: number | null; pourquoi: string };

export type PlanAbandons = {
  dossiers: DossierAbandon[];
  colonnePosee: boolean;
  parMotif: Map<MotifEpargne, number>;
  retenus: Retenu[];
  aRefermer: ARefermer[];
};

/**
 * Qui refermer aujourd'hui, et qui est épargné ou retenu (et pourquoi). LIT
 * seulement. Lève sur une panne de lecture (le script l'affiche, la passe
 * quotidienne l'attrape).
 */
export async function planAbandons(supabase: SupabaseClient, maintenant: Date): Promise<PlanAbandons> {
  const { dossiers, colonnePosee } = await lireDossiersAbandons(supabase);

  /* Premier tri BON MARCHÉ : un majorant, rien ne passe au travers (retention.ts). */
  const presque = dossiers.filter((d) => meriteUnRegardDeRetention(d, maintenant));
  const ids = presque.map((d) => d.id);

  const photosPar = await lirePhotos(supabase, ids);
  const depotPar = await lireDepots(supabase, ids);
  const preavisPar = await lirePreavis(supabase, ids);
  /* 01/01/2027 : un magazine qu'on retouche garde son dossier ouvert. Une panne lève : rien ne se referme. */
  const retouchePar = await lireRetouchesMagazine(supabase, ids);
  /* T-113 : un dossier archivé n'a plus de page et la relève ne le balaie pas,
     donc M10 ne lui part jamais. Lecture tolérante (une panne rend un ensemble
     vide : on attend alors le préavis, le sens prudent). */
  const archives = ids.length ? await lireIdsArchives(supabase) : new Set<string>();
  /* 02/12 — un dossier d'essai ne reçoit jamais M10 (la relève le saute) :
     même traitement qu'un archivé, personne à prévenir (essai.ts). */
  const essais = ids.length ? await lireIdsEssai(supabase) : new Set<string>();

  const jalonsPar = new Map<string, Jalons>(
    presque.map((d) => {
      const photos = photosPar.get(d.id) ?? [];
      return [
        d.id,
        {
          depotLe: depotPar.get(d.id) ?? null,
          dernierePhotoLe: photos.length ? photos[photos.length - 1].created_at : null,
          magazineRetoucheLe: retouchePar.get(d.id) ?? null,
        },
      ];
    }),
  );

  const aRefermer: ARefermer[] = [];
  const retenus: Retenu[] = [];

  for (const d of presque) {
    const photos = photosPar.get(d.id) ?? [];
    const v = verdictRetention(d, maintenant, jalonsPar.get(d.id));

    if (!v.anonymisable) {
      retenus.push({ d, jours: v.jours, pourquoi: TEXTE_MOTIF[v.motif] });
      continue;
    }

    const preavis = preavisPar.get(d.id) ?? null;
    const essai = essais.has(d.id);
    const archive = archives.has(d.id) || essai;
    if (!preavisRespecte(preavis, personneAPrevenir(d.email, archive), maintenant)) {
      retenus.push({
        d,
        jours: v.jours,
        pourquoi: preavis
          ? `préavis M10 parti le ${preavis.slice(0, 10)}, moins de ${PREAVIS_JOURS} jours`
          : "préavis M10 jamais parti (jamais de fermeture sans avertissement)",
      });
      continue;
    }
    aRefermer.push({ d, jours: v.jours, photos, preavis: preavis ?? (essai ? "dossier d'essai" : archive ? "archivé" : "aucune adresse"), archive });
  }

  /* Ce qui est épargné, par motif : la preuve que rien ne mord sans raison. */
  const parMotif = new Map<MotifEpargne, number>();
  for (const d of dossiers) {
    const v = verdictRetention(d, maintenant, jalonsPar.get(d.id));
    if (!v.anonymisable) parMotif.set(v.motif, (parMotif.get(v.motif) ?? 0) + 1);
  }

  return { dossiers, colonnePosee, parMotif, retenus, aRefermer };
}

/* ─────────────────────────────── le coffre ─────────────────────────────── */

/** Ce que la fermeture demande au coffre ; le harnais passe le sien (jamais le vrai). `effacer` LÈVE sur un échec. */
export type CoffreAbandons = { effacer(cle: string): Promise<void> };

export const COFFRE_ABANDONS_REEL: CoffreAbandons = {
  async effacer(cle) {
    await makeR2().send(new DeleteObjectCommand({ Bucket: bucket(), Key: cle }));
  },
};

/**
 * Efface du coffre l'original ET la vignette de chaque photo. N'utilise PAS
 * `r2.supprimer()`, qui avale l'échec (T-048) : ici l'échec DOIT remonter, il
 * décide si l'on continue. L'échéance arrête aussi, comme un échec : la base
 * n'est pas touchée, le passage suivant reprend (les DELETE sont idempotents).
 */
async function effacerDuCoffre(
  photos: PhotoAbandon[],
  coffre: CoffreAbandons,
  jusqua: number,
): Promise<{ effaces: number; echec: string | null }> {
  let effaces = 0;
  for (const p of photos) {
    for (const cle of [p.r2_key, p.vignette_key].filter((c): c is string => Boolean(c))) {
      if (Date.now() >= jusqua) return { effaces, echec: "échéance atteinte, reprise au passage suivant" };
      try {
        await coffre.effacer(cle);
        effaces++;
      } catch (err) {
        return { effaces, echec: `${cle} : ${(err as Error)?.message}` };
      }
    }
  }
  return { effaces, echec: null };
}

/* ─────────────────────────────── la fermeture ─────────────────────────────── */

export type IncidentAbandon = { quoi: "noms" | "facture" | "journal"; code: string };

export type IssueAbandon =
  | { statut: "refermé"; effaces: number; incidents: IncidentAbandon[] }
  /* Rien n'a été touché en base : relancer réessaiera. */
  | { statut: "coffre"; effaces: number; echec: string }
  | { statut: "base"; effaces: number; code: string; message: string }
  /* Une panne qui a levé en cours de route : relancer rejoue ce qui manque (rien n'est fait deux fois). */
  | { statut: "exception"; message: string };

/**
 * Refermer UN dossier du plan : R2 d'abord, la base ensuite (patch
 * d'anonymisation + `anonymise_le`), les noms de fichiers, le job de facture,
 * le journal. À n'appeler QUE si la colonne `anonymise_le` est posée (le plan
 * le dit). Ne lève pas.
 */
export async function refermerDossier(
  supabase: SupabaseClient,
  x: ARefermer,
  o: { maintenant: Date; par: "script" | "auto"; coffre?: CoffreAbandons; jusqua?: number },
): Promise<IssueAbandon> {
  try {
    const { effaces, echec } = await effacerDuCoffre(x.photos, o.coffre ?? COFFRE_ABANDONS_REEL, o.jusqua ?? Infinity);
    if (echec) return { statut: "coffre", effaces, echec };

    /* La Lecture décrit les photos parties : elle part avant le marqueur, sinon plus rien ne reviendrait la chercher. */
    const lecture = await effacerLectureGardee(supabase, x.d.id);
    if (lecture) return { statut: "base", effaces, code: lecture.code, message: lecture.message };

    let { error } = await supabase
      .from("numeros")
      .update({ ...patchAnonymisation(), anonymise_le: o.maintenant.toISOString() })
      .eq("id", x.d.id);
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      /* Repli : `compte_id` (migration 20260904) peut ne pas exister encore.
         On rejoue SANS elle : les objets R2 sont déjà effacés, laisser la
         ligne nominative serait bien pire qu'un lien de compte survivant. */
      const { compte_id: _ignore, ...patchSansCompte } = patchAnonymisation();
      void _ignore;
      ({ error } = await supabase
        .from("numeros")
        .update({ ...patchSansCompte, anonymise_le: o.maintenant.toISOString() })
        .eq("id", x.d.id));
    }
    if (error) return { statut: "base", effaces, code: error.code, message: error.message };

    const incidents: IncidentAbandon[] = [];

    /* Le nom de fichier d'origine est de la donnée personnelle. Les LIGNES
       restent (T-023 devra ignorer ces dossiers : une ligne sans objet y est
       normale). */
    const { error: errPhotos } = await supabase.from("photos").update({ nom_origine: null }).eq("numero_id", x.d.id);
    if (errPhotos) incidents.push({ quoi: "noms", code: errPhotos.code });

    /* T-075 : le job de facture copie nom et adresse ; on les vide, la pièce
       fiscale (numéro, montants, pays) reste. 42703 = migration 20261007 pas
       passée, donc rien à vider. */
    const { error: errFacture } = await supabase
      .from("invoice_jobs")
      .update({ client: null, payload_log: null, response_log: null })
      .eq("numero_id", x.d.id);
    if (errFacture && errFacture.code !== "42703" && errFacture.code !== "PGRST204") {
      incidents.push({ quoi: "facture", code: errFacture.code });
    }

    /* Invariant nº6 : toute écriture est journalisée. C'est la seule trace
       lisible de ce qui a disparu. */
    const { error: errJournal } = await supabase.from("evenements").insert({
      numero_id: x.d.id,
      type: "dossier_anonymise",
      payload: {
        motif: "retention",
        retention_jours: RETENTION_JOURS,
        jours_inactivite: Math.round(x.jours),
        photos_effacees: effaces,
        preavis_le: x.preavis,
        ...(x.archive ? { archive: true } : {}),
        par: o.par,
      },
    });
    if (errJournal) incidents.push({ quoi: "journal", code: errJournal.code });

    return { statut: "refermé", effaces, incidents };
  } catch (err) {
    return { statut: "exception", message: (err as Error)?.message ?? "inconnue" };
  }
}
