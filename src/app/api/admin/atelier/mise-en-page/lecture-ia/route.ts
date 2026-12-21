/**
 * /api/admin/atelier/mise-en-page/lecture-ia : « Lire les photos » (17/11/2026), un appel à OpenAI par planche ou par photo.
 *
 * POST { cle, etape: "planche" | "photo", image: dataURL JPEG, numeros?: [n0, n], indice?, candidate? }
 *   - planche : 16 vignettes numérotées (≤ 1 536 px de côté), lues par gpt-5.4 (effort « low ») ;
 *   - photo : une photo (≤ 1 024 px), regardée par gpt-5.1 (effort « none », repli « minimal » si le modèle le refuse).
 * Réponse : { ok, resultat, jetons: { entree, sortie }, dollars, modele }. La réponse du modèle est RELUE par le module pur
 * (`lireReponsePlanche`, `lireReponseRegard`) : rien d'inconnu ne passe. Deux nouvelles tentatives sur 429 et 5xx.
 *
 * GARDE (T-203, OBLIGATOIRE) : les photos de clients n'ont pas encore le droit de partir chez OpenAI. Seule une création libre
 * (`libre-<uuid>`) passe ; un dossier ou une édition reçoit 403 `photos_clients_non_autorisees`, sauf `MEP_LECTURE_IA_CLIENTS=1`
 * (posée nulle part). Sans `OPENAI_API_KEY` : 503 `openai_absente`.
 *
 * 18/11 (« Composer le magazine », C20) : la planche lit quatre tags de plus (B5 : plan, moment, ambiance, personnes comptées), et deux
 * étapes s'ajoutent, sous LA MÊME garde :
 *   - voyage : { cle, etape: "voyage", indice?, comptes, lignes } : le relevé des photos (aucun nom de fichier), un appel texte gpt-5.1 ;
 *     réponse relue par `lireReponseVoyage` (les numéros restent des numéros : l'écran les rend aux photos) ;
 *   - lieux : { cle, etape: "lieux", images: [1 ou 2 planches], pays?, chapitres, noms, labels } : gpt-5.4 ; la consigne est construite
 *     ICI par le module pur (`consigneLieux`), jamais reçue du navigateur ; réponse relue par `lireReponseLieux`.
 *
 * 18/11 (feat/analyse-et-v2, la lecture COMPLÈTE) : trois étapes de plus, sous LA MÊME garde, pour qu'une lecture porte tous les tags de la
 * définition et qu'une lecture ancienne se complète sans tout repayer (`editeur/lectureComplete.ts`, consignes du complément du banc) :
 *   - complement : { cle, etape: "complement", image (planche ≤ 1 536 px), numeros: [n0, n], champs: "six" | "dix" } : gpt-5.4, les six tags
 *     de B6 (« dix » : plus les quatre de B5) ; relu par `lireReponseComplement` ;
 *   - classement : { cle, etape: "classement", image (planche de 2 à 16 candidates couverture), numeros: [1, n] } : gpt-5.4 ; relu par
 *     `lireReponseClassement` ;
 *   - regard_complement : { cle, etape: "regard_complement", image (≤ 1 024 px) } : gpt-5.1 (effort « none », même repli) ; relu par
 *     `lireReponseRegardComplement`.
 *
 * 16/12 (D40, la Lecture photo par photo) : trois étapes de plus, sous LA MÊME garde, toutes en gpt-6-luna (`etapes/`) :
 *   - fiche : { cle, etape: "fiche", photo: id } (le serveur lit l'original du dossier) ou { …, image (≤ 1 024 px) } : toute la fiche d'une photo en un appel ; valeurs hors bornes bornées, jamais jetées ;
 *   - paire : { cle, etape: "paire", images: [a, b] (≤ 512 px) } : est-ce la même photo refaite ?
 *   - projet : { cle, etape: "projet", releve } : le récit du projet, texte seul, aucune image, aucun nom de fichier.
 *
 * Rien n'est écrit en base, aucune image n'est gardée : l'image traverse la route vers OpenAI et n'est jamais journalisée.
 */

import { NextResponse } from "next/server";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import {
  LIEUX_PLANCHE_MAX_PX, PLANCHE_MAX_PX, REGARD_MAX_PX, TAILLE_MAX_DEMANDE_COMPO, corpsLieux, corpsPlanche6, corpsRegard, corpsVoyage, coutDollars, dimensionsJpeg,
  estEtapeCompo, gardeLecture, lireDemande, lireDemandeCompo, lireEnveloppe, lireReponseLieux, lireReponsePlanche6, lireReponseRegard, repliEffort,
  MAX_PX_COMPLEMENT, corpsClassement, corpsComplement, corpsRegardComplement, estEtapeComplement, lireDemandeComplement, lireReponseClassement,
  lireReponseComplement, lireReponseRegardComplement,
  type CorpsCompo, type Jetons,
} from "@/lib/mise-en-page/editeur";
import { estEtapeLecture, lireDemandeLecture } from "@/lib/mise-en-page/etapes/demandes";
import { FICHE_MAX_PX, corpsFiche, lireReponseFiche, type Bords } from "@/lib/mise-en-page/etapes/fichePhoto";
import { PAIRE_MAX_PX, corpsPaire, lireReponsePaire } from "@/lib/mise-en-page/etapes/reprises";
import { corpsProjet, lireReponseProjet } from "@/lib/mise-en-page/etapes/ficheProjet";
import { estCleDossier } from "@/lib/mise-en-page/editeur/lireLesPhotos";
import { avecBords, photoDuDossier, type ImageLue } from "./images";
import { SANS_CACHE, lireCorpsBorne, refus, refusCorps } from "../magazines/commun";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/* LITTÉRAL : une valeur calculée passe tsc et lint puis casse `next build` (segment config). */
export const maxDuration = 60;

const URL_OPENAI = "https://api.openai.com/v1/responses";
/** Le temps laissé à OpenAI sur toute la requête (tentatives comprises), sous la `maxDuration`. */
const BUDGET_MS = 55_000;
const ATTENTES_MS = [3_000, 6_000];

type Appel = { ok: true; reponse: unknown; jetons: Jetons; modele: CorpsCompo["model"] } | { ok: false; statut: number; erreur: string };

async function appeler(corps: CorpsCompo, cle: string, fin: number): Promise<Appel> {
  let c = corps;
  let relances = 0;
  let repliFait = false;
  for (;;) {
    const reste = fin - Date.now();
    if (reste < 2_000) return { ok: false, statut: 504, erreur: "openai_trop_long" };
    let rep: Response;
    try {
      rep = await fetch(URL_OPENAI, {
        method: "POST", headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
        body: JSON.stringify(c), signal: AbortSignal.timeout(reste), cache: "no-store",
      });
    } catch {
      return { ok: false, statut: 504, erreur: "openai_injoignable" };
    }
    if (rep.ok) {
      let j: unknown;
      try { j = await rep.json(); } catch { return { ok: false, statut: 502, erreur: "openai_illisible" }; }
      const e = lireEnveloppe(j);
      if (!e.ok) return { ok: false, statut: 502, erreur: "openai_reponse_refusee" };
      return { ok: true, reponse: e.valeur.texte, jetons: e.valeur.jetons, modele: c.model };
    }
    const texte = (await rep.text().catch(() => "")).slice(0, 400);
    /* le repli de l'essai : gpt-5.1 sans raisonnement refusé, on redemande au minimum (une seule fois, sans compter une tentative) */
    const repli = repliEffort(c.reasoning.effort);
    if (rep.status === 400 && repli && !repliFait && /reasoning/i.test(texte) && /effort/i.test(texte)) { c = { ...c, reasoning: { effort: repli } }; repliFait = true; continue; }
    /* deux nouvelles tentatives sur 429 et 5xx (3 s, puis 6 s) */
    if ((rep.status === 429 || rep.status >= 500) && relances < ATTENTES_MS.length) { await new Promise((ok) => setTimeout(ok, ATTENTES_MS[relances])); relances += 1; continue; }
    console.error("[admin/mise-en-page/lecture-ia] OpenAI", rep.status);
    return { ok: false, statut: 502, erreur: rep.status === 429 ? "openai_sature" : "openai_erreur" };
  }
}


/** GET ?cle=… : la lecture est-elle ouverte pour ce projet ? Aucun appel à OpenAI, rien d'écrit : l'écran s'en sert pour griser ou non son bouton. */
export async function GET(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return refus(401, "non_authentifie");
  const garde = gardeLecture(new URL(request.url).searchParams.get("cle"), { OPENAI_API_KEY: process.env.OPENAI_API_KEY, MEP_LECTURE_IA_CLIENTS: process.env.MEP_LECTURE_IA_CLIENTS });
  return NextResponse.json({ ok: true, ouvert: garde.ok, raison: garde.ok ? null : garde.erreur }, { status: 200, headers: SANS_CACHE });
}

export async function POST(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return refus(401, "non_authentifie");
  const lu = await lireCorpsBorne(request, TAILLE_MAX_DEMANDE_COMPO);
  if (!lu.ok) return refusCorps(lu.raison);
  const garde = gardeLecture(lu.corps.cle, { OPENAI_API_KEY: process.env.OPENAI_API_KEY, MEP_LECTURE_IA_CLIENTS: process.env.MEP_LECTURE_IA_CLIENTS });
  if (!garde.ok) return refus(garde.statut, garde.erreur);
  if (estEtapeLecture(lu.corps)) return etapeLecture(lu.corps, garde.cle);
  if (estEtapeCompo(lu.corps)) return etapeCompo(lu.corps);
  if (estEtapeComplement(lu.corps)) return etapeComplement(lu.corps);
  const d = lireDemande(lu.corps);
  if (!d.ok) return refus(400, d.phrase);
  const dem = d.valeur;
  const octets = Buffer.from(dem.image.slice(dem.image.indexOf(",") + 1), "base64");
  const dim = dimensionsJpeg(new Uint8Array(octets.buffer, octets.byteOffset, octets.byteLength));
  const max = dem.etape === "planche" ? PLANCHE_MAX_PX : REGARD_MAX_PX;
  if (!dim || dim.l < 1 || dim.h < 1 || Math.max(dim.l, dim.h) > max) return refus(400, "image_hors_bornes");

  const fin = Date.now() + BUDGET_MS;
  const cleOpenAI = process.env.OPENAI_API_KEY as string;
  const r = await appeler(dem.etape === "planche" ? corpsPlanche6(dem.image) : corpsRegard(dem.image, dem.pourquoi, dem.indice), cleOpenAI, fin);
  if (!r.ok) return refus(r.statut, r.erreur);
  const dollars = coutDollars(r.modele, r.jetons);
  const relu = dem.etape === "planche" ? lireReponsePlanche6(r.reponse, dem.n0, dem.n) : lireReponseRegard(r.reponse);
  /* une réponse hors contrat est payée quand même : le coût est rendu pour que l'écran le compte */
  if (!relu.ok) return refus(502, "reponse_hors_contrat", { phrase: relu.phrase, jetons: r.jetons, dollars, modele: r.modele });
  return NextResponse.json({ ok: true, resultat: relu.valeur, jetons: r.jetons, dollars, modele: r.modele }, { status: 200, headers: SANS_CACHE });
}

/** Les deux étapes de la composition (18/11), APRÈS la garde : le voyage (texte seul) et les lieux (une ou deux planches). */
async function etapeCompo(corps: Record<string, unknown>): Promise<Response> {
  const d = lireDemandeCompo(corps);
  if (!d.ok) return refus(400, d.phrase);
  const dem = d.valeur;
  if (dem.etape === "lieux") {
    for (const image of dem.images) {
      const octets = Buffer.from(image.slice(image.indexOf(",") + 1), "base64");
      const dim = dimensionsJpeg(new Uint8Array(octets.buffer, octets.byteOffset, octets.byteLength));
      if (!dim || dim.l < 1 || dim.h < 1 || dim.l > LIEUX_PLANCHE_MAX_PX || dim.h > LIEUX_PLANCHE_MAX_PX) return refus(400, "image_hors_bornes");
    }
  }
  const fin = Date.now() + BUDGET_MS;
  const r = await appeler(dem.etape === "voyage" ? corpsVoyage(dem.texte) : corpsLieux(dem.consigne, dem.images), process.env.OPENAI_API_KEY as string, fin);
  if (!r.ok) return refus(r.statut, r.erreur);
  const dollars = coutDollars(r.modele, r.jetons);
  /* le voyage revient tel quel (les numéros sont rendus aux photos par l'écran, puis relus par `lireReponseVoyage`) ; les lieux sont relus ici */
  if (dem.etape === "voyage") {
    let brut: unknown;
    try { brut = typeof r.reponse === "string" ? (JSON.parse(r.reponse) as unknown) : r.reponse; } catch { return refus(502, "reponse_hors_contrat", { phrase: "voyage illisible", jetons: r.jetons, dollars, modele: r.modele }); }
    return NextResponse.json({ ok: true, resultat: brut, jetons: r.jetons, dollars, modele: r.modele }, { status: 200, headers: SANS_CACHE });
  }
  const relu = lireReponseLieux(r.reponse, dem.chapitres, dem.labels);
  if (!relu.ok) return refus(502, "reponse_hors_contrat", { phrase: relu.phrase, jetons: r.jetons, dollars, modele: r.modele });
  return NextResponse.json({ ok: true, resultat: relu.valeur, jetons: r.jetons, dollars, modele: r.modele }, { status: 200, headers: SANS_CACHE });
}

/** La lecture COMPLÈTE (18/11), APRÈS la garde : la planche de complément, le classement des couvertures, le regard complémentaire. */
async function etapeComplement(corps: Record<string, unknown>): Promise<Response> {
  const d = lireDemandeComplement(corps);
  if (!d.ok) return refus(400, d.phrase);
  const dem = d.valeur;
  const octets = Buffer.from(dem.image.slice(dem.image.indexOf(",") + 1), "base64");
  const dim = dimensionsJpeg(new Uint8Array(octets.buffer, octets.byteOffset, octets.byteLength));
  if (!dim || dim.l < 1 || dim.h < 1 || Math.max(dim.l, dim.h) > MAX_PX_COMPLEMENT[dem.etape]) return refus(400, "image_hors_bornes");
  const fin = Date.now() + BUDGET_MS;
  const c = dem.etape === "complement" ? corpsComplement(dem.image, dem.champs) : dem.etape === "classement" ? corpsClassement(dem.image) : corpsRegardComplement(dem.image);
  const r = await appeler(c, process.env.OPENAI_API_KEY as string, fin);
  if (!r.ok) return refus(r.statut, r.erreur);
  const dollars = coutDollars(r.modele, r.jetons);
  const relu = dem.etape === "complement" ? lireReponseComplement(r.reponse, dem.n0, dem.n, dem.champs)
    : dem.etape === "classement" ? lireReponseClassement(r.reponse, dem.n) : lireReponseRegardComplement(r.reponse);
  /* une réponse hors contrat est payée quand même : le coût est rendu pour que l'écran le compte */
  if (!relu.ok) return refus(502, "reponse_hors_contrat", { phrase: relu.phrase, jetons: r.jetons, dollars, modele: r.modele });
  return NextResponse.json({ ok: true, resultat: relu.valeur, jetons: r.jetons, dollars, modele: r.modele }, { status: 200, headers: SANS_CACHE });
}

/** La Lecture photo par photo (16/12, D40), APRÈS la garde : la fiche d'une photo, deux photos comparées, le récit du projet. */
async function etapeLecture(corps: Record<string, unknown>, cle: string): Promise<Response> {
  const t0 = Date.now();
  const d = lireDemandeLecture(corps);
  if (!d.ok) return refus(400, d.phrase);
  const dem = d.valeur;
  /* un dossier : le serveur lit la vraie photo ; sinon l'écran a envoyé l'image */
  let lue: ImageLue | null = null;
  if (dem.etape === "fiche" && dem.photo !== null) {
    if (!estCleDossier(cle)) return refus(400, "photo_hors_dossier");
    lue = await photoDuDossier(cle, dem.photo);
    if (!lue) return refus(415, "photo_illisible");
  }
  let envoi: { image: string; bords: Bords | null } = { image: "", bords: null };
  const image1 = dem.etape === "fiche" ? lue?.image ?? dem.image ?? "" : "";
  for (const image of dem.etape === "fiche" ? [image1] : dem.etape === "paire" ? dem.images : []) {
    const octets = Buffer.from(image.slice(image.indexOf(",") + 1), "base64");
    const dim = dimensionsJpeg(new Uint8Array(octets.buffer, octets.byteOffset, octets.byteLength));
    if (!dim || dim.l < 1 || dim.h < 1 || Math.max(dim.l, dim.h) > (dem.etape === "fiche" ? FICHE_MAX_PX : PAIRE_MAX_PX)) return refus(400, "image_hors_bornes");
    if (dem.etape === "fiche") envoi = await avecBords(image, dim.l, dim.h);
  }
  const c = dem.etape === "fiche" ? corpsFiche(envoi.image, lue?.ou ?? null, lue?.pays ?? null) : dem.etape === "paire" ? corpsPaire(dem.images[0], dem.images[1]) : corpsProjet(dem.releve);
  const r = await appeler(c, process.env.OPENAI_API_KEY as string, t0 + BUDGET_MS);
  if (!r.ok) return refus(r.statut, r.erreur);
  const dollars = coutDollars(r.modele, r.jetons);
  const relu = dem.etape === "fiche" ? lireReponseFiche(r.reponse, envoi.bords) : dem.etape === "paire" ? lireReponsePaire(r.reponse) : lireReponseProjet(r.reponse);
  if (!relu.ok) return refus(502, "reponse_hors_contrat", { phrase: relu.phrase, jetons: r.jetons, dollars, modele: r.modele });
  return NextResponse.json({ ok: true, resultat: relu.valeur, jetons: r.jetons, dollars, modele: r.modele, ms: Date.now() - t0, ...(lue ? { mini: lue.mini, gris: lue.gris, nettete: lue.nettete, couleurs: lue.couleurs } : {}) }, { status: 200, headers: SANS_CACHE });
}
