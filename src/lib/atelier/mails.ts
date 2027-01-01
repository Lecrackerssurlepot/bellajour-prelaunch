import { origineDuSite } from "@/lib/site";
import type { SupabaseClient, PostgrestError } from "@supabase/supabase-js";
import { logEvenement } from "./evenements";
import { EVT_DOSSIER_ESSAI } from "./essai";
import { sendBrevoEmailDetail, deleteBrevoScheduledEmail } from "@/lib/brevo";
import {
  dateProgrammee,
  identifiantBrevoPourUrl,
  messageAAnnuler,
  verdictAnnulation,
  type EvenementProgramme,
  type VerdictAnnulation,
} from "./programme";
import { centimesDuDossier, eurosDuDossier, type PalierCle } from "./prix";
import { totalCommande, portClient } from "./livraison";
import { quantiteDuDossier } from "./exemplaires";
import { ajouterJours, formaterJour } from "./dates";
import { etapeDepot } from "./urgence";
import { creditDuPourMail, parametreCredit } from "./fondatrice";
import {
  CODES_RELANCE,
  MODELE_RELANCE,
  estCodeRelance,
  type CodeRelance,
} from "./relance";
import {
  dateDeCloture,
  doitPrevenirCloture,
  meriteUnRegardDeRetention,
  type Jalons,
  type NumeroPourRetention,
} from "./retention";
import { lireRetouchesMagazine } from "./retouchesMagazine";

/**
 * Les mails de l'atelier (PRD §10) — un seul chemin d'envoi pour tous.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * TROIS GARANTIES, DANS CET ORDRE
 *
 * 1. ON N'ENVOIE JAMAIS UN MAIL QUI TOMBE SUR UNE PAGE VIDE.
 *    M3 annonce « votre couverture » et un prix : sans `apercu_urls` ni
 *    `palier`, la cliente clique et trouve une page sans image et sans
 *    montant. Le dossier incomplet n'est pas envoyé, il est SIGNALÉ.
 *
 * 2. ON N'ENVOIE JAMAIS DEUX FOIS.
 *    L'insertion dans `mails_envoyes` est le verrou (unique sur numero_id +
 *    code). Elle a lieu AVANT l'appel à Brevo : deux relèves simultanées,
 *    une seule gagne. Voir la migration 20260824 pour le pourquoi de la
 *    table plutôt que d'une colonne.
 *
 * 3. UN ÉCHEC BREVO NE PERD PAS LE MAIL.
 *    Si l'envoi échoue, le verrou est RETIRÉ et l'échec journalisé : la
 *    relève suivante réessaiera. Sans ça, M3 — le mail dont dépend tout le
 *    chiffre d'affaires — pourrait disparaître sur un 500 de Brevo sans que
 *    personne ne le sache jamais.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * `evenements` garde son rôle de récit (invariant nº6) : chaque départ y
 * écrit une ligne `mail_envoye`, chaque échec une ligne `mail_echec`. La
 * table de verrou, elle, se nettoie sans remords quand il faut relancer.
 */

const SITE_URL = origineDuSite(process.env.NEXT_PUBLIC_SITE_URL);

export type CodeMail =
  /* M0 — l'accusé, PROGRAMMÉ à la seconde où le dossier existe (fin de
     l'écran 4) pour quinze minutes plus tard, et annulé si une photo arrive
     entre-temps (T-116, `programme.ts`). Voir la route POST /api/atelier/numero. */
  | "M0"
  | "M1"
  | "M2"
  /* M2b — le dépôt resté en plan. Voir codesPour, case "photos_recues". */
  | "M2b"
  | "M3"
  | "M3b"
  | "M4"
  | "M5"
  | "M6"
  | "M7"
  /* M7b — « votre magazine est arrivé » (03/09). Part au passage en
     `livree` (signal Cloudprinter ItemDeliveryCompleted, ou geste manuel),
     avec le lien du PDF souvenir. Exige `souvenir_pdf_key` : jamais un mail
     vers un fichier qui n'existe pas. */
  | "M7b"
  | "M8"
  | "M9"
  /* M10 — le préavis de fermeture (T-076). Le seul mail qui annonce une
     PERTE, et le seul, avec M2, à n'avoir aucun prédécesseur. Voir codesPour,
     case "photos_recues", et src/lib/atelier/retention.ts. */
  | "M10"
  /* Les relances MANUELLES (lot « relancer un client », 11/09/2026). Elles
     n'apparaissent JAMAIS dans `codesPour` : le balayage ne les envoie pas,
     seul /admin le fait. Elles empruntent le gabarit et les paramètres du
     mail automatique correspondant — voir MODELE_RELANCE dans relance.ts. */
  | CodeRelance;

/**
 * Le code dont `code` emprunte le GABARIT, les paramètres et les exigences.
 *
 * Pour tous les mails du PRD, c'est lui-même. Pour une relance manuelle,
 * c'est le mail automatique qu'elle rejoue : RP2 lit M2b de bout en bout. Un
 * seul endroit décide, sinon le template, les paramètres et le contrôle de
 * complétude finiraient par ne plus parler du même mail.
 */
export function modeleDe(code: CodeMail): Exclude<CodeMail, CodeRelance> {
  return estCodeRelance(code) ? MODELE_RELANCE[code] : (code as Exclude<CodeMail, CodeRelance>);
}

/** Les colonnes de `numeros` que tout envoi doit avoir sous la main. */
export const CHAMPS_MAIL =
  "id, token, etat, titre, prenom, email, nb_photos, nb_pages, palier, apercu_urls, " +
  "consent_photos, created_at, etat_maj_le, transporteur, tracking_url, tracking_code, " +
  "stripe_payment_intent, retouches_demandees_le, souvenir_pdf_key, " +
  "prix_centimes, livraison_centimes, pays_livraison, livraison_niveau, " +
  "prix_ht_centimes, quantite";

/**
 * `CHAMPS_MAIL` sans ses colonnes les plus fraîches (le prix gelé et la
 * livraison, migration 20260910) — le REPLI du select ci-dessous. Si la
 * migration qui ajoute les dernières colonnes de `CHAMPS_MAIL` n'est pas
 * encore passée, PostgREST répond 42703 et le select ENTIER échoue : la relève
 * quotidienne, la page Santé et la page cliente `/numero` tomberaient toutes
 * pour une colonne dont l'absence ne devrait changer qu'un chiffre. (Sans
 * `prix_centimes`, le prix se recalcule depuis la grille, exactement comme
 * avant le gel : le comportement sûr.)
 * ⚠️ En AJOUTANT une colonne à `CHAMPS_MAIL`, la retirer ICI aussi : le repli
 * doit rester « CHAMPS_MAIL moins les colonnes dont la migration peut
 * manquer ». (`tracking_code`, migration 20260829 appliquée et vérifiée le
 * 30/08, est donc revenue dans le repli ; `souvenir_pdf_key`, 20260903
 * appliquée, aussi.)
 */
export const CHAMPS_MAIL_REPLI =
  "id, token, etat, titre, prenom, email, nb_photos, nb_pages, palier, apercu_urls, " +
  "consent_photos, created_at, etat_maj_le, transporteur, tracking_url, tracking_code, " +
  "stripe_payment_intent, retouches_demandees_le, souvenir_pdf_key";

/**
 * Lit `numeros` avec `CHAMPS_MAIL`, et RETOMBE sur `CHAMPS_MAIL_REPLI` quand
 * une colonne fraîche manque encore (PostgREST 42703, `undefined_column`).
 * Même idiome que `donnees.ts::lireNumeros` (T-082). Toute autre erreur est
 * rendue telle quelle : chaque appelant garde son propre traitement.
 *
 * Dormant dans le cas normal — toutes les colonnes existent, une requête et
 * pas deux. Il ne sert qu'à la fenêtre entre un déploiement et sa migration,
 * où il empêche « une colonne manque » de devenir « aucun mail ne part ».
 *
 * `requete` reçoit la liste de colonnes et rend la requête Supabase déjà
 * filtrée ET exécutée (l'appelant garde ses `.eq`/`.in`/`.maybeSingle`/
 * `.returns`). Elle DOIT reconstruire la requête à chaque appel : un builder
 * Supabase ne se rejoue pas.
 */
/**
 * Le repli INTERMÉDIAIRE (16/09/2026) : sans les deux colonnes de la migration
 * 20260916 (le HT gelé et les exemplaires), mais AVEC le prix et le port gelés
 * de 20260910, appliquée depuis le 10/09. Sans ce niveau, une colonne du
 * 16/09 encore absente faisait perdre le prix gelé aux mails, donc retenait
 * M3 (`manquePour` exige le port) : prouvé en local le 16/09.
 */
export const CHAMPS_MAIL_SANS_EXEMPLAIRES =
  "id, token, etat, titre, prenom, email, nb_photos, nb_pages, palier, apercu_urls, " +
  "consent_photos, created_at, etat_maj_le, transporteur, tracking_url, tracking_code, " +
  "stripe_payment_intent, retouches_demandees_le, souvenir_pdf_key, " +
  "prix_centimes, livraison_centimes, pays_livraison, livraison_niveau";

export async function lireNumerosMail<D>(
  requete: (champs: string) => PromiseLike<{ data: D; error: PostgrestError | null }>,
): Promise<{ data: D; error: PostgrestError | null }> {
  const avec = await requete(CHAMPS_MAIL);
  if (!avec.error || avec.error.code !== "42703") return avec;
  const sansExemplaires = await requete(CHAMPS_MAIL_SANS_EXEMPLAIRES);
  if (!sansExemplaires.error || sansExemplaires.error.code !== "42703") {
    console.error(
      "[atelier/mails] 42703 sur CHAMPS_MAIL : prix_ht_centimes ou quantite manque (migration 20260916), " +
        "repli sur les colonnes du 10/09. Un exemplaire, et le TTC gelé fait foi.",
    );
    return sansExemplaires;
  }
  console.error(
    "[atelier/mails] 42703 sur CHAMPS_MAIL : une colonne fraîche manque, repli sur CHAMPS_MAIL_REPLI. " +
      "Vérifier que la dernière migration de `numeros` est appliquée (le champ absent restera vide jusque-là).",
  );
  return requete(CHAMPS_MAIL_REPLI);
}

export type NumeroPourMail = {
  id: string;
  token: string;
  titre: string | null;
  prenom: string | null;
  email: string | null;
  nb_photos: number | null;
  nb_pages: number | null;
  palier: PalierCle | null;
  apercu_urls: unknown;
  /* ⚠️ Le prix GELÉ à la publication de l'aperçu (migration 20260910).
     OPTIONNEL, et c'est délibéré : le repli `CHAMPS_MAIL_REPLI` le laisse
     `undefined` tant que la migration n'est pas passée, et le prix retombe
     alors sur la grille (`eurosDuDossier`, prix.ts). Aucun mail ne part sans
     prix pour autant. */
  prix_centimes?: number | null;
  /* Le PORT TTC gelé au devis, et sa destination (lot 6, 10/09). OPTIONNELS
     pour la même raison que `prix_centimes` : le repli `CHAMPS_MAIL_REPLI` les
     laisse `undefined` tant que la migration 20260910 n'est pas passée.
     ⚠️ Contrairement au prix, ils n'ont AUCUN repli de calcul : un port ne se
     recalcule pas depuis une grille, il vient d'un devis. Leur absence retient
     donc les trois mails qui annoncent un total (cf. `manquePour`), plutôt que
     d'envoyer « 37 € » à quelqu'un à qui Stripe demandera 48 €. */
  livraison_centimes?: number | null;
  pays_livraison?: string | null;
  /* Le HT gelé et les exemplaires (migration 20260916). OPTIONNELS, mêmes
     replis : sans eux, un exemplaire et le TTC gelé. */
  prix_ht_centimes?: number | null;
  quantite?: number | null;
};

/** Ce qu'il faut EN PLUS pour décider quels mails sont dus (cf. codesPour). */
export type NumeroPourReleve = NumeroPourMail & {
  etat: string;
  consent_photos: boolean | null;
  created_at: string | null;
  etat_maj_le: string | null;
  transporteur: string | null;
  tracking_url: string | null;
  /* ⚠️ Colonne de la migration 20260829, appliquée et vérifiée le 30/08.
     Avant elle, un select de CHAMPS_MAIL serait tombé en 42703. */
  tracking_code: string | null;
  stripe_payment_intent: string | null;
  retouches_demandees_le: string | null;
  /* ⚠️ Colonne de la migration 20260903 (PDF souvenir). Absente en base, le
     repli CHAMPS_MAIL_REPLI la laisse `undefined` : M7b reste « incomplet »
     jusqu'à la migration, et c'est voulu. */
  souvenir_pdf_key: string | null;
};

export type Resultat =
  | { statut: "envoye"; template: number }
  /* T-116 — accepté par Brevo pour une heure future. Le verrou est posé
     comme pour un envoi ; `annulerMailProgramme` peut encore le retirer. */
  | { statut: "programme"; template: number; pour: string }
  | { statut: "deja_envoye" }
  | { statut: "incomplet"; manque: string[] }
  | { statut: "sans_template" }
  | { statut: "echec" };

/* Les identifiants de template vivent en variable d'environnement, jamais en
   dur : les ID diffèrent entre le compte de test et le compte réel. Lus à
   CHAQUE appel (et non au chargement du module) pour qu'un ajout de variable
   sur Vercel prenne effet au redéploiement sans dépendre du cache de module. */
export function templatePour(code: CodeMail, varianteCorrigee = false): number | undefined {
  /* ── T-134 — LE SECOND GABARIT DE M5 (23/09/2026) ──────────────────
     Republier après des corrections envoie le MÊME code M5 (donc le même
     verrou, le même garde-fou de chaîne, la même auto-validation à J+7),
     mais un AUTRE texte : « vos corrections sont faites » au lieu de
     « votre numéro est composé ».

     Deux gabarits et pas une conditionnelle dans un seul, parce que
     l'OBJET doit changer : sans ça, Gmail empile le second mail sous le
     premier et le client le prend pour un doublon. Le dépôt n'utilise
     `{% if %}` que dans des corps de mail, jamais dans un sujet.

     ⚠️ LE REPLI EST LA GARANTIE, PAS UN CONFORT. Si la variable manque,
     on rend le gabarit M5 ORDINAIRE : le mail part, avec le mauvais
     texte. Rendre `undefined` ici aurait déclenché `sans_template` plus
     bas, c'est-à-dire un mail sauté SANS poser le verrou, donc re-sauté à
     chaque relève, indéfiniment et sans erreur. Un texte à côté vaut
     mieux qu'un silence définitif. */
  if (varianteCorrigee && modeleDe(code) === "M5") {
    const corrige = Number(process.env.BREVO_TEMPLATE_M5C_ID) || undefined;
    if (corrige) return corrige;
    console.error(
      "[atelier/mails] M5 « corrections faites » demandé mais BREVO_TEMPLATE_M5C_ID absent — repli sur le gabarit M5 ordinaire",
    );
  }

  const brut = {
    M0: process.env.BREVO_TEMPLATE_M0_ID,
    M1: process.env.BREVO_TEMPLATE_M1_ID,
    M2: process.env.BREVO_TEMPLATE_M2_ID,
    M2b: process.env.BREVO_TEMPLATE_M2B_ID,
    M3: process.env.BREVO_TEMPLATE_M3_ID,
    M3b: process.env.BREVO_TEMPLATE_M3B_ID,
    M4: process.env.BREVO_TEMPLATE_M4_ID,
    M5: process.env.BREVO_TEMPLATE_M5_ID,
    M6: process.env.BREVO_TEMPLATE_M6_ID,
    M7: process.env.BREVO_TEMPLATE_M7_ID,
    M7b: process.env.BREVO_TEMPLATE_M7B_ID,
    M8: process.env.BREVO_TEMPLATE_M8_ID,
    M9: process.env.BREVO_TEMPLATE_M9_ID,
    M10: process.env.BREVO_TEMPLATE_M10_ID,
  }[modeleDe(code)];
  return Number(brut) || undefined;
}

/**
 * Le template de ce mail est-il configuré ?
 *
 * Sert à /admin : l'écran de confirmation doit dire « elle ne sera PAS
 * prévenue » quand le template manque encore. Un drapeau écrit en dur dans la
 * table des transitions mentirait le jour où la variable arrive.
 */
export function templateExiste(code: string): boolean {
  return templatePour(code as CodeMail) !== undefined;
}

/** Ce que chaque mail annonce, pour l'afficher à l'atelier. */
const OBJET_BASE: Record<Exclude<CodeMail, CodeRelance>, string> = {
  M0: "votre numéro est ouvert, il attend vos photos",
  M1: "c'est parti, nous avons vos photos",
  M2: "il manque les photos",
  M2b: "vos photos sont là, il manque votre accord",
  M3: "votre couverture est prête",
  M3b: "relance, votre numéro vous attend",
  M4: "paiement reçu",
  M5: "la maquette complète",
  M6: "départ à l'impression",
  M7: "votre numéro est en route",
  M7b: "votre magazine est arrivé, avec son PDF",
  M8: "le prochain moment ?",
  M9: "quelques photos de plus ?",
  M10: "votre numéro va se refermer",
};

/**
 * Les objets, relances manuelles comprises.
 *
 * Une relance annonce EXACTEMENT ce qu'annonce le mail qu'elle rejoue : elle
 * en emprunte le gabarit. Recopier les neuf libellés à la main, c'était
 * s'assurer qu'ils divergent au premier mail dont on change le propos.
 */
export const OBJET_MAIL: Record<CodeMail, string> = {
  ...OBJET_BASE,
  ...(Object.fromEntries(
    CODES_RELANCE.map((c) => [c, OBJET_BASE[MODELE_RELANCE[c]]]),
  ) as Record<CodeRelance, string>),
};

/**
 * Le titre tel qu'il se lit dans un objet de mail.
 *
 * L'écran 3 autorise explicitement « Je ne sais pas encore, choisissez pour
 * moi » : le titre peut être vide, et l'objet ne peut pas commencer par une
 * virgule. Majuscule, parce que ça ouvre une phrase.
 */
export function titrePourMail(titre: string | null | undefined): string {
  return titre?.trim() || "Votre numéro";
}

/**
 * Ce qui manque pour que le mail ait un sens. Fonction PURE : la relève s'en
 * sert pour dire à l'atelier ce qu'il reste à saisir, sans rien envoyer.
 */
export function manquePour(codeDemande: CodeMail, n: NumeroPourMail): string[] {
  /* Une relance manuelle doit passer le contrôle du mail qu'elle rejoue :
     RA2 exige la couverture et le prix, exactement comme M3b. */
  const code = modeleDe(codeDemande);
  const manque: string[] = [];
  if (!n.email) manque.push("email");

  /* Tous les mails postérieurs à la publication de l'aperçu annoncent une
     pagination et un prix : sans eux, la page sur laquelle ils envoient est
     muette sur ce qui a été acheté. */
  if (["M3", "M3b", "M4", "M5", "M6", "M7"].includes(code)) {
    if (!n.nb_pages) manque.push("nb_pages");
    if (!n.palier) manque.push("palier");
  }
  /* M2b dit « vos N photos sont arrivées ». À zéro, il devient M2 et ce
     n'est plus le même mail : on refuse plutôt que de promettre du vide. */
  if (code === "M2b" && !(n.nb_photos ?? 0)) manque.push("nb_photos");

  /* M7 annonce un transporteur : sans lui, « votre numéro est en route » ne
     dit pas par qui, et la cliente n'a rien à suivre. */
  if (code === "M7" && !(n as Partial<NumeroPourReleve>).transporteur) {
    manque.push("transporteur");
  }
  /* M7b offre le magazine en PDF : sans le fichier au coffre, le lien du
     mail tomberait sur un 404. Même règle que le transporteur pour M7 —
     jamais un mail qui promet ce qui n'existe pas. */
  if (code === "M7b" && !(n as Partial<NumeroPourReleve>).souvenir_pdf_key) {
    manque.push("souvenir_pdf_key");
  }
  /* ── LE PORT EST EXIGÉ PAR LES MAILS QUI ANNONCENT UN TOTAL ────────
     M3 (« votre couverture est prête »), M3b (sa relance) et le M10 d'une
     couverture prête portent tous les trois le LIEN DE PAIEMENT et disent un
     montant. Depuis que la livraison se facture en sus (lot 6, 10/09/2026),
     ce montant n'est complet qu'avec le port : sans lui, le mail annoncerait
     37 € et Stripe en demanderait 48. C'est exactement la garantie nº1 du
     module — jamais un mail qui tombe sur une page vide ou fausse — appliquée
     à un chiffre au lieu d'une image.

     Le dossier est SIGNALÉ, pas envoyé : la relève le remonte à l'atelier, qui
     republie l'aperçu pour poser le port. Et /api/atelier/checkout refuserait
     de toute façon le paiement (`livraison_indisponible`) : sans cette règle,
     on enverrait un mail vers un bouton qui ne marche pas.

     ⚠️ `undefined` (repli 42703, migration pas passée) et `null` (devis jamais
     fait) se traitent PAREIL : dans les deux cas on ne sait pas. M10 ne
     l'exige que s'il va parler d'une couverture prête — un dépôt abandonné n'a
     ni prix ni port à annoncer.

     ⚠️ SANS PAYS, LE PORT N'EST PLUS EXIGÉ (11/09/2026). C'est le cas des
     dossiers ouverts avant l'écran 4 : l'atelier ne devine plus leur
     destination, le client la choisit lui-même sur sa page, et la livraison
     est chiffrée à cet instant. Retenir le mail reviendrait alors à ne jamais
     lui écrire — donc à ne jamais l'amener sur la page où la question se
     pose. Le mail part, et il DIT que le port sera chiffré selon son pays
     (`PAYS_A_CHOISIR`), au lieu d'annoncer un total qu'il ne peut pas
     connaître. Le pays connu, en revanche, exige toujours son port : là, un
     total incomplet serait un mensonge évitable. */
  const exigeLePort =
    code === "M3" ||
    code === "M3b" ||
    (code === "M10" &&
      (n as Partial<NumeroPourReleve>).etat === "apercu_pret" &&
      Boolean(n.nb_pages && n.palier));
  if (exigeLePort && n.pays_livraison) {
    if (typeof n.livraison_centimes !== "number") manque.push("livraison_centimes");
  }

  if (code === "M3" || code === "M3b") {
    const a = n.apercu_urls;
    const vide =
      !a ||
      (Array.isArray(a) && a.length === 0) ||
      (typeof a === "object" && !Array.isArray(a) && Object.keys(a as object).length === 0);
    if (vide) manque.push("apercu_urls");
  }
  return manque;
}

/** L'échéance d'auto-validation annoncée par M5 (PRD §11). */
export const JOURS_AVANT_AUTO_VALIDATION = 7;

/**
 * Les variables envoyées à Brevo pour ce mail.
 *
 * Exportée pour être VÉRIFIÉE : `scripts/verif-mails-brevo.mjs` compare cette
 * liste aux `{{ params.X }}` réellement présents dans chaque template. Un
 * template qui attend une variable que le code n'envoie pas produit un trou
 * silencieux dans le mail — pas une erreur, juste un mot manquant que
 * personne ne remarque avant qu'une cliente le signale.
 */
/**
 * Des CENTIMES vers ce qu'un mail écrit : « 11,06 », « 7 ». Sans le symbole —
 * les templates posent le `&euro;` eux-mêmes, avec leur espace insécable.
 * Décimales seulement quand elles disent quelque chose : « 7,00 » fait
 * comptable, et l'atelier ne l'est pas (même règle que `formaterCentimes`).
 */
function eurosDeCentimesTexte(centimes: number): string {
  const arrondi = Math.abs(Math.round(centimes));
  const euros = Math.floor(arrondi / 100);
  const cts = arrondi % 100;
  return cts === 0 ? String(euros) : `${euros},${String(cts).padStart(2, "0")}`;
}

/**
 * LE TOTAL D'UN MAIL QUI VEND — les quatre paramètres de la livraison.
 *
 * ⚠️ TOUJOURS LES QUATRE, TOUJOURS PRÉSENTS, quitte à être vides. Le
 * `{% if params.X %}` de Brevo traite la chaîne vide comme faux, donc le bloc
 * disparaît de lui-même ; mais la LISTE des paramètres envoyés doit rester
 * identique d'un dossier à l'autre, sinon `scripts/verif-mails-brevo.ts` ne
 * peut plus la comparer aux `{{ params.X }}` des templates. Même discipline
 * que `CREDIT_FONDATRICE` et `PHOTOS_DEPOSEES`.
 *
 * Le calcul lui-même vit dans `totalCommande` (livraison.ts, module pur) : le
 * mail, la page d'état 2 et le checkout additionnent tous les trois par la
 * MÊME fonction, et ne peuvent donc plus annoncer trois montants différents.
 */
function parametresLivraison(
  n: NumeroPourMail,
  creditFondatriceEuros?: number | null,
): { LIVRAISON: string; LIVRAISON_OFFERTE: string; TOTAL: string; PAYS_A_CHOISIR: string } {
  /* ⚠️ LE PORT N'EST PAS TOUJOURS CONNU, ET LE MAIL DOIT LE DIRE (11/09/2026).
     Un dossier sans pays (ouvert avant l'écran 4) part vers une page où le
     client choisira sa destination : le mail ne peut annoncer ni port ni
     total, mais il ne doit pas se taire non plus — sans un mot, « 37 € »
     serait lu comme le prix final, et Stripe en demanderait davantage.
     `PAYS_A_CHOISIR` est le drapeau du template, TOUJOURS envoyé, vide quand
     il n'a rien à dire (même discipline que LIVRAISON_OFFERTE : le
     `{% if %}` de Brevo traite la chaîne vide comme faux). */
  const paysAChoisir = !n.pays_livraison;
  const prix = centimesDuDossier(n);
  const quantite = quantiteDuDossier(n.quantite);
  /* Le port BRUT (zone ou devis), rejoué par la MÊME règle que le bon de
     commande et le checkout (16/09) : en zone A/B il est connu même sans
     devis gelé, en zone C sans devis le mail se tait sur le total. */
  const portRegle =
    prix === null || !n.pays_livraison
      ? null
      : portClient({
          pays: n.pays_livraison,
          totalProduitCentimes: prix * quantite,
          devisTtcCentimes: typeof n.livraison_centimes === "number" ? n.livraison_centimes : null,
        });
  const port = portRegle && portRegle.source !== "inconnu" ? portRegle.brutCentimes : null;
  /* Le crédit est dû ⇒ le port est offert. La même condition que le checkout
     (`portOffert = credit.statut === "pret"`), parce que c'est la même
     personne au même moment : deux tests séparés finiraient par diverger. */
  const fondateur = typeof creditFondatriceEuros === "number" && creditFondatriceEuros > 0;

  const commande =
    prix === null || port === null
      ? null
      : totalCommande({
          prixCentimes: prix,
          quantite,
          livraisonCentimes: port,
          creditCentimes: (creditFondatriceEuros ?? 0) * 100,
          portOffert: fondateur,
        });
  /* Offerte pour le fondateur OU par le seuil : le template dit « Livraison
     offerte » dans les deux cas, ce qui est exactement ce que le client paie. */
  const offert = commande ? commande.livraisonOfferte : fondateur;

  return {
    /* Vides quand le port n'est pas connu : le template bascule alors sur sa
       branche « chiffrée selon votre pays » plutôt que d'écrire une phrase
       trouée là où les montants devraient être. */
    LIVRAISON: commande === null ? "" : eurosDeCentimesTexte(commande.livraison),
    LIVRAISON_OFFERTE: offert ? "oui" : "",
    TOTAL: commande === null ? "" : eurosDeCentimesTexte(commande.total),
    PAYS_A_CHOISIR: paysAChoisir ? "oui" : "",
  };
}

export function parametresPour(
  codeDemande: CodeMail,
  n: NumeroPourMail,
  /**
   * Ce que la base seule ne dit pas, parce que ça ne vit pas sur `numeros` :
   * le crédit fondatrice, qui est dans `waitlist` (T-021), et les jalons de
   * rétention, qui sont dans `evenements` et `photos` (T-076). Optionnel, et
   * la fonction reste PURE — c'est l'appelant qui va lire, pas elle.
   */
  contexte?: { creditFondatriceEuros?: number | null; jalons?: Jalons },
): Record<string, unknown> {
  /* Même règle que `manquePour` : une relance manuelle sert les paramètres
     du gabarit qu'elle emprunte, sans quoi le template recevrait des trous. */
  const code = modeleDe(codeDemande);
  const r = n as Partial<NumeroPourReleve>;
  const communs = {
    PRENOM: n.prenom ?? "",
    TITRE: titrePourMail(n.titre),
    LIEN: `${SITE_URL}/numero/${n.token}`,
  };

  /* M0 ne dit AUCUN chiffre : il part quand nb_photos vaut zéro par
     construction, et « vos 0 photos » n'est pas une phrase. Les trois
     communs suffisent, et le template n'attend rien d'autre. */
  if (code === "M0") return communs;

  if (code === "M1" || code === "M2" || code === "M2b" || code === "M9") {
    const avecPhotos = { ...communs, NB_PHOTOS: n.nb_photos ?? 0 };
    /* M9 (T2-3) : MOT est le mot facultatif de l'atelier, saisi sur l'action
       « Demander plus de photos » et passé en `extra` à l'envoi immédiat.
       Vide par défaut : le template le rend conditionnellement, et la liste
       vérifiée par verif-mails-brevo reste complète. Si l'envoi immédiat
       échoue et que la relève rattrape, le mot est perdu (il ne vit pas en
       base) — accepté, il reste lisible dans le journal de la transition. */
    return code === "M9" ? { ...avecPhotos, MOT: "" } : avecPhotos;
  }

  /* ── M10, le préavis de fermeture (T-076) ────────────────────────────
     Ni pagination ni prix : rien n'a été composé, rien n'est à vendre. Deux
     paramètres à lui :

     DATE_CLOTURE — la date RÉELLE de fermeture, calculée par la même
     fonction que le script d'anonymisation (retention.ts). Même règle que
     le DATE_LIMITE de M5 : une échéance annoncée qui ne serait pas celle
     appliquée serait pire que pas d'échéance du tout.

     PHOTOS_DEPOSEES — une CHAÎNE, vide quand il n'y en a aucune, et c'est
     délibéré : le `{% if params.X %}` des templates Brevo traite la chaîne
     vide comme faux, et zéro comme VRAI. Passer le nombre ferait apparaître
     « vos 0 photos seront effacées » sur tous les dossiers vides. Le cas
     utile est celui du dépôt resté en plan (M2b) : quarante photos sont
     bien chez nous, et ce mail est le dernier avertissement avant qu'elles
     ne partent. Il doit le dire. */
  if (code === "M10") {
    const cloture = dateDeCloture(r as NumeroPourRetention, contexte?.jalons);
    /* T-076, 01/09 : la population B. Une couverture composée, jamais
       achetée. Ce mail est son dernier rappel, et donc la dernière chance de
       vente du dossier : il rappelle la pagination et le prix, exactement
       comme M3b, plutôt que de parler d'un dépôt qu'elle a pourtant terminé.
       Le drapeau est une CHAÎNE vide/non vide, comme PHOTOS_DEPOSEES. */
    const couverturePrete = r.etat === "apercu_pret" && Boolean(n.nb_pages && n.palier);
    return {
      ...communs,
      DATE_CLOTURE: cloture ? formaterJour(cloture) : "",
      PHOTOS_DEPOSEES: (n.nb_photos ?? 0) > 0 ? String(n.nb_photos) : "",
      COUVERTURE_PRETE: couverturePrete ? "oui" : "",
      NB_PAGES: n.nb_pages ?? 0,
      PRIX: eurosDuDossier(n) ?? "",
      /* M10 porte le MÊME argumentaire que M3b quand la couverture est prête :
         il doit donc dire le même total, port compris. Vides quand il n'y a
         rien à vendre (dépôt abandonné) : le template les ignore. */
      ...parametresLivraison(n, contexte?.creditFondatriceEuros),
    };
  }

  /* Tout ce qui suit affiche la pagination et le prix. Le montant vient de la
     grille SERVEUR, jamais du navigateur (invariant nº2) — c'est exactement
     celui que la page d'état 2 a annoncé. */
  /* Le prix GELÉ du dossier, jamais la grille du jour : celui qu'a annoncé la
     page d'état 2, celui que Stripe débitera. Une grille qui bouge ne doit pas
     réécrire le montant d'un mail déjà promis. */
  const achat = { NB_PAGES: n.nb_pages ?? 0, PRIX: eurosDuDossier(n) ?? "" };

  /* ── T-021 : les deux mails qui portent le LIEN DE PAIEMENT ──────────
     M3 (« votre couverture est prête ») et M3b (sa relance) sont les seuls
     mails envoyés AVANT le paiement. Une fondatrice qui les reçoit doit lire
     que ses 30 € sont déjà déduits — sinon elle voit 37 € annoncés, clique,
     et découvre 7 € chez Stripe. Une bonne surprise reste une surprise, et
     une surprise sur un prix fait douter.

     ⚠️ Le paramètre est TOUJOURS présent sur ces deux codes, vide quand il
     n'y a rien à dire : le `{% if params.CREDIT_FONDATRICE %}` du template
     traite la chaîne vide comme faux, le bloc disparaît, et la liste
     vérifiée par verif-mails-brevo reste stable d'un dossier à l'autre. */
  if (code === "M3" || code === "M3b") {
    return {
      ...communs,
      ...achat,
      CREDIT_FONDATRICE: parametreCredit(contexte?.creditFondatriceEuros),
      /* Le port et le total, depuis le lot 6 (10/09/2026). Le pied de M3 disait
         « tout compris, impression et livraison incluses » : c'était vrai la
         veille, c'est faux depuis que le port se facture à part. Un mail qui
         annonce un total faux, c'est un abandon de panier à l'arrivée chez
         Stripe. */
      ...parametresLivraison(n, contexte?.creditFondatriceEuros),
    };
  }

  if (code === "M5") {
    /* La date que M5 annonce EST celle que la relève appliquera : les deux
       lisent `etat_maj_le` et la même constante. Une date de courtoisie qui
       ne correspondrait pas à la bascule réelle serait pire que pas de date. */
    return {
      ...communs,
      ...achat,
      DATE_LIMITE: r.etat_maj_le
        ? formaterJour(ajouterJours(r.etat_maj_le, JOURS_AVANT_AUTO_VALIDATION))
        : "",
    };
  }

  if (code === "M7") {
    return {
      ...communs,
      ...achat,
      TRANSPORTEUR: r.transporteur ?? "",
      SUIVI: r.tracking_url ?? "",
      /* Certains transporteurs n'ont pas d'adresse de suivi constructible
         (suivi.ts rend url: null) : sans CODE_SUIVI, l'encart de M7
         disparaissait ENTIÈREMENT et la cliente n'avait rien à suivre.
         Le template affiche le lien si SUIVI existe, sinon le numéro en
         texte copiable. */
      CODE_SUIVI: r.tracking_code ?? "",
    };
  }

  if (code === "M7b") {
    /* Ni pagination ni prix : le magazine est payé et entre ses mains, ce
       mail OFFRE, il ne vend rien. Les trois communs suffisent.

       ⚠️ Le bouton envoie sur LIEN (la page du numéro), PAS sur le fichier.
       Pointer le PDF directement téléchargeait bien, mais laissait la
       cliente sur un ONGLET BLANC : une réponse en pièce jointe ne rend
       aucune page. Constaté en production le 03/09. La page porte le même
       bouton, le poids du fichier, et le reste de son numéro. */
    return communs;
  }

  return { ...communs, ...achat };
}

/**
 * T-007 — la trace du saut « sans template », UNE fois par dossier+code.
 *
 * Un `BREVO_TEMPLATE_<CODE>_ID` absent fait sauter le mail SANS poser le
 * verrou : la relève suivante ressaute, indéfiniment, et seul
 * /admin/atelier/sante le montrait. C'est ce qui est arrivé à M0 jusqu'au
 * 28/08 — la variable manquait en production, personne ne le savait.
 *
 * Le silence est le vrai défaut, pas le mail manquant : on journalise donc
 * dans `evenements`, mais UNE seule fois par dossier+code — le même principe
 * que le verrou de `mails_envoyes`, sauf qu'ici la table n'a pas de contrainte
 * unique : le dédoublonnage est une lecture préalable. Une course entre deux
 * relèves peut écrire deux lignes, jamais une par jour.
 *
 * Best-effort strict : si la lecture échoue, on n'écrit PAS (écrire sans
 * savoir, c'est spammer le journal à chaque relève) — le console.error de
 * l'appelant reste, lui, à chaque passage.
 */
async function signalerSansTemplate(
  supabase: SupabaseClient,
  code: CodeMail,
  numeroId: string
): Promise<void> {
  const { data: deja, error } = await supabase
    .from("evenements")
    .select("id")
    .eq("numero_id", numeroId)
    .eq("type", "mail_sans_template")
    .contains("payload", { code })
    .limit(1);

  if (error) {
    console.error("[atelier/mails] lecture mail_sans_template échouée", error.code);
    return;
  }
  if (deja?.length) return;

  await logEvenement(supabase, numeroId, "mail_sans_template", {
    code,
    variable: `BREVO_TEMPLATE_${code.toUpperCase()}_ID`,
  });
}

/**
 * Envoie un mail de l'atelier, une fois et une seule.
 *
 * Ne throw jamais — même contrat que sendBrevoEmail et logEvenement : aucun
 * mail ne doit pouvoir faire échouer un dépôt, un paiement ou une relève.
 */
export async function envoyerMailAtelier(
  supabase: SupabaseClient,
  code: CodeMail,
  numero: NumeroPourMail,
  /** Paramètres de template en PLUS de `parametresPour` (T2-3 : le MOT de
      M9). Fusionnés par-dessus — un extra peut préciser, jamais retirer. */
  extra?: Record<string, unknown>,
  /** T-076 — les dates de rétention hors `numeros`. Utile au seul M10 ; les
      autres codes les ignorent, et les appelants qui n'envoient jamais M10
      (le webhook Stripe, le dépôt) n'ont rien à charger. */
  jalons?: Jalons,
  /** T-116 — `differeMs` : le mail est PROGRAMMÉ chez Brevo pour dans autant
      de millisecondes au lieu de partir tout de suite. Réservé à M0 pour
      l'instant ; tout code l'accepte, le verrou et le journal suivent. */
  /** T-134 — `varianteCorrigee` : M5 part dans sa version « corrections
      faites ». Le CODE ne change pas, seul le gabarit change. */
  options?: { differeMs?: number; varianteCorrigee?: boolean },
): Promise<Resultat> {
  try {
    const manque = manquePour(code, numero);
    if (manque.length) {
      console.error(`[atelier/mails] ${code} non envoyé — il manque ${manque.join(", ")}`);
      return { statut: "incomplet", manque };
    }

    const template = templatePour(code, options?.varianteCorrigee);
    if (!template) {
      /* Pas de verrou posé : le jour où la variable arrive, le mail partira.
         C'est ce qui permet de câbler un mail avant que son template existe.
         ⚠️ La variable est en MAJUSCULES (M2b → BREVO_TEMPLATE_M2B_ID) : le
         message doit nommer celle qui manque vraiment, pas une approximation. */
      console.error(`[atelier/mails] ${code} sauté — BREVO_TEMPLATE_${code.toUpperCase()}_ID absent`);
      /* T-007 — le saut reste non bloquant, mais il laisse une trace dans le
         dossier (une fois, pas à chaque relève). */
      await signalerSansTemplate(supabase, code, numero.id);
      return { statut: "sans_template" };
    }

    /* ── le verrou ─────────────────────────────────────────────────────
       Posé AVANT l'envoi. Le doublon (23505) est le cas NORMAL d'une
       relève qui repasse sur un dossier déjà traité : ce n'est pas une
       erreur, on ne la journalise pas. */
    const { error: verrouErr } = await supabase
      .from("mails_envoyes")
      .insert({ numero_id: numero.id, code, template_id: template });

    if (verrouErr) {
      if (verrouErr.code === "23505") return { statut: "deja_envoye" };
      console.error(`[atelier/mails] ${code} verrou impossible`, verrouErr.code, verrouErr.message);
      return { statut: "echec" };
    }

    /* T-021 — le crédit fondatrice, LU seulement (aucun objet créé chez
       Stripe : un envoi de mail n'écrit jamais chez un tiers). Ne concerne
       que M3 et M3b ; ailleurs, aucune requête n'est faite. Un échec de
       lecture rend null et le mail part sans la phrase — jamais l'inverse. */
    /* M10 rejoint M3 et M3b depuis le lot 6 (10/09) : quand il rappelle une
       couverture prête, il annonce un TOTAL, et le total d'un fondateur n'est
       pas celui des autres (crédit déduit, port offert). Le mail dirait
       sinon 48,06 € à quelqu'un qui paiera 7 €. Toujours en LECTURE SEULE :
       aucun coupon n'est frappé chez Stripe par un envoi de mail. */
    /* `modeleDe` : une relance manuelle sur l'aperçu (RA*) rejoue M3b, elle
       doit donc porter le crédit fondateur comme lui. */
    const modele = modeleDe(code);
    const creditFondatriceEuros =
      modele === "M3" || modele === "M3b" || modele === "M10"
        ? await creditDuPourMail(supabase, {
            id: numero.id,
            prenom: numero.prenom,
            email: numero.email,
            /* `CHAMPS_MAIL` ne rapporte pas `email_canonical` : le module
               canonicalise `email` lui-même, avec la MÊME fonction que celle
               qui a rempli la colonne côté prévente. */
            email_canonical: null,
          })
        : null;

    const differeMs = options?.differeMs ?? 0;
    const pour = differeMs > 0 ? dateProgrammee(new Date(), differeMs) : null;

    const envoi = await sendBrevoEmailDetail({
      label: code,
      templateId: template,
      email: numero.email ?? "",
      name: numero.prenom ?? undefined,
      apiKey: process.env.BREVO_API_KEY,
      params: { ...parametresPour(code, numero, { creditFondatriceEuros, jalons }), ...extra },
      ...(pour ? { scheduledAt: pour } : {}),
    });

    if (!envoi.ok) {
      /* Brevo a refusé. On rend le verrou pour que la relève suivante
         réessaie, et on laisse une trace dans le dossier : un mail qui n'est
         jamais parti doit se voir, sinon on cherche pendant des jours
         pourquoi une cliente ne répond pas. */
      await supabase
        .from("mails_envoyes")
        .delete()
        .eq("numero_id", numero.id)
        .eq("code", code);
      /* 02/12 — envoi COUPÉ par ATELIER_MAILS_COUPES (une machine locale) :
         ce n'est pas un échec à réessayer. Noté `mail_echec`, la relève de
         PRODUCTION (base commune) le renvoyait pour de vrai. On marque le
         dossier comme essai : plus aucun envoi automatique (essai.ts). */
      if (envoi.coupe) {
        await logEvenement(supabase, numero.id, EVT_DOSSIER_ESSAI, { code, raison: "envoi coupé (ATELIER_MAILS_COUPES)" });
        return { statut: "echec" };
      }
      await logEvenement(supabase, numero.id, "mail_echec", { code, template_id: template });
      return { statut: "echec" };
    }

    if (pour) {
      /* T-116 — programmé, pas parti. La ligne porte l'identifiant Brevo :
         c'est lui qu'`annulerMailProgramme` retrouvera si une photo arrive
         avant l'heure. Sans identifiant (réponse illisible), le mail partira
         quoi qu'il arrive : on le dit dans la ligne plutôt que de le taire. */
      await logEvenement(supabase, numero.id, "mail_programme", {
        code,
        template_id: template,
        message_id: envoi.messageId,
        pour,
      });
      return { statut: "programme", template, pour };
    }

    await logEvenement(supabase, numero.id, "mail_envoye", { code, template_id: template });
    return { statut: "envoye", template };
  } catch (err) {
    console.error(`[atelier/mails] ${code} exception`, (err as Error)?.message);
    return { statut: "echec" };
  }
}

/* ═════════════════════════════════════════════════════════════════════════
 * T-116 — ANNULER UN MAIL PROGRAMMÉ
 *
 * Appelé quand la raison du mail disparaît avant son heure : une photo
 * confirmée (photos/complete) ou le clic « Envoyer à l'atelier » (PATCH
 * numero) pour M0. Idempotent : sans programmation en attente dans le
 * journal, il ne fait rien et ne dit rien. Le verrou `mails_envoyes` reste
 * posé (voir `programme.ts`) : un M0 annulé ne repart jamais.
 *
 * Ne throw jamais. Rend ce qui s'est passé pour la ligne de journal :
 *   rien        — aucune programmation à annuler
 *   annule      — Brevo a retiré le message (204)
 *   trop_tard   — Brevo ne le connaît plus : il est déjà parti
 *   echec       — autre réponse, ou pas de réseau ; la ligne garde le code
 * ═════════════════════════════════════════════════════════════════════════ */
export async function annulerMailProgramme(
  supabase: SupabaseClient,
  numeroId: string,
  code: CodeMail,
  motif: "photo_arrivee" | "depot_termine",
): Promise<"rien" | VerdictAnnulation> {
  try {
    const { data, error } = await supabase
      .from("evenements")
      .select("type, payload, created_at")
      .eq("numero_id", numeroId)
      .in("type", ["mail_programme", "mail_annule"])
      .order("created_at", { ascending: true });
    if (error) {
      console.error(`[atelier/mails] ${code} annulation : journal illisible`, error.code, error.message);
      return "echec";
    }
    const cible = messageAAnnuler((data ?? []) as EvenementProgramme[], code);
    if (!cible) return "rien";

    const status = await deleteBrevoScheduledEmail({
      identifiant: identifiantBrevoPourUrl(cible.messageId),
      apiKey: process.env.BREVO_API_KEY,
      label: code,
    });
    const verdict = verdictAnnulation(status);
    await logEvenement(supabase, numeroId, "mail_annule", {
      code,
      message_id: cible.messageId,
      pour: cible.pour,
      motif,
      resultat: verdict,
      http: status,
    });
    return verdict;
  } catch (err) {
    console.error(`[atelier/mails] ${code} annulation exception`, (err as Error)?.message);
    return "echec";
  }
}

/* ───────────────────────── la relève d'UN dossier ─────────────────────────
 *
 * Ce que /admin appelle en fin de transition (lot 7).
 *
 * Il n'y a PAS de logique d'envoi ici : tout passe par `envoyerMailAtelier`,
 * donc par le même verrou et les mêmes garanties que le balayage de
 * /api/atelier/mails/relever. Deux appelants, un seul chemin. /admin ne
 * réécrit rien, il déclenche.
 *
 * Le balayage garde sa boucle propre parce qu'il traite 200 dossiers d'un
 * coup et pré-charge les verrous en une requête : sur UN dossier, cette
 * optimisation n'a pas de sens, et la partager coûterait plus de complexité
 * qu'elle n'en épargne.
 */

/* ═════════════════════════════════════════════════════════════════════════
 * QUELS MAILS SONT DUS — LA RÈGLE, ÉCRITE UNE FOIS
 *
 * Utilisée par les DEUX appelants : /admin après une transition (le mail part
 * dans la seconde) et le balayage (le filet, plus les mails à retardement que
 * personne ne peut déclencher — M2, M3b, M8). Une seule table de règles, donc
 * aucun risque que le bouton et le balayage ne soient pas d'accord.
 *
 * ── LE GARDE-FOU DE CHAÎNE ───────────────────────────────────────────────
 * Un mail ne part QUE si son prédécesseur est parti.
 *
 * Ce n'est pas de la prudence abstraite : au moment de brancher M5→M9, la
 * base contenait un dossier en état « validée » qui n'avait JAMAIS reçu le
 * moindre mail (état forcé à la main pendant les tests, jamais payé). Sans
 * cette règle, le premier balayage lui envoyait « votre numéro part à
 * l'impression » — à une vraie adresse, pour un album qui n'existe pas.
 *
 * La règle est aussi juste sur le fond : on n'annonce pas « votre maquette
 * est prête » à quelqu'un à qui on n'a jamais dit « paiement reçu ». Elle
 * remplace avantageusement une date de mise en service en dur, qui serait
 * devenue un mystère dans six mois.
 *
 * Seul M2 n'a pas de prédécesseur (il part AVANT tout autre mail). Il porte
 * donc la seule borne de date du fichier, et elle est nommée.
 * ═════════════════════════════════════════════════════════════════════════ */

/**
 * Date de mise en service des mails à retardement.
 *
 * Uniquement pour M2 : « J+1 sans photo déposée » n'a aucun mail antérieur
 * sur lequel s'appuyer, et la base contenait des questionnaires abandonnés
 * vieux de plusieurs jours au moment du branchement. Les relancer aurait été
 * absurde — et pour certains, gênant.
 *
 * ⚠️ RÉGLABLE PAR ENVIRONNEMENT (`ATELIER_M2_DEPUIS`), et ce n'est pas une
 * commodité de test : une date de mise en service EST un réglage. Écrite en
 * dur, elle rendait M2 impossible à éprouver — pour qu'un dossier soit à la
 * fois postérieur à la borne et vieux de plus de 24 h, il fallait attendre le
 * lendemain de la borne. Sur la preview, on recule la borne et M2 se teste en
 * deux minutes ; la production garde la sienne.
 *
 * Valeur illisible ou absente : on retombe sur la date réelle de mise en
 * service. Jamais d'ouverture par défaut sur un mail de relance.
 */
const MISE_EN_SERVICE_PAR_DEFAUT = "2026-08-25T00:00:00Z";

function miseEnServiceM2(): number {
  const brut = process.env.ATELIER_M2_DEPUIS;
  const pose = brut ? Date.parse(brut) : NaN;
  return Number.isNaN(pose) ? Date.parse(MISE_EN_SERVICE_PAR_DEFAUT) : pose;
}

const HEURE = 3_600_000;
const JOUR = 24 * HEURE;

/**
 * L'âge à partir duquel un dépôt inachevé mérite une relance.
 *
 * ⚠️ CE N'EST PAS LE DÉLAI RÉEL DE LA RELANCE. Le mail part au premier
 * balayage POSTÉRIEUR à ce seuil, pas à l'heure pile — et la cadence du
 * balayage n'est pas dans ce fichier. Deux régimes :
 *   — cron Vercel seul (vercel.json, 7 h UTC, déclenché dans l'heure qui
 *     suit sur le plan Hobby) : une fois par jour, donc jusqu'à 24 h de plus ;
 *   — plus le workflow horaire `.github/workflows/releve-mails.yml`, une fois
 *     son secret posé : moins d'une heure de plus.
 *
 * À 24 h, le « J+1 » annoncé valait en réalité entre 24 h et 46 h selon
 * l'heure d'inscription. Cas mesuré — un dossier ouvert le 27/08 à 10 h 24
 * UTC : au balayage du 28/08 à 7 h, 20,6 h s'étaient écoulées, donc rien ; sa
 * relance n'est partie que le 29/08 à 7 h 20, quarante-cinq heures plus tard.
 * Deux jours de silence pour quelqu'un qui venait de laisser son adresse.
 *
 * À 12 h, toute inscription d'avant ~19 h est relancée le lendemain matin, et
 * le pire cas retombe à ~31 h. Descendre plus bas ne gagnerait rien : ce n'est
 * plus le seuil qui borne, c'est le passage quotidien de la relève.
 *
 * Le plancher, lui, est humain : quelqu'un qui commence son dépôt le soir doit
 * pouvoir le finir le lendemain sans avoir été relancé entre-temps.
 */
const DELAI_RELANCE_DEPOT = 12 * HEURE;

/** Ce que le balayage sait des mails déjà partis pour un dossier. */
export type Envoyes = Map<string, string>; /* code -> envoye_le (ISO) */

function partiDepuis(envoyes: Envoyes, code: CodeMail, maintenant: Date): number | null {
  const quand = envoyes.get(code);
  if (!quand) return null;
  const t = Date.parse(quand);
  return Number.isNaN(t) ? null : maintenant.getTime() - t;
}

/**
 * Les codes dus pour ce dossier, maintenant. Fonction PURE.
 *
 * Peut en rendre DEUX (un aperçu publié il y a quatre jours doit M3 — s'il
 * avait échoué — et M3b). L'ordre est celui de l'envoi.
 */
export function codesPour(
  n: NumeroPourReleve,
  envoyes: Envoyes,
  maintenant: Date,
  /**
   * T-076 — les dates qui ne sont pas sur `numeros` (le clic « Envoyer à
   * l'atelier » dans `evenements`, la dernière photo dans `photos`). Chargées
   * par l'appelant, et SEULEMENT pour les dossiers que
   * `meriteUnRegardDeRetention` a retenus : deux requêtes pour trois dossiers,
   * pas pour deux cents. Absentes, M10 ne part pas pour un dépôt terminé —
   * jamais d'échéance annoncée qu'on ne saurait pas calculer.
   */
  jalons?: Jalons,
): CodeMail[] {
  const dus: CodeMail[] = [];
  const deja = (code: CodeMail) => envoyes.has(code);
  const ageEtat = n.etat_maj_le ? maintenant.getTime() - Date.parse(n.etat_maj_le) : 0;

  switch (n.etat) {
    case "photos_recues": {
      /* Le dépôt est terminé : `consent_photos` est le SEUL signal serveur
         qui le dit (posé par depot/moteur.ts au clic « Envoyer à l'atelier »). */
      const depot = etapeDepot(n.consent_photos, n.nb_photos ?? 0);

      if (depot === "termine") {
        if ((n.nb_photos ?? 0) > 0) dus.push("M1");
        /* Dépôt terminé : plus AUCUNE relance, même si le compteur est à zéro.
           Elle a fait ce qu'on lui demandait ; le trou est de notre côté. */
        break;
      }

      /* ── M0, LE FILET DE L'ACCUSÉ ───────────────────────────────────
         M0 part normalement dans la seconde, depuis POST /api/atelier/numero.
         Ici, on ne rattrape QUE le cas où cet envoi a échoué — et seulement
         tant que M2 n'est pas dû. Au-delà, M2 dit la même chose en mieux :
         faire arriver « votre numéro est ouvert » juste avant « il manque vos
         photos » ne servirait qu'à écrire deux fois.
         ⚠️ Cette borne exclut d'office tous les dossiers ANTÉRIEURS au
         branchement de M0 : aucun accusé rétroactif à quelqu'un qui attend
         depuis une semaine.
         ⚠️ LA BORNE EST LA MÊME QUE CELLE DE LA RELANCE, et ce n'est pas une
         coquetterie : ce bloc se termine par un `break`. Si le filet allait
         plus loin que le seuil de M2, un dossier situé entre les deux
         partirait avec M0 et la relance ne serait JAMAIS atteinte. Les deux
         bornes ne peuvent que bouger ensemble. */
      const ageDossier = n.created_at
        ? maintenant.getTime() - Date.parse(n.created_at)
        : 0;
      if (!deja("M0") && ageDossier < DELAI_RELANCE_DEPOT) {
        dus.push("M0");
        break;
      }

      /* ── la relance, passé DELAI_RELANCE_DEPOT ──────────────────────
         Deux situations, deux mails, et surtout PAS le même texte.

         Avant le 25/08, la relance exigeait `nb_photos === 0`. Une cliente
         qui avait monté 55 photos sans cliquer « Envoyer » ne recevait donc
         rien : ni M1 (pas de consentement), ni M2 (elle a des photos). Le
         silence complet, pour la prospect la plus engagée qui soit.

         Et lui envoyer M2 tel quel aurait été pire que le silence : « il
         manque vos photos, son dossier est encore vide » à quelqu'un qui
         vient d'en monter cinquante-cinq, c'est lui dire qu'on les a
         perdues. D'où M2b, qui dit l'inverse : elles sont là. */
      if (
        n.created_at &&
        Date.parse(n.created_at) >= miseEnServiceM2() &&
        maintenant.getTime() - Date.parse(n.created_at) >= DELAI_RELANCE_DEPOT
      ) {
        dus.push(depot === "abandonne" ? "M2b" : "M2");
      }

      break;
    }

    case "photos_insuffisantes":
      if (deja("M1")) dus.push("M9");
      break;

    case "apercu_pret": {
      dus.push("M3");
      /* M3b — « le mail qui rapporte le plus de tout le système » (PRD §10).
         Trois jours après M3, si elle n'a toujours pas payé. */
      const ageM3 = partiDepuis(envoyes, "M3", maintenant);
      if (ageM3 !== null && ageM3 >= 3 * JOUR && !n.stripe_payment_intent) dus.push("M3b");
      break;
    }

    /* État 3 : M4 part au webhook Stripe, à la seconde du paiement. Le
       balayage ne le rattrape volontairement PAS — il enverrait « paiement
       reçu » avec des jours de retard aux dossiers passés en payée à la main
       pendant les tests. */
    case "payee":
      break;

    case "maquette_prete":
      if (deja("M4")) dus.push("M5");
      break;

    /* État 5 : le client a validé, RIEN ne part. Jusqu'au 18/09/2026, M6
       « part à l'impression » partait ici, au clic « imprimez » : un vrai
       client (Merisa, 17/09) a lu « votre numéro a quitté l'atelier pour
       l'imprimeur » alors qu'aucune commande n'existait, ni PDF, ni
       référence Cloudprinter. Décision de Mathias (T-120) : le mail part
       quand le numéro part VRAIMENT, c'est-à-dire à `envoyer_impression`.
       Sa page dit « validé », et c'est tout ce qui est vrai à cet instant. */
    case "validee":
      break;

    /* État 6 : la commande d'impression existe (ou le mode manuel l'a
       remplacée). M6 dit maintenant la vérité. Chaîné sur M5 : un dossier
       validé à qui la maquette n'a jamais été annoncée ne reçoit pas « il
       part à l'impression » en premier mail. */
    case "en_production":
      if (deja("M5")) dus.push("M6");
      break;

    case "expediee":
      if (deja("M6")) dus.push("M7");
      break;

    case "livree":
      /* M7b — « votre magazine est arrivé », le jour même, avec le PDF
         souvenir (03/09). Chaîné sur M7, comme la livraison suit
         l'expédition. */
      if (deja("M7")) dus.push("M7b");
      /* J+3 après livraison, pas le jour même : « le prochain moment ? » le
         jour où le colis arrive, c'est vendre avant d'avoir laissé ouvrir.
         ⚠️ M8 reste chaîné sur M7, PAS sur M7b, et c'est délibéré : un PDF
         souvenir jamais généré retiendrait M7b (manquePour), et rechaîner
         M8 dessus le bloquerait pour toujours. Les deux mails sont
         indépendants — l'un offre le numérique, l'autre relance. */
      if (deja("M7") && ageEtat >= 3 * JOUR) dus.push("M8");
      break;
  }

  /* ══ M10, LE PRÉAVIS DE FERMETURE — T-076 ═══════════════════════════════
     HORS DU SWITCH, et c'est la décision du 01/09 qui l'y a sorti. Il visait
     d'abord le seul questionnaire abandonné (`photos_recues`) ; depuis que le
     dépôt terminé se referme aussi, il doit atteindre `photos_recues`,
     `photos_insuffisantes` ET `apercu_pret` — trois branches du switch qui
     n'ont rien d'autre en commun. Le poser ici plutôt que de le recopier
     trois fois évite qu'une branche l'oublie le jour où on en ajoute une.

     C'est SANS RISQUE pour les états engagés : `doitPrevenirCloture` refuse
     tout ce qui est payé ou en fabrication, avec exactement les mêmes gardes
     que l'effacement. La règle vit entièrement dans `retention.ts` — deux
     copies auraient fini par annoncer une fermeture qui n'arrive pas, ou
     pire, par effacer sans avoir prévenu.

     ⚠️ M10 EST LE SECOND MAIL SANS PRÉDÉCESSEUR, après M2, et c'est assumé.
     Le garde-fou de chaîne existe pour ne pas dire « votre numéro part à
     l'impression » à quelqu'un qui n'a jamais rien reçu ; ici c'est
     l'inverse. Un dossier de trois mois à qui aucun mail n'est jamais parti
     (template absent, Brevo en panne, dossier antérieur au branchement) est
     précisément celui qu'il ne faut PAS refermer en silence : M10 est alors
     le seul avertissement qu'elle aura, et il porte son lien de reprise. Pas
     de borne de mise en service non plus, pour la même raison : le jour où ce
     mail s'active, tous les vieux dossiers doivent le recevoir, sinon plus
     rien ne s'anonymise jamais.

     ⚠️ La condition sur l'adresse n'est pas un doublon de `manquePour`. Elle
     évite qu'un dossier DÉJÀ anonymisé (email vidé, état inchangé) ressorte
     « incomplet » à chaque relève, tous les jours, pour un mail qu'on ne veut
     plus envoyer. */
  if (n.email && doitPrevenirCloture(n, maintenant, jalons)) dus.push("M10");

  return dus.filter((c) => !deja(c));
}

/**
 * Le dossier doit-il basculer en validation automatique ? (PRD §11)
 *
 * « L'auto-validation à J+7 est indispensable : sans elle, une part des
 * dossiers payés dort indéfiniment et la production ne se ferme jamais. »
 *
 * ⚠️ Conditionnée à l'envoi RÉEL de M5. Valider automatiquement un dossier à
 * qui l'on n'a jamais annoncé la maquette, c'est imprimer sans que personne
 * ait rien vu — et l'échéance annoncée dans M5 est justement celle-ci.
 */
export function doitAutoValider(n: NumeroPourReleve, envoyes: Envoyes, maintenant: Date): boolean {
  /* T2-13 : elle a dit « j'ai noté des retouches dans le Canva ». Imprimer
     d'office par-dessus des demandes de correction serait exactement le
     silence qui coûte : l'échéance est SUSPENDUE tant que l'atelier n'a pas
     republié la maquette (la republication remet ce champ à null et fait
     repartir etat_maj_le, donc les 7 jours). */
  if (n.retouches_demandees_le) return false;
  if (n.etat !== "maquette_prete" || !envoyes.has("M5") || !n.etat_maj_le) return false;
  return maintenant.getTime() - Date.parse(n.etat_maj_le) >= JOURS_AVANT_AUTO_VALIDATION * JOUR;
}

/**
 * M4 doit-il être RÉPARÉ ? (05/09/2026)
 *
 * ══════════════════════════════════════════════════════════════════════════
 * LE SEUL MAIL QUI POUVAIT DISPARAÎTRE POUR TOUJOURS
 *
 * M4 part au webhook Stripe, à la seconde du paiement, et `codesPour` ne le
 * rattrape volontairement PAS : l'état `payee` n'était même pas balayé, pour
 * ne pas envoyer « paiement reçu » avec des jours de retard aux dossiers
 * passés en payée à la main pendant les tests. La raison est bonne.
 *
 * Sa conséquence ne l'était pas. Si Brevo refuse M4, le verrou est retiré
 * (garantie nº3) et PERSONNE ne repasse : le balayage ne regardait pas
 * `payee`. Et comme M5 exige M4 (garde-fou de chaîne), la maquette publiée
 * ensuite n'annonce plus rien, l'auto-validation à J+7 refuse de jouer
 * (elle exige M5), et le dossier — PAYÉ — dort indéfiniment sans qu'aucun
 * écran ne le dise. La page santé promettait pourtant, texto, que « la
 * relève réessaiera seule ». C'était faux pour ce mail-là, et seulement
 * pour lui.
 *
 * La réparation est donc conditionnée à la PREUVE de l'échec : une ligne
 * `mail_echec` de code M4 dans le journal du dossier. Un dossier forcé en
 * `payee` à la main n'en a pas, donc il ne reçoit rien — l'intention
 * d'origine est intacte. C'est le lecteur du journal qui apporte
 * `m4EnEchec` ; cette fonction reste PURE.
 *
 * ⚠️ DEUX ÉTATS, ET PAS UN DE PLUS. `payee` parce que c'est là que le trou
 * s'ouvre, `maquette_prete` parce que l'atelier compose souvent dans la
 * journée, donc AVANT le passage suivant du balayage — sans ce second état,
 * la réparation raterait précisément les dossiers qui avancent vite. Au-delà
 * (validée, en production, expédiée, livrée), on ne répare plus : réveiller
 * la chaîne enverrait « paiement reçu », puis « votre maquette est prête »
 * à quelqu'un dont le magazine est déjà parti. Ces dossiers-là se traitent à
 * la main, et la page santé les montre.
 * ══════════════════════════════════════════════════════════════════════════
 */
export const ETATS_REPARABLES_M4 = ["payee", "maquette_prete"];

export function doitRattraperM4(
  n: { etat: string },
  envoyes: Envoyes,
  m4EnEchec: boolean,
): boolean {
  return ETATS_REPARABLES_M4.includes(n.etat) && !envoyes.has("M4") && m4EnEchec;
}

export type Releve =
  | { code: CodeMail; resultat: Resultat }
  | { code: null; resultat: null };

/** Ce qui est déjà parti pour un dossier, avec les dates (M3b en a besoin). */
export async function lireEnvoyes(
  supabase: SupabaseClient,
  numeroId: string
): Promise<Envoyes> {
  const { data } = await supabase
    .from("mails_envoyes")
    .select("code, envoye_le")
    .eq("numero_id", numeroId)
    .returns<Array<{ code: string; envoye_le: string }>>();
  return new Map((data ?? []).map((m) => [m.code, m.envoye_le]));
}

/**
 * T-076 — les jalons de rétention d'un lot de dossiers, en TROIS requêtes.
 *
 * Vit ici et non dans `retention.ts` parce que ce module-là est pur et le
 * reste : la règle ne lit pas la base, elle reçoit des dates.
 *
 * ⚠️ N'appeler QUE sur les dossiers retenus par `meriteUnRegardDeRetention`.
 * Le balayage voit jusqu'à 200 dossiers par matin, presque tous récents et
 * bavards en photos : charger leurs jalons à tous, ce serait des dizaines de
 * milliers de lignes pour une réponse qui est toujours « non ».
 *
 * ⚠️ `depotLe` prend le PLUS RÉCENT des `consentements`, là où `donnees.ts`
 * (T2-5) prend le premier. Les deux ont raison pour leur question : T2-5
 * cherche où finit le premier dépôt, la rétention cherche la dernière
 * activité. Un retour de 1b qui redépose est une activité.
 *
 * Best-effort : une lecture qui échoue rend une map vide, donc aucun préavis
 * pour les dépôts terminés et aucune fermeture. Jamais l'inverse.
 */
export async function lireJalons(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Map<string, Jalons>> {
  const par = new Map<string, Jalons>();
  if (!ids.length) return par;

  const poser = (id: string, patch: Jalons) =>
    par.set(id, { ...(par.get(id) ?? {}), ...patch });

  const { data: consentements, error: errC } = await supabase
    .from("evenements")
    .select("numero_id, payload, created_at")
    .eq("type", "consentements")
    .in("numero_id", ids)
    .order("created_at", { ascending: true })
    .returns<Array<{ numero_id: string; payload: Record<string, unknown>; created_at: string }>>();
  if (errC) console.error("[atelier/mails] jalons — consentements", errC.code, errC.message);

  /* Trié croissant, on écrase : le dernier vu est le plus récent. Et seuls
     ceux qui portent `consent_photos: true` comptent — la même ligne
     `consentements` sert aussi aux cases du paiement et à consent_communication. */
  for (const e of consentements ?? []) {
    if (e.payload?.consent_photos === true) poser(e.numero_id, { depotLe: e.created_at });
  }

  const { data: photos, error: errP } = await supabase
    .from("photos")
    .select("numero_id, created_at")
    .in("numero_id", ids)
    .order("created_at", { ascending: true })
    .returns<Array<{ numero_id: string; created_at: string }>>();
  if (errP) console.error("[atelier/mails] jalons — photos", errP.code, errP.message);

  for (const p of photos ?? []) poser(p.numero_id, { dernierePhotoLe: p.created_at });

  /* 01/01/2027 — retoucher le magazine repousse l'échéance. Si la lecture
     rate, on fait comme si la retouche datait de maintenant : pas de préavis
     ce matin, la relève suivante reprend. Annoncer à tort une fermeture à un
     client ne se rattrape pas ; un préavis d'un jour plus tard, si. */
  try {
    for (const [id, le] of await lireRetouchesMagazine(supabase, ids)) poser(id, { magazineRetoucheLe: le });
  } catch (err) {
    console.error("[atelier/mails] jalons — retouches", (err as Error)?.message);
    const maintenant = new Date().toISOString();
    for (const id of ids) poser(id, { magazineRetoucheLe: maintenant });
  }

  return par;
}

export async function releverDossier(
  supabase: SupabaseClient,
  numeroId: string,
  /** Passés à l'envoi du premier code dû (T2-3 : le MOT de M9, connu du seul
      appel immédiat de la transition — le balayage n'en a pas). */
  extra?: Record<string, unknown>,
  /** T-134 — relayé tel quel à `envoyerMailAtelier`. Sans ce relais, le
      drapeau n'atteindrait jamais le choix du gabarit : `extra` n'est
      fusionné que dans les PARAMÈTRES Brevo, bien après que le gabarit a
      été résolu. */
  options?: { varianteCorrigee?: boolean },
): Promise<Releve> {
  try {
    const { data } = await lireNumerosMail<NumeroPourReleve | null>((champs) =>
      supabase.from("numeros").select(champs).eq("id", numeroId).maybeSingle<NumeroPourReleve>(),
    );

    if (!data) return { code: null, resultat: null };

    /* T-076 — les deux requêtes de jalons ne partent que si ce dossier peut
       être concerné par la rétention. Après une transition ordinaire (une
       publication d'aperçu, une expédition), le pré-tri répond non et rien
       n'est lu : /admin ne paie pas pour une règle qui ne le regarde pas. */
    const maintenant = new Date();
    const jalons = meriteUnRegardDeRetention(data, maintenant)
      ? (await lireJalons(supabase, [numeroId])).get(numeroId)
      : undefined;

    const codes = codesPour(data, await lireEnvoyes(supabase, numeroId), maintenant, jalons);
    if (!codes.length) return { code: null, resultat: null };

    /* Après une transition, un seul mail est dû en pratique. S'il y en avait
       deux (cas d'un rattrapage), on envoie le premier ici et le balayage
       prendra le second : /admin n'a pas à devenir un moteur d'envoi. */
    const code = codes[0];
    return {
      code,
      resultat: await envoyerMailAtelier(supabase, code, data, extra, jalons, options),
    };
  } catch (err) {
    console.error("[atelier/mails] relève d'un dossier échouée", (err as Error)?.message);
    return { code: null, resultat: null };
  }
}
