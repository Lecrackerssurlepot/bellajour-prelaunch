import { origineDuSite } from "@/lib/site";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { makeSupabase } from "@/lib/supabase";
import { isValidNumeroToken } from "@/lib/atelier/token";
import { logEvenement } from "@/lib/atelier/evenements";
import { KIND_ATELIER } from "@/lib/atelier/paiement";
import {
  centimesDuDossier,
  decompteExemplaires,
  CODE_FISCAL_ALBUM,
  type PalierCle,
} from "@/lib/atelier/prix";
import { PAYS_LIBELLE, normaliserPays, type PaysLivraison } from "@/lib/atelier/pays";
import { reglementAvecCarte } from "@/lib/atelier/carteCommande";
import { META_CADEAU, META_CARTE } from "@/lib/atelier/carteServeur";
import { montantCadeau, prenomCadeau } from "@/lib/atelier/carteCadeau";
import { lireInterrupteur } from "@/lib/collectif/interrupteur";
import { CODE_FISCAL_LIVRAISON, portClient, totalCommande } from "@/lib/atelier/livraison";
import { libelleLigne, quantiteDuDossier } from "@/lib/atelier/exemplaires";
import { regleDuDossier } from "@/lib/atelier/noelExemplaire";
import { JOURS_LIVRAISON } from "@/lib/atelier/urgence";
import {
  assurerCreditFondatrice,
  CREDIT_FONDATRICE_CENTIMES,
  EVT_CREDIT_APPLIQUE,
  EVT_CREDIT_INDISPONIBLE,
  META_CREDIT,
  modeStripe,
} from "@/lib/atelier/fondatrice";

/**
 * LA PREUVE, À LA COMPILATION, QUE STRIPE CONNAÎT NOS TRENTE DESTINATIONS.
 *
 * `shipping_address_collection.allowed_countries` n'accepte pas n'importe
 * quelle chaîne : Stripe en publie l'union exacte. Depuis l'ouverture de
 * l'Europe (11/09/2026), `PAYS_LIVRAISON` compte trente codes, et un seul
 * code inconnu d'eux ferait échouer la création de session — donc empêcherait
 * de payer, en production, sur une destination et une seule.
 *
 * Cette fonction ne fait RIEN à l'exécution (elle rend son argument). Son
 * annotation de retour est le test : si un code de `PaysLivraison` n'existe
 * pas dans l'union de Stripe, `npx tsc --noEmit` refuse de compiler. C'est
 * pour cette raison qu'il n'y a plus de `as` ici — un `as` aurait fait taire
 * exactement l'erreur qu'on veut voir.
 */
type PaysStripe = Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry;
const codeStripe = (p: PaysLivraison): PaysStripe => p;

/**
 * POST /api/atelier/checkout — le bouton « Commander » de l'état 2 (PRD §8, §9).
 *
 * ══════════════════════════════════════════════════════════════════════════
 * LE NAVIGATEUR N'ENVOIE QU'UN TOKEN.
 *
 * Ni prix, ni palier, ni nombre de pages, ni pays. Le corps de la requête
 * n'est lu que pour en extraire `token`, et rien d'autre n'en sort jamais.
 * C'est l'invariant nº2 dans sa forme la plus simple : il n'y a rien à
 * falsifier, puisqu'il n'y a rien à envoyer.
 *
 * Le serveur relit la ligne, revérifie les deux cases (invariant nº3), et
 * choisit le montant lui-même depuis `palier` — qui n'a jamais été écrit par
 * la cliente, mais par l'atelier au moment de saisir le nombre de pages.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * TVA. Le prix est déclaré TTC (`tax_behavior: "inclusive"`), et c'est TOUT :
 * `automatic_tax` est COUPÉ depuis le 01/10/2026 (décision du conseil compta).
 *
 * Stripe Tax était branché en pariant qu'une immatriculation portugaise
 * viendrait découper le TTC toute seule sur la facture. Ce pari est abandonné :
 * la facture qui fait foi est la fatura certifiée (InvoiceXpress, ATCUD et code
 * QR, CGV art. 4.4), pas le reçu Stripe, et c'est elle qui portera le taux du
 * pays de livraison. Faire calculer à Stripe une taxe que personne ne lit
 * ajoutait un second avis fiscal silencieux à côté du vrai.
 *
 * `tax_behavior: "inclusive"` RESTE, sur le magazine comme sur le port. Tous
 * les `unit_amount` d'ici sont des TTC ; sans ce champ, le défaut du compte
 * (`exclusive`) ferait AJOUTER la taxe par-dessus le prix affiché le jour où
 * une immatriculation existerait. Le garder ne coûte rien et dit au passage,
 * dans la charge utile elle-même, que ces montants sont toutes taxes comprises.
 *
 * Ce que le client paie n'a pas changé d'un centime : Stripe calculait déjà
 * 0 € de taxe, faute d'immatriculation.
 *
 * LE CRÉDIT FONDATRICE (T-021, 01/09). La remise de 30 € des quatorze
 * fondatrices s'applique TOUTE SEULE : le serveur relit `waitlist`, réutilise
 * ou frappe le code à usage unique, et le pose sur la session. La cliente ne
 * tape rien. Le pourquoi, les bornes et le risque assumé sont écrits en tête
 * de src/lib/atelier/fondatrice.ts — c'est là que vit la règle, pas ici.
 *
 * La route ne CONFIRME rien : le passage à l'état `payee` appartient au
 * webhook (src/lib/atelier/paiement.ts). Ici on ne fait qu'ouvrir une porte.
 */

export const runtime = "nodejs";

const SITE_URL = origineDuSite(process.env.NEXT_PUBLIC_SITE_URL);

/**
 * T-049 — l'en-tête `Origin` est ce que le client VEUT bien envoyer : un client
 * HTTP la pose à sa guise. Recopiée telle quelle dans `success_url`, elle
 * laissait renvoyer une cliente qui vient de payer POUR DE VRAI vers un domaine
 * étranger imitant « Votre numéro », qui lui redemande ses coordonnées.
 *
 * On n'accepte donc qu'une origine connue, et on retombe SANS BRUIT sur
 * `SITE_URL` sinon : le paiement d'une cliente légitime n'échoue jamais — au
 * pire il la redirige vers le site canonique au lieu de son origine exacte.
 * Un rejet dur casserait le paiement pour tout le monde à la moindre origine
 * oubliée ; ce repli, non.
 */
function originDeConfiance(brut: string | null): string {
  if (!brut) return SITE_URL;
  let u: URL;
  try {
    u = new URL(brut);
  } catch {
    return SITE_URL;
  }
  const h = u.hostname;
  const httpsOuLocal = u.protocol === "https:" || h === "localhost";
  const connu =
    httpsOuLocal &&
    (u.origin === new URL(SITE_URL).origin ||
      h === "bellajour.fr" ||
      h === "www.bellajour.fr" ||
      /* les déploiements de preview du projet, pour tester le paiement */
      (h.endsWith(".vercel.app") && h.startsWith("bellajour-prelaunch")) ||
      /* 02/12 — la machine locale, hors de Vercel. Pas `NODE_ENV` : une recette
         locale tourne en `next start` (NODE_ENV=production) et le retour de
         Stripe repartait vers bellajour.fr au lieu de l'écran d'essai. */
      (h === "localhost" && !process.env.VERCEL));
  return connu ? u.origin : SITE_URL;
}

/* Même garde-fou mémoire que /api/atelier/numero. Généreux à dessein : la
   cliente qui hésite, ouvre le paiement, revient, reclique, est une cliente
   normale — pas un script. On coupe l'acharnement, pas l'hésitation. */
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = process.env.NODE_ENV === "production" ? 10 : 60;
const RATE_LIMIT_WINDOW_MS = process.env.NODE_ENV === "production" ? 60_000 : 10_000;

function depasseLePlafond(request: Request): boolean {
  const now = Date.now();
  for (const [key, val] of rateLimitMap) {
    if (val.resetAt < now) rateLimitMap.delete(key);
  }
  const ip = request.headers.get("x-forwarded-for") ?? "unknown";
  const entry = rateLimitMap.get(ip);
  if (entry && entry.resetAt > now) {
    if (entry.count >= RATE_LIMIT_MAX) return true;
    entry.count++;
    return false;
  }
  rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  return false;
}

type Ligne = {
  id: string;
  token: string;
  etat: string;
  titre: string | null;
  prenom: string | null;
  email: string | null;
  email_canonical: string | null;
  nb_pages: number | null;
  palier: PalierCle | null;
  /* Le prix GELÉ à la publication de l'aperçu (migration 20260910).
     Optionnelle : le repli 42703 du select la laisse `undefined` tant que la
     migration n'est pas passée, et le montant retombe sur la grille. */
  prix_centimes?: number | null;
  /* LE PORT TTC GELÉ au devis (lot 6, 10/09). Optionnelle pour la même raison
     que `prix_centimes` : le repli 42703 la laisse `undefined` tant que la
     migration n'est pas passée. `null` et `undefined` se traitent PAREIL, et
     tous les deux REFUSENT le paiement — voir plus bas. */
  livraison_centimes?: number | null;
  /* Le pays déclaré à l'écran 4. Il borne `allowed_countries` : on ne laisse
     pas choisir chez Stripe une destination qui n'a pas été devisée. */
  pays_livraison?: string | null;
  livraison_niveau?: string | null;
  cgv_ok: boolean;
  cgv_ok_at: string | null;
  renonciation_retractation: boolean;
  renonciation_at: string | null;
  /* Le HT gelé et les exemplaires (migration 20260916) : optionnels, le repli
     42703 les laisse `undefined` — un exemplaire, et le TTC gelé fait foi. */
  prix_ht_centimes?: number | null;
  quantite?: number | null;
};

export async function POST(request: Request) {
  try {
    if (depasseLePlafond(request)) {
      return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      console.error("[atelier/checkout] STRIPE_SECRET_KEY manquante");
      return NextResponse.json({ error: "config" }, { status: 500 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!isValidNumeroToken(token)) {
      return NextResponse.json({ error: "token_invalide" }, { status: 400 });
    }

    /* ── UNE CARTE CADEAU AJOUTÉE À LA COMMANDE (Noël 2026, 16/11) ──────
       30 ou 50 €, un prénom, et le drapeau de Noël ouvert : sinon on refuse
       plutôt que d'encaisser une carte que la page n'a pas montrée. Elle
       part chez l'ACHETEUR (remise « imprimer »), au webhook
       (`enregistrerCarteAjoutee`). */
    let cadeau: { centimes: number; prenom: string } | null = null;
    if (body.cadeau !== undefined && body.cadeau !== null) {
      const c = body.cadeau as Record<string, unknown>;
      const centimes = montantCadeau(c?.montant_centimes);
      const prenom = prenomCadeau(c?.prenom);
      if (!lireInterrupteur(process.env.NEXT_PUBLIC_GIFT_CARD_ENABLED).ouvert || centimes === null || prenom === null) {
        return NextResponse.json({ error: "cadeau_invalide" }, { status: 400 });
      }
      cadeau = { centimes, prenom };
    }

    const supabase = makeSupabase();

    const CHAMPS_BASE =
      "id, token, etat, titre, prenom, email, email_canonical, nb_pages, palier, " +
      "cgv_ok, cgv_ok_at, renonciation_retractation, renonciation_at";

    /* Repli 42703 : `prix_centimes` est fraîche (20260910) et un select qui
       nomme une colonne absente échoue ENTIÈREMENT. Sans ce repli, PLUS
       PERSONNE NE POURRAIT PAYER entre le déploiement et la migration — le
       pire des cas de la fenêtre. Sans la colonne, le montant vient de la
       grille, exactement comme la veille. */
    const lire = (champs: string) =>
      supabase.from("numeros").select(champs).eq("token", token).maybeSingle<Ligne>();

    const CHAMPS_PRIX = `${CHAMPS_BASE}, prix_centimes, livraison_centimes, pays_livraison, livraison_niveau`;
    let { data: numero, error: lectureErr } = await lire(`${CHAMPS_PRIX}, prix_ht_centimes, quantite`);
    if (lectureErr?.code === "42703") {
      ({ data: numero, error: lectureErr } = await lire(CHAMPS_PRIX));
    }
    if (lectureErr?.code === "42703") {
      ({ data: numero, error: lectureErr } = await lire(CHAMPS_BASE));
    }

    if (lectureErr) {
      console.error("[atelier/checkout] lecture échouée", lectureErr.code);
      return NextResponse.json({ error: "internal" }, { status: 500 });
    }
    /* Token inconnu → 404 sec, aucune information ne fuite (test §17.7). */
    if (!numero) {
      return NextResponse.json({ error: "introuvable" }, { status: 404 });
    }

    /* On ne paie qu'à l'état 2. Ailleurs, c'est un onglet resté ouvert
       pendant que le dossier avançait — souvent le sien, après paiement. */
    if (numero.etat !== "apercu_pret") {
      return NextResponse.json(
        { error: "etat_incompatible", etat: numero.etat },
        { status: 409 }
      );
    }

    /* ─── Invariant nº3 ────────────────────────────────────────────────────
       « Aucun paiement possible sans les deux cases cochées ET horodatées. »
       Les QUATRE colonnes, pas les deux booléens. Un accord sans date n'est
       pas opposable le jour où la fabrication d'un bien personnalisé est
       contestée (article L221-28 3° du code de la consommation) — et une
       colonne booléenne à `true` sans son horodatage trahit une écriture
       partielle, donc un doute. Dans le doute, on ne facture pas. */
    const accordComplet =
      numero.cgv_ok &&
      !!numero.cgv_ok_at &&
      numero.renonciation_retractation &&
      !!numero.renonciation_at;

    if (!accordComplet) {
      return NextResponse.json({ error: "consentements_manquants" }, { status: 409 });
    }

    /* Le prix vient du DOSSIER, jamais de la requête (invariant nº2). Depuis
       le 10/09, il vient d'abord de `prix_centimes` — le montant gelé à la
       publication de l'aperçu, donc exactement celui que la page d'état 2 a
       affiché et que M3 a annoncé. La grille ne reprend la main que si la
       colonne est vide (dossier d'avant le gel) ou absente (migration pas
       encore passée) : le comportement d'avant, au centime.

       Rien du tout = l'atelier n'a pas encore saisi le nombre de pages : la
       page d'état affiche « en cours de chiffrage » et le bouton n'aurait pas
       dû être actif. On refuse plutôt que d'inventer un montant.

       Le prix gelé est CELUI DU PAYS GELÉ (15/09/2026, grille HT × TVA du
       pays) : quand le client change de destination sur sa page,
       `/api/atelier/livraison` réécrit `prix_centimes`. On lit donc toujours
       un TTC cohérent avec `pays_livraison`. */
    const centimes = centimesDuDossier(numero);
    if (centimes === null) {
      console.error("[atelier/checkout] prix indisponible", numero.id, numero.palier);
      return NextResponse.json({ error: "prix_indisponible" }, { status: 409 });
    }

    /* ─── LES EXEMPLAIRES (T-073 levé, 15/09/2026) ────────────────────────
       La quantité vient du DOSSIER (`numeros.quantite`, choisie sur le bon
       de commande), jamais de la requête. Le décompte (1er plein, 2e −30 %,
       suivants −50 %) sort de `decompteExemplaires`, la MÊME fonction que le
       bon de commande a jouée à l'écran : ce que le client a lu est ce que
       Stripe débite, ligne par ligne. */
    const quantite = quantiteDuDossier(numero.quantite);
    /* Noël 2026 (lot 4) : la règle du 2e exemplaire, relue comme la page
       l'a lue (`regleDuDossier`) : même jour, même pays, même couverture. */
    const regle = await regleDuDossier(supabase, { id: numero.id, pays_livraison: numero.pays_livraison ?? null });
    const decompte = decompteExemplaires(centimes, quantite, regle);
    if (!decompte) {
      console.error("[atelier/checkout] décompte impossible", numero.id, centimes, quantite);
      return NextResponse.json({ error: "prix_indisponible" }, { status: 409 });
    }

    /* ─── LA LIVRAISON, FACTURÉE EN SUS (lot 6, revu le 16/09/2026) ──────
       Le PAYS est exigé : depuis le 15/09 le prix lui-même en dépend, et un
       port se devise par destination. Sans pays, la page du client lui
       demande de choisir et le bouton reste éteint ; ici on refuse.

       Le port gelé sur le dossier (`livraison_centimes`) est le BRUT : le
       montant de la zone (A, B) ou le devis du jour (C), avant la règle du
       seuil. `portClient` rejoue la règle avec le total des exemplaires : en
       zone A et B, il rend le montant de zone même si rien n'est gelé (c'est
       une règle décidée, pas un montant deviné) ; en zone C sans devis, il
       dit « inconnu » et on refuse.

       ⚠️ JAMAIS ZÉRO PAR DÉFAUT en zone C. Un port inconnu et un port offert
       ne sont pas la même chose : retomber sur 0 ferait offrir la livraison
       en silence à tout dossier dont le devis a échoué. */
    const pays = normaliserPays(numero.pays_livraison);
    if (!pays) {
      console.error("[atelier/checkout] pays de livraison absent", numero.id);
      return NextResponse.json({ error: "livraison_indisponible" }, { status: 409 });
    }
    const gele = numero.livraison_centimes;
    const port = portClient({
      pays,
      totalProduitCentimes: decompte.totalCentimes,
      devisTtcCentimes:
        typeof gele === "number" && Number.isInteger(gele) && gele >= 0 ? gele : null,
    });
    if (!port || port.source === "inconnu") {
      console.error("[atelier/checkout] livraison indisponible", numero.id, pays, gele);
      return NextResponse.json({ error: "livraison_indisponible" }, { status: 409 });
    }

    /* Le pays DÉCLARÉ borne ce que Stripe laisse choisir : le prix et le port
       ont été calculés pour CETTE destination, en autoriser une autre ferait
       payer un TTC français sur une adresse portugaise. La divergence
       éventuelle se journalise au webhook (`paiement.ts`). */
    const paysAutorises = [codeStripe(pays)];

    const titre = numero.titre?.trim() || "Votre numéro";
    const origin = originDeConfiance(request.headers.get("origin"));
    const stripe = new Stripe(stripeKey);

    /* ─── Le crédit fondatrice, appliqué D'OFFICE (T-021, 01/09) ──────────
       Décision de Mathias : la cliente ne tape rien. Le serveur relit
       `waitlist` lui-même, réutilise ou frappe le code, et pose la remise
       sur la session. Toute la règle vit dans `fondatrice.ts` — y compris
       le raisonnement de sécurité, qu'il faut avoir lu avant de toucher à
       ces vingt lignes.

       Ne peut pas faire échouer un paiement : `assurerCreditFondatrice` ne
       throw pas et rend « indisponible » dès qu'un doute existe. Dans ce
       cas la cliente paie plein tarif, ce qui se rembourse — l'inverse, une
       session qui n'existe pas, ne se rattrape pas. */
    const credit = await assurerCreditFondatrice(supabase, stripe, {
      id: numero.id,
      prenom: numero.prenom,
      email: numero.email,
      email_canonical: numero.email_canonical,
    });
    /* ⚠️ LES PETITES PAGINATIONS TOMBENT À ZÉRO. Le crédit fondateur vaut
       30 € ; depuis la grille par pages du 10/09/2026, un numéro de 20 à 28
       pages coûte 25 à 31 €. Sous 30 €, le crédit couvre TOUT et la
       fondatrice n'a plus rien à payer. Stripe l'accepte (il n'affiche alors
       aucun moyen de paiement et la session se solde en
       `payment_status: "no_payment_required"`), le webhook la fait passer en
       `payee` comme les autres — mais elle n'aura AUCUN `payment_intent`.
       C'est voulu : le crédit est dû, on ne va pas lui facturer un euro
       symbolique. Reste le seul chemin du tunnel où l'on encaisse zéro.

       ⚠️ ET UNE QUESTION QUI N'EST PAS TRANCHÉE : à 25 €, cinq euros de
       crédit se perdent, sans que rien ne le dise à la fondatrice. Stripe
       plafonne un `amount_off` au total de la commande, il n'y a donc ni
       montant négatif ni reliquat reporté. Le comportement est SÛR ; il
       n'est pas forcément celui que Mathias veut. Ne rien décider ici : le
       reliquat est une règle commerciale, elle lui appartient (interdit
       nº5). Avant la grille par pages, le cas n'existait pas — le premier
       palier valait exactement 30 €.

       ⚠️ ET LE LOT 6 REND LE CAS PLUS FRÉQUENT, PAS MOINS. On aurait pu
       croire que le port en sus rattraperait la session à zéro : c'est
       l'inverse. Le fondateur ne paie pas son port non plus (`portOffert`
       plus bas), donc de 20 à 28 pages la session tombe à zéro EXACTEMENT
       comme avant, sans `payment_intent`, et le surplus de crédit se perd
       toujours sans que rien ne le dise. Le crédit ne s'impute d'ailleurs
       jamais sur le port : Stripe plafonne un `amount_off` au total de la
       commande, il ne le reporte pas d'une ligne à l'autre (même règle que
       `totalCommande`, livraison.ts). Rien n'est décidé ici. */
    const remiseAppliquee = credit.statut === "pret";

    /* ─── LE PORT OFFERT AU FONDATEUR (lot 6, 10/09/2026) ────────────────
       Décision de Mathias : un fondateur ne paie ni ses 30 € de crédit ni le
       port. La condition est donc EXACTEMENT celle du crédit — c'est la même
       personne, au même moment, et deux tests séparés finiraient par se
       contredire.

       ⚠️ RÈGLE À CONFIRMER PAR MATHIAS. `credit.statut === "pret"` veut dire
       « le crédit est dû et va être consommé sur CETTE commande ». Un
       fondateur qui a déjà dépensé son crédit sur un premier numéro n'est
       plus « pret » : son SECOND numéro paiera donc le port. C'est cohérent
       (l'avantage de prévente est unique, comme le crédit) mais ce n'est pas
       écrit dans les CGV, et la question n'a pas été posée telle quelle. Si
       Mathias veut le port offert À VIE aux quatorze fondateurs, c'est cette
       ligne qui change, et elle seule. */
    const portOffertFondateur = remiseAppliquee;
    /* LE DÉCOMPTE FINAL, par la MÊME fonction que le bon de commande et les
       mails (`totalCommande`) : magazines (dégressif), port (zone ou devis,
       zéro au seuil ou pour un fondateur), remise, total. */
    const commande = totalCommande({
      prixCentimes: centimes,
      quantite,
      livraisonCentimes: port.brutCentimes,
      creditCentimes: remiseAppliquee ? CREDIT_FONDATRICE_CENTIMES : 0,
      portOffert: portOffertFondateur,
      regle,
      cadeauCentimes: cadeau?.centimes ?? 0,
    });
    /* La carte ajoutée et le crédit fondateur (16/11). Le crédit est un
       code promo Stripe de 30 € qui s'impute sur TOUT le panier, au prorata
       des lignes : même au-dessus de 30 € de magazines, une part du crédit
       tomberait sur la ligne de la carte (relevé par la recette du 16/11 :
       24 € + carte 30 € payés par code → magazine 13,34 €, carte 16,66 €).
       Le total est juste, le détail ment. On refuse l'ajout : la carte se
       commande à part. */
    if (cadeau && remiseAppliquee) {
      return NextResponse.json(
        { error: "cadeau_refuse", phrase: "La carte cadeau se commande à part ici : bellajour.fr/offrir." },
        { status: 409 },
      );
    }
    const portOffert = commande.livraisonOfferte;
    const livraison = commande.livraison;
    if (credit.statut === "indisponible") {
      /* ⚠️ UN FONDATEUR NE VOIT JAMAIS UN PLEIN TARIF (19/09/2026).
         Jusqu'ici, un doute sur le crédit ouvrait la caisse à plein tarif,
         « ça se rembourse ». Marjorie (nº14) a vu 52 € au lieu de 17 € et a
         écrit pour demander si c'était normal. Ce n'est pas un rattrapage,
         c'est une cliente qui doute de nous au moment de payer.

         Désormais, si la personne EST reconnue fondatrice et que son crédit
         ne peut pas être posé, on n'ouvre rien : la page le lui dit, le
         journal le dit à l'atelier, et le paiement attend que le crédit soit
         réparé. Une session qui n'existe pas se rouvre en un clic ; un plein
         tarif encaissé se rembourse en trois jours et coûte la confiance.

         Quand la détection elle-même a échoué (`numeroFondateur` null), on
         ne sait pas à qui on parle : on garde le plein tarif, journalisé,
         parce que bloquer tout le monde sur une lecture `waitlist` en échec
         punirait aussi les clientes ordinaires. */
      console.error(
        "[atelier/checkout] crédit fondatrice indisponible",
        numero.id,
        credit.pourquoi,
        credit.numeroFondateur,
      );
      await logEvenement(supabase, numero.id, EVT_CREDIT_INDISPONIBLE, {
        pourquoi: credit.pourquoi,
        numero_fondateur: credit.numeroFondateur,
        code: credit.code,
        paiement_bloque: credit.numeroFondateur !== null,
      });
      if (credit.numeroFondateur !== null) {
        return NextResponse.json({ error: "credit_indisponible" }, { status: 409 });
      }
    }

    /* ─── LA CARTE CADEAU ET LE CRÉDIT DU COMPTE (Noël 2026, lot 3) ─────
       Le code vient du corps (`carte`), il est REVÉRIFIÉ ici : la page ne
       fait qu'afficher le même calcul (`reglementAvecCarte`). Un code tapé
       qui ne sert plus refuse le paiement plutôt que d'encaisser plein tarif
       quelqu'un qui croit payer avec sa carte. Le crédit du compte (reste
       d'une carte précédente) s'applique tout seul, par l'adresse du dossier. */
    const codeCarte = typeof body.carte === "string" && body.carte.trim() !== "" ? body.carte : null;
    const reglement = await reglementAvecCarte(supabase, {
      email: numero.email,
      codeSaisi: codeCarte,
      prixCentimes: commande.prix - commande.remise,
      livraisonCentimes: livraison,
      fondateur: remiseAppliquee,
      livemode: modeStripe(stripeKey) === "live",
    });
    if (codeCarte && !reglement.carte) {
      return NextResponse.json({ error: "carte_refusee", phrase: reglement.refus }, { status: 409 });
    }
    const imputation = reglement.imputation;
    /* Les lignes des magazines, nommées une fois pour Stripe. */
    const nomLigne = (ligne: (typeof decompte.lignes)[number]) =>
      `Bellajour — ${titre}${ligne.rang === 1 ? "" : `, ${libelleLigne(ligne)}`}`;
    const descriptionMagazine = numero.nb_pages
      ? `Numéro de ${numero.nb_pages} pages, impression comprise`
      : "Impression comprise";

    /* UNE CARTE PAYE UNE PART ET UNE AUTRE EST OFFERTE (17/11). Un coupon
       Stripe sans cible se répartit sur TOUTES les lignes, carte offerte
       comprise (24 € + carte 30 € : magazine 13,34 €, carte 16,66 €). On
       vise donc les seuls magazines : chaque ligne de magazine reçoit un
       produit Stripe à elle, et le coupon ne s'applique qu'à ces produits
       (`applies_to`, éprouvé en test le 17/11 : la carte reste entière).
       Sans carte offerte, rien ne change. */
    let couponCarte: string | null = null;
    let produitsMagazines: string[] | null = null;
    if (imputation && imputation.remiseMagazinesCentimes > 0) {
      try {
        if (cadeau) {
          produitsMagazines = [];
          for (const ligne of decompte.lignes) {
            const produit = await stripe.products.create({
              name: nomLigne(ligne),
              description: descriptionMagazine,
              tax_code: CODE_FISCAL_ALBUM,
              metadata: { kind: KIND_ATELIER, numero_id: numero.id },
            });
            produitsMagazines.push(produit.id);
          }
        }
        const coupon = await stripe.coupons.create({
          amount_off: imputation.remiseMagazinesCentimes,
          currency: "eur",
          duration: "once",
          max_redemptions: 1,
          name: reglement.carte ? `Carte cadeau ${reglement.carte.code}` : "Crédit de votre compte",
          metadata: { kind: KIND_ATELIER, numero_id: numero.id, carte_code: reglement.carte?.code ?? "" },
          ...(produitsMagazines ? { applies_to: { products: produitsMagazines } } : {}),
        });
        couponCarte = coupon.id;
      } catch (e) {
        console.error("[atelier/checkout] coupon de carte refusé par Stripe", (e as Error)?.message);
        return NextResponse.json({ error: "stripe_error" }, { status: 500 });
      }
    }
    const livraisonDue = imputation ? imputation.livraisonCentimes : livraison;
    const portParCarte = imputation !== null && livraisonDue < livraison;

    /* Le mode de la clé, dans le journal et dans les logs : c'est le
       piège des deux comptes Stripe. Une clé de test en production frapperait
       des codes que la clé live ne relira jamais — exactement le bug du 19/09. */
    const stripeMode = modeStripe(stripeKey);
    if (process.env.VERCEL_ENV === "production" && stripeMode !== "live") {
      console.error("[atelier/checkout] ⚠️ clé Stripe non live en production", stripeMode);
    }

    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: numero.email ?? undefined,
        client_reference_id: numero.token,

        /* Facture PDF émise et envoyée par Stripe (PRD §9). L'état 3 de la
           page annonce « votre facture est partie par mail » — c'est ceci. */
        invoice_creation: { enabled: true },

        /* C'est Stripe qui collecte l'adresse, pas nous (PRD §9) : aucun
           champ adresse dans le questionnaire, et une adresse validée par
           l'autocomplétion de Stripe plutôt que saisie à la main dans un
           formulaire maison. Elle atterrit dans `adresse_livraison`, prête
           pour l'imprimeur en phase 2. */
        shipping_address_collection: { allowed_countries: paysAutorises },

        /* ─────────────────── LA LIVRAISON, FACTURÉE EN SUS ───────────────────
           Branchée le 10/09/2026 (lot 6). Le montant vient du DEVIS
           Cloudprinter gelé sur le dossier, jamais d'une constante : aucun
           tarif de port n'est écrit dans ce dépôt (interdit nº5).

           Une seule option, non choisie par le client : il n'y a rien à
           arbitrer, l'atelier a déjà retenu le service au devis. La ligne
           EXISTE quand même à zéro pour un fondateur, plutôt que de
           disparaître : « Livraison offerte » se lit sur le récapitulatif
           Stripe et sur la facture, une ligne absente ne dit rien. */
        shipping_options: [
          {
            shipping_rate_data: {
              display_name: portOffertFondateur
                ? "Livraison offerte, fondateur"
                : portOffert
                  ? "Livraison offerte"
                  : portParCarte
                    ? `Livraison suivie, ${PAYS_LIBELLE[pays]}, réglée ${livraisonDue === 0 ? "" : "en partie "}par la carte`
                    : `Livraison suivie, ${PAYS_LIBELLE[pays]}`,
              type: "fixed_amount",
              fixed_amount: { amount: livraisonDue, currency: "eur" },
              /* TTC, comme le prix du magazine : le total ne gonfle pas au
                 moment de payer. La conversion HT → TTC a eu lieu au devis
                 (livraison.ts). La TVA réellement facturée est celle de la
                 fatura, calculée sur le pays de livraison — Stripe n'en
                 calcule plus aucune depuis le 01/10 (voir l'en-tête). */
              tax_behavior: "inclusive",
              tax_code: CODE_FISCAL_LIVRAISON,
              delivery_estimate: {
                /* Des jours CALENDAIRES, et la MÊME constante que la page
                   cliente et les CGV (`JOURS_LIVRAISON`, urgence.ts) : deux
                   promesses différentes sur le même colis, c'est celle qu'on
                   ne tient pas qu'on retiendra. */
                maximum: { unit: "day", value: JOURS_LIVRAISON },
              },
            },
          },
        ],
        /* Adresse de facturation exigée : une facture émise sans elle n'est
           pas complète. Checkout propose « identique à la livraison » — un
           clic. Exigée même sans Stripe Tax : c'est la fatura qui en a besoin. */
        billing_address_collection: "required",

        /* Le crédit de prévente (CGV art. 5 bis). Les 14 fondateurs ont versé
           25 € en juin contre un crédit de 30 € : la prévente est close, mais
           ce crédit reste dû, et depuis le 01/09 il s'impute TOUT SEUL.

           ⚠️ STRIPE INTERDIT `discounts` ET `allow_promotion_codes` SUR LA
           MÊME SESSION. Ce n'est pas un détail de style : les poser tous les
           deux fait échouer la création de session, donc empêche la cliente
           de payer. Quand la remise est d'office, le champ « code promo »
           disparaît de l'écran Stripe — elle n'en a plus besoin, la ligne
           « -30,00 € » est déjà là. Sans crédit, on garde le champ, parce
           que le filet manuel (l'admin frappe un code et le dicte) doit
           rester utilisable.

           POURQUOI AUTOMATIQUE, malgré l'absence d'authentification du
           tunnel : le raisonnement complet et ses quatre bornes sont écrits
           en tête de `src/lib/atelier/fondatrice.ts`. En deux lignes : le
           droit est contractuel, et un droit qui dépend d'un geste humain
           n'est pas un droit ; le risque (deviner l'email d'une des quatorze
           fondatrices) est borné à 30 € une fois, tracé, et réparable. */
        ...(remiseAppliquee
          ? { discounts: [{ promotion_code: credit.promotionCodeId }] }
          : couponCarte
            ? { discounts: [{ coupon: couponCarte }] }
            : cadeau
              ? /* Un code tapé chez Stripe se répartirait sur la carte offerte. */ {}
              : { allow_promotion_codes: true }),

        /* ─── LES LIGNES, UNE PAR RANG D'EXEMPLAIRE (15/09/2026) ───────────
           « Votre numéro », puis « 2e exemplaire, −30 % », puis « N
           exemplaires suivants, −50 % chacun » : c'est ce que le client lit
           sur l'écran de paiement et sur la facture, et c'est exactement le
           décompte du bon de commande (`decompteExemplaires`). Une seule
           ligne à quantité 3 et prix moyen ne dirait pas la remise. */
        line_items: decompte.lignes.map((ligne, i): Stripe.Checkout.SessionCreateParams.LineItem => ({
          quantity: ligne.quantite,
          price_data: {
            currency: "eur",
            unit_amount: ligne.unitaireCentimes,
            /* TTC : le client paie le prix affiché, quoi qu'il arrive à la
               TVA derrière. Un prix qui gonfle au moment de payer est la
               première cause d'abandon d'un panier. */
            tax_behavior: "inclusive" as const,
            ...(produitsMagazines
              ? { product: produitsMagazines[i] }
              : {
                  product_data: {
                    name: nomLigne(ligne),
                    /* La livraison SORT du prix depuis le lot 6 : la dire
                       « comprise » ici, alors qu'une ligne de port s'ajoute
                       juste en dessous, serait la contradiction la plus
                       visible de tout le tunnel. */
                    description: descriptionMagazine,
                    tax_code: CODE_FISCAL_ALBUM,
                  },
                }),
          },
        })).concat(
          /* La carte cadeau ajoutée : un bon à usages multiples, sans TVA à
             la vente (la TVA se paiera sur le magazine qu'elle achètera).
             La fatura du magazine l'écarte (`creerJobFacture`). */
          cadeau
            ? [<Stripe.Checkout.SessionCreateParams.LineItem>{
                quantity: 1,
                price_data: {
                  currency: "eur",
                  unit_amount: cadeau.centimes,
                  tax_behavior: "inclusive" as const,
                  product_data: {
                    name: `Carte cadeau Bellajour, ${cadeau.centimes / 100} €`,
                    description: `Pour ${cadeau.prenom}. Valable 12 mois, sur un magazine Bellajour.`,
                  },
                },
              }]
            : [],
        ),

        /* Le discriminant du webhook partagé. `kind` est lu au `switch` de
           /api/webhook AVANT tout accès en base ; sans lui, ce paiement
           partirait dans les handlers de la prévente. */
        metadata: {
          kind: KIND_ATELIER,
          numero_id: numero.id,
          token: numero.token,
          palier: numero.palier ?? "",
          /* CE QUI A ÉTÉ FACTURÉ, DÉCOMPOSÉ. Le webhook les relit pour
             journaliser, et surtout pour CRIER si Stripe a encaissé un port
             sur une commande annoncée « offerte ». Sans ces trois clés, la
             seule façon de le savoir serait de rouvrir la session à la main.
             Les métadonnées Stripe sont des CHAÎNES, toujours. */
          prix_centimes: String(centimes),
          prix_ht_centimes: String(numero.prix_ht_centimes ?? ""),
          quantite: String(quantite),
          /* La règle appliquée et, pour Noël, la couverture du 2e exemplaire :
             l'atelier la lit pour savoir s'il compose une autre couverture. */
          regle_exemplaires: decompte.regle,
          couverture_exemplaire: decompte.regle === "noel" && quantite === 2 ? regle.couverture : "",
          total_produit_centimes: String(decompte.totalCentimes),
          ...(cadeau ? { [META_CADEAU.centimes]: String(cadeau.centimes), [META_CADEAU.prenom]: cadeau.prenom } : {}),
          livraison_centimes: String(livraisonDue),
          livraison_zone: port.zone,
          port_offert: portOffert ? "true" : "false",
          port_offert_fondateur: portOffertFondateur ? "true" : "false",
          pays,
          /* T-021 — la remise se lit DANS STRIPE, pas seulement chez nous :
             le code apparaît sur la session et sur la facture. C'est aussi
             ce que le webhook relit pour savoir que le crédit a été dépensé
             (et non un code promo quelconque tapé à la main). Vide quand il
             n'y a pas de remise d'office : une métadonnée qui ne dit rien
             n'encombre pas la lecture. */
          ...(imputation
            ? {
                [META_CARTE.id]: reglement.carte?.id ?? "",
                [META_CARTE.code]: reglement.carte?.code ?? "",
                [META_CARTE.centimes]: String(imputation.carteCentimes),
                [META_CARTE.credit]: String(imputation.creditCentimes),
                [META_CARTE.reliquat]: String(imputation.reliquatCentimes),
              }
            : {}),
          ...(remiseAppliquee
            ? {
                [META_CREDIT]: credit.code,
                credit_fondatrice_numero: String(credit.numeroFondateur),
                credit_fondatrice_centimes: String(CREDIT_FONDATRICE_CENTIMES),
              }
            : {}),
        },
        /* Le même discriminant sur le PaymentIntent, donc sur la Charge.
           `charge.refunded` ne porte AUCUNE métadonnée de session : sans
           ceci, un remboursement d'album arriverait anonyme chez le handler
           de la prévente. Il en ressort sain aujourd'hui (il cherche par
           payment_intent dans `waitlist` et ne trouve rien), mais par chance
           plutôt que par intention. Ceci le rend sûr par intention. */
        payment_intent_data: {
          metadata: { kind: KIND_ATELIER, numero_id: numero.id },
        },

        /* Retour sur SA page, celle qu'elle a déjà. Le paramètre sert à
           couvrir les secondes entre le retour de Stripe et l'arrivée du
           webhook — sans lui, elle retomberait sur le bouton « Commander »
           qu'elle vient d'utiliser. */
        success_url: `${origin}/numero/${numero.token}?paiement=ok`,
        cancel_url: `${origin}/numero/${numero.token}`,

        /* Expiration : le défaut de Stripe est déjà 24 h, exactement ce que
           demande le PRD §9. Non posé explicitement pour ne pas figer une
           valeur qu'on ne pilote pas. À l'expiration, le numéro reste en
           état 2 et le bouton refonctionne. */
      });
    } catch (stripeErr) {
      console.error("[atelier/checkout] stripe error", (stripeErr as Error)?.message);
      return NextResponse.json({ error: "stripe_error" }, { status: 500 });
    }

    if (!session.url) {
      console.error("[atelier/checkout] session sans url", session.id);
      return NextResponse.json({ error: "stripe_error" }, { status: 500 });
    }

    /* On retient la dernière session ouverte. Le `.eq` sur l'état évite
       d'écraser une ligne qui aurait bougé pendant l'appel à Stripe. Un
       reclic remplace la précédente : c'est voulu, et c'est pourquoi le
       handler d'expiration vérifie l'identité de la session avant de
       journaliser quoi que ce soit. */
    await supabase
      .from("numeros")
      .update({ stripe_session_id: session.id })
      .eq("id", numero.id)
      .eq("etat", "apercu_pret");

    /* Invariant nº6. Ce n'est pas une transition d'état, mais c'est le geste
       le plus important du dossier : le jour où une cliente dit « j'ai payé »
       sans trace de paiement, c'est cette ligne qui dit si elle a seulement
       atteint la page de Stripe. */
    /* T-021 — la remise posée d'office, dans le récit du dossier. Écrite
       APRÈS la session : on ne raconte que ce qui a réellement eu lieu.
       Ce n'est PAS le verrou d'unicité (Stripe l'est, via max_redemptions),
       c'est la trace qui permettra de dire à une cliente, dans six mois,
       quel code a été appliqué à quelle commande. */
    if (remiseAppliquee) {
      await logEvenement(supabase, numero.id, EVT_CREDIT_APPLIQUE, {
        code: credit.code,
        montant: CREDIT_FONDATRICE_CENTIMES,
        numero_fondateur: credit.numeroFondateur,
        /* Par l'email du dossier, ou par un rattachement posé à la main
           (10/09) : sans cette clé, une remise sur un dossier dont l'email
           n'est pas celui de la prévente resterait inexplicable. */
        origine: credit.origine,
        session_id: session.id,
        code_deja_frappe: credit.deja,
        par: "auto",
      });
      if (!credit.journalEcrit) {
        /* Le code existe chez Stripe mais n'est pas au journal : notre
           idempotence est cassée pour cette fondatrice. Stripe tient encore
           (max_redemptions: 1), mais un second passage frapperait un second
           code, inutilisable, qui polluerait le tableau de bord. */
        console.error(
          "[atelier/checkout] ⚠️ code fondatrice non journalisé — idempotence cassée",
          numero.id,
          credit.code,
        );
      }
    }

    await logEvenement(supabase, numero.id, "checkout_ouvert", {
      session_id: session.id,
      palier: numero.palier,
      montant_centimes: centimes,
      cadeau_centimes: cadeau?.centimes ?? 0,
      /* D'où vient ce montant : de la colonne gelée, ou d'un recalcul depuis
         la grille. Le jour où la grille change, c'est cette ligne qui dira si
         une commande a été chiffrée au barème d'hier ou à celui du jour. */
      prix_gele: numero.prix_centimes === centimes,
      /* Ce qu'elle paiera vraiment. Sans cette ligne, le journal dirait 37 €
         et Stripe 7 € : la première contradiction qu'on chercherait. */
      credit_fondatrice_centimes: remiseAppliquee ? CREDIT_FONDATRICE_CENTIMES : 0,
      nb_pages: numero.nb_pages,
      /* Le port tel qu'il part chez Stripe, et pour quelle destination. Le
         jour où une cliente conteste un total, c'est ici qu'on relit ce qui a
         été demandé — pas seulement le prix du magazine. */
      prix_centimes: centimes,
      prix_ht_centimes: numero.prix_ht_centimes ?? null,
      quantite,
      total_produit_centimes: decompte.totalCentimes,
      livraison_centimes: livraison,
      livraison_zone: port.zone,
      port_offert: portOffert,
      port_offert_fondateur: portOffertFondateur,
      total_centimes: commande.total,
      pays,
      stripe_mode: stripeMode,
    });

    return NextResponse.json({ url: session.url }, { status: 200 });
  } catch (err) {
    console.error("[atelier/checkout] exception", (err as Error)?.message);
    return NextResponse.json({ error: "internal" }, { status: 500 });
  }
}
