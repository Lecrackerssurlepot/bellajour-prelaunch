"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BarreAtelier, { liensParticuliers } from "../../BarreAtelier";
import PanneauAction from "./PanneauAction";
import Parcours from "./Parcours";
import Carnet from "./Carnet";
import Impression, { type FichierImpression } from "./Impression";
import Decoupe from "./Decoupe";
import { SLOTS_IMPRESSION } from "@/lib/atelier/impression";
import { RETENTION_LIVRE_JOURS } from "@/lib/atelier/retention";
import type { EvenementVue, Fiche as FicheVue } from "../types";
import Loupe, { type VueLoupe } from "@/app/components/Loupe";
import EnCharge from "./EnCharge";
import Origine from "./Origine";
import Archivage from "../Archivage";
import {
  COVER_MODELS, MODELE_AUCUN, modeleSrc, modeleSrcGrand, modeleSrcSet,
} from "@/app/(atelier)/composer/coverModels";
import { PRENOM_COMPTE } from "@/lib/admin-auth";
import { composerBrief, NOM_BRIEF, type MatiereBrief } from "@/lib/atelier/brief";
import { PAYS_LIBELLE, paysValide } from "@/lib/atelier/pays";
import {
  LIBELLE_REMARQUE,
  ecarteeDOffice,
  jourCourt,
  jourEnClair,
  periodeEnClair,
  phraseResume,
  remarquesDe,
} from "@/lib/atelier/metadonnees";
import { resumeLieux } from "@/lib/atelier/lieux";
import { formatDepuisRatio, type FormatVisuel } from "@/lib/atelier/formatVisuel";
import {
  choisirDossier,
  ecrireLot,
  listeDesLiens,
  supporteDossier,
  telechargerTexte,
  COMMANDE_REPLI,
  type PhotoLot,
} from "./telechargement";
import { groupesDuLot, ordonnerLot, type CaleSansDate, type OrdreLot } from "@/lib/atelier/lot";

/**
 * La fiche dossier — tout ce qu'il faut pour composer un numéro et le faire
 * avancer, sur un seul écran.
 *
 * L'ordre des blocs est l'ordre du travail : ce qu'on doit faire d'abord,
 * puis la matière (son histoire, ses photos), puis les preuves (mails,
 * journal). Ce n'est pas un formulaire d'administration, c'est un plan de
 * travail.
 */

/* « FR » ne se relit pas d'un coup d'œil, et un code inconnu (un dossier
   repris à la main en SQL, par exemple) doit rester VISIBLE plutôt que
   disparaître derrière un libellé qui n'existe pas. */
function libellePays(code: string): string {
  return paysValide(code) ? PAYS_LIBELLE[code] : code;
}

/* « 11,06 € ». Le jumeau navigateur de `formaterCentimes` (prix.ts, SERVEUR
   UNIQUEMENT parce qu'il porte la grille) : trois lignes de mise en forme ne
   sont pas une décision de montant, et le serveur reste le seul à décider de
   ce qui sera débité. Même patron que `tokenForme.ts` face à `token.ts`. */
function formaterCentimesAdmin(centimes: number): string {
  const arrondi = Math.abs(Math.round(centimes));
  const euros = Math.floor(arrondi / 100);
  const cts = arrondi % 100;
  return cts === 0 ? `${euros} €` : `${euros},${String(cts).padStart(2, "0")} €`;
}

function fmt(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function poids(o: number | null): string {
  if (!o) return "";
  return o > 1024 * 1024 ? `${(o / 1024 / 1024).toFixed(1)} Mo` : `${Math.round(o / 1024)} Ko`;
}

/**
 * Une ligne du journal, en français.
 *
 * Le payload brut n'est pas supprimé, il est REPLIÉ : la phrase sert à
 * comprendre, le JSON sert à déboguer. Les deux ont leur usage, à deux
 * moments différents, et un seul doit être visible par défaut.
 */
/**
 * T-021 — le code Stripe de 30 € des fondatrices (CGV art. 5 bis).
 *
 * ⚠️ CE BOUTON N'EST PLUS NÉCESSAIRE AU PARCOURS NORMAL. Depuis le 01/09, la
 * remise s'applique toute seule au moment du paiement : la cliente clique
 * « Commander » et voit « -30,00 € » chez Stripe, sans rien taper. Ce bouton
 * reste le FILET — pour dicter le code au téléphone, ou le donner à une
 * fondatrice qui commande autrement.
 *
 * Le clic appelle /api/admin/atelier/fondatrice-code, qui re-vérifie
 * `waitlist` côté serveur avant de frapper le code : la fiche PROPOSE, le
 * serveur DÉCIDE. Un code déjà créé (journal `code_fondatrice_cree`) arrive
 * par la prop `existant` et le bouton disparaît — un crédit contractuel ne
 * se frappe qu'une fois, et le même code sert au checkout automatique.
 */
function CodeFondatrice({
  token,
  existant,
  demo,
}: {
  token: string;
  existant: { code: string; creeLe: string } | null;
  demo?: boolean;
}) {
  const [code, setCode] = useState(existant?.code ?? null);
  const [creeLe, setCreeLe] = useState(existant?.creeLe ?? null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [copie, setCopie] = useState(false);
  const [sansJournal, setSansJournal] = useState(false);
  /* Le crédit a déjà servi (Stripe dit `times_redeemed >= max_redemptions`).
     On montre quand même le code : c'est la réponse à « pourquoi a-t-elle
     payé plein tarif sur ce numéro-ci ». */
  const [consomme, setConsomme] = useState(false);

  async function creer() {
    if (demo) {
      setErreur("Démonstration : rien n'est créé.");
      return;
    }
    setOccupe(true);
    setErreur(null);
    try {
      const r = await fetch("/api/admin/atelier/fondatrice-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const corps = (await r.json().catch(() => ({}))) as {
        code?: string;
        creeLe?: string;
        journalEcrit?: boolean;
        consomme?: boolean;
        error?: string;
        pourquoi?: string;
      };
      if (!r.ok || !corps.code) {
        if (corps.error === "config") {
          setErreur("Clé Stripe absente sur le serveur (STRIPE_SECRET_KEY) : rien n'a été créé.");
        } else if (corps.error === "pas_fondatrice") {
          setErreur(
            "Le serveur ne trouve pas de fondateur confirmé pour cet email : rien n'a été créé.",
          );
        } else if (corps.error === "indisponible") {
          setErreur(
            `Impossible de vérifier le crédit (${corps.pourquoi ?? "sans détail"}) : rien n'a été créé. Réessayez.`,
          );
        } else {
          setErreur("Le code n'a pas pu être créé.");
        }
        return;
      }
      setCode(corps.code);
      setCreeLe(corps.creeLe ?? null);
      setSansJournal(corps.journalEcrit === false);
      setConsomme(corps.consomme === true);
    } catch {
      setErreur("Réseau interrompu.");
    } finally {
      setOccupe(false);
    }
  }

  async function copier() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      /* Le code reste affiché : la sélection à la main marche toujours. */
    }
  }

  if (code) {
    return (
      <div className="ate-code-fondatrice">
        <p className="ate-code-ligne">
          <code className="ate-mono">{code}</code>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={copier}>
            {copie ? "Copié" : "Copier"}
          </button>
        </p>
        <p className="ate-faint">
          {consomme
            ? "Ce crédit a déjà été dépensé sur une commande. Il ne s'appliquera plus."
            : "Créé le " +
              fmt(creeLe) +
              ". Rien à envoyer : la remise de 30 € s'applique toute seule au moment du paiement. Ce code ne sert qu'à l'annoncer de vive voix."}
        </p>
        {sansJournal ? (
          <p className="ate-erreur">
            Le journal n&apos;a pas enregistré ce code : notez-le maintenant, un nouveau clic en
            créerait un second.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="ate-code-fondatrice">
      <button type="button" className="adm-btn" onClick={creer} disabled={occupe}>
        {occupe ? "Création chez Stripe…" : "Créer le code de 30 €"}
      </button>
      {erreur ? <p className="ate-erreur">{erreur}</p> : null}
    </div>
  );
}

/**
 * Le téléphone du client, modifiable depuis la fiche (11/09/2026).
 *
 * ⚠️ CE N'EST PAS UN CONFORT D'ÉDITION. Cloudprinter exige un téléphone
 * dans l'adresse de livraison : sans celui du client, c'est celui de la
 * maison qui part chez le transporteur, et un colis qui coince ne peut plus
 * être débloqué par la seule personne qui sait où elle se trouve.
 *
 * Le champ n'est obligatoire à l'écran 4 que depuis le 28/08/2026 : les
 * dossiers ouverts avant n'en portent pas, et le seul recours était le SQL.
 * L'absence est donc affichée comme une ALERTE, pas comme un tiret : un
 * « — » au milieu d'une liste de définitions ne se remarque pas.
 *
 * Le serveur revalide (même règle, `@/lib/atelier/questionnaire`) et
 * normalise : ce champ PROPOSE une saisie, il n'impose pas une forme.
 */
function ChampTelephone({
  token,
  telephone,
  demo,
}: {
  token: string;
  telephone: string | null;
  demo?: boolean;
}) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [valeur, setValeur] = useState(telephone ?? "");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  function annuler() {
    setOuvert(false);
    setValeur(telephone ?? "");
    setErreur(null);
  }

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    if (demo) {
      setErreur("Démonstration : rien n'est enregistré.");
      return;
    }
    setOccupe(true);
    setErreur(null);
    try {
      const r = await fetch("/api/admin/atelier/telephone", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, telephone: valeur }),
      });
      const corps = (await r.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        erreurs?: { champ?: string; message?: string }[];
      };
      if (!r.ok || !corps.ok) {
        if (corps.error === "saisie") {
          setErreur(corps.erreurs?.[0]?.message ?? "Ce numéro n'est pas exploitable.");
        } else if (corps.error === "introuvable") {
          setErreur("Ce dossier est introuvable côté serveur : rien n'a été enregistré.");
        } else if (corps.error === "journal") {
          setErreur(
            "Le numéro est écrit mais le journal ne l'a pas enregistré : rafraîchis la fiche pour vérifier.",
          );
        } else {
          setErreur("Le numéro n'a pas été enregistré.");
        }
        return;
      }
      /* La fiche relit tout côté serveur : le journal, le bandeau de rebond
         et le téléphone lui-même viennent de la même requête. */
      setOuvert(false);
      router.refresh();
    } catch {
      setErreur("Réseau interrompu.");
    } finally {
      setOccupe(false);
    }
  }

  if (!ouvert) {
    return (
      <div className="ate-telephone">
        {telephone ? (
          <span>{telephone}</span>
        ) : (
          <span className="ate-telephone-manque">À renseigner</span>
        )}
        <button
          type="button"
          className="adm-btn adm-btn--ghost"
          onClick={() => setOuvert(true)}
        >
          {telephone ? "Modifier" : "Ajouter"}
        </button>
      </div>
    );
  }

  return (
    <form className="ate-telephone ate-telephone--edition" onSubmit={enregistrer}>
      <input
        id="ate-telephone-champ"
        className="adm-input ate-telephone-input"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        aria-label="Téléphone du client"
        value={valeur}
        onChange={(ev) => setValeur(ev.target.value)}
        disabled={occupe}
      />
      <button type="submit" className="adm-btn" disabled={occupe || !valeur.trim()}>
        {occupe ? "…" : "Enregistrer"}
      </button>
      <button
        type="button"
        className="adm-btn adm-btn--ghost"
        onClick={annuler}
        disabled={occupe}
      >
        Annuler
      </button>
      {erreur ? <p className="ate-erreur">{erreur}</p> : null}
    </form>
  );
}

/**
 * « Ce client est un fondateur inscrit sous un autre email ? » (10/09/2026)
 *
 * ⚠️ LE SEUL CHEMIN VERS UN FONDATEUR QUI COMPOSE SOUS UNE AUTRE ADRESSE.
 * La détection automatique lit `waitlist.email_canonical` ; le bouton « Créer
 * le code » passe par la MÊME détection. Un fondateur qui a tapé une autre
 * adresse à l'écran 4 n'était donc atteignable par aucun des deux, et un code
 * dicté au téléphone ne couvrirait de toute façon jamais les frais de port.
 *
 * Ce formulaire DÉSIGNE une ligne de prévente ; il n'accorde rien. Le serveur
 * refuse tout numéro qui ne correspond pas à un fondateur confirmé, et le
 * crédit lui-même reste frappé ailleurs. Un rattachement réussi rafraîchit la
 * fiche : le bloc « Prévente » se remplit alors tout seul, avec son bouton de
 * code, parce que la fiche relit la même règle que le checkout.
 */
function RattacherFondateur({ token, demo }: { token: string; demo?: boolean }) {
  const router = useRouter();
  const [numero, setNumero] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function rattacher(e: React.FormEvent) {
    e.preventDefault();
    if (demo) {
      setErreur("Démonstration : rien n'est rattaché.");
      return;
    }
    const n = Number(numero.trim());
    if (!Number.isInteger(n) || n <= 0) {
      setErreur("Un numéro de fondateur est un entier supérieur à zéro.");
      return;
    }
    setOccupe(true);
    setErreur(null);
    try {
      const r = await fetch("/api/admin/atelier/fondateur-rattacher", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, numero_fondateur: n }),
      });
      const corps = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!r.ok || !corps.ok) {
        if (corps.error === "fondateur_inconnu") {
          setErreur("Aucun fondateur confirmé ne porte ce numéro.");
        } else if (corps.error === "numero_invalide") {
          setErreur("Un numéro de fondateur est un entier supérieur à zéro.");
        } else if (corps.error === "journal") {
          setErreur("Le journal n'a pas enregistré le rattachement : rien n'est acquis, réessayez.");
        } else {
          setErreur("Le rattachement a échoué.");
        }
        return;
      }
      /* Tout le bloc « Prévente » est calculé côté serveur (crédit déjà
         consommé, code existant, pages de parrainage) : on relit la fiche
         plutôt que de reconstituer cet état dans le navigateur. */
      setNumero("");
      router.refresh();
    } catch {
      setErreur("Réseau interrompu.");
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="ate-prevente">
      <h3 className="ate-sous-titre">Prévente</h3>
      <p className="ate-faint">
        Aucune inscription en prévente sous cet email. Ce client est un fondateur inscrit sous un
        autre email ?
      </p>
      <form className="ate-code-fondatrice ate-rattacher" onSubmit={rattacher}>
        <label className="ate-rattacher-label" htmlFor="ate-rattacher-numero">
          Fondateur nº
        </label>
        <input
          id="ate-rattacher-numero"
          className="adm-input ate-rattacher-input"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={numero}
          onChange={(ev) => setNumero(ev.target.value)}
          disabled={occupe}
        />
        <button type="submit" className="adm-btn" disabled={occupe || !numero.trim()}>
          {occupe ? "Rattachement…" : "Rattacher"}
        </button>
        {erreur ? <p className="ate-erreur">{erreur}</p> : null}
      </form>
    </div>
  );
}

function Evenement({ e }: { e: EvenementVue }) {
  const [ouvert, setOuvert] = useState(false);
  const details = Object.keys(e.payload ?? {}).length > 0;
  return (
    <li className={`ate-ev ate-ev--${e.recit.ton}`}>
      <button
        type="button"
        className="ate-ev-tete"
        onClick={() => details && setOuvert((o) => !o)}
        aria-expanded={ouvert}
        title={details ? "Voir le détail technique" : undefined}
      >
        <span className="ate-ev-point" aria-hidden />
        <span className="ate-ev-corps">
          <span className="ate-ev-texte">{e.recit.texte}</span>
          {e.recit.detail ? <span className="ate-ev-detail">{e.recit.detail}</span> : null}
        </span>
        <span className="ate-ev-date">{fmt(e.createdAt)}</span>
      </button>
      {ouvert ? <pre className="ate-ev-payload">{JSON.stringify(e.payload, null, 2)}</pre> : null}
    </li>
  );
}

/* Combien de vignettes avant de replier. Trois lignes de grille suffisent à
   juger d'un lot ; quarante vignettes repoussent le reste de la fiche sous la
   ligne de flottaison et transforment l'outil en galerie. */
const VIGNETTES_VISIBLES = 12;

/* Combien de vignettes s'ajoutent a chaque clic. Voir le commentaire de
   `visibles` plus bas : tant que la grille sert les originaux, deplier tout
   un lot d'un coup fige l'onglet. */
const TRANCHE_PHOTOS = 12;

/**
 * Les trois visuels de l'aperçu, nommés COMME LA CLIENTE LES VOIT.
 *
 * « C1 » et « C4 » sont du jargon d'imprimeur : à la recette du 25/08, l'encart
 * a été jugé « pas clair » des deux côtés. Deux personnes qui regardent le
 * même visuel doivent le nommer pareil, sinon le téléphone avec la cliente
 * devient une traduction.
 */
const APERCU_VUES = [
  { cle: "c1", legende: "La couverture" },
  { cle: "c4", legende: "La quatrième" },
  { cle: "double", legende: "Une double page" },
] as const;

/* Une vue de l'encart aperçu. `loupe` est la légende de la vue que le clic
   agrandit : en mode à plat (T2-2), les deux faces découpées ouvrent le même
   objet entier, et la loupe navigue par légende — il lui faut des légendes
   uniques. */
type ApercuVue = {
  cle: string;
  src: string | null;
  legende: string;
  loupe: string;
  decoupe?: "droite" | "gauche";
  /** T-090 (rouvert 07/09) — le cadrage réglé par l'atelier, tel qu'il
      partira dans l'attribut `style` de la page cliente. Vide = la coupe
      (ou le cadrage) reste celle par défaut. */
  cadrage?: string;
};

/* Le même choix de rendu que la page cliente (Apercu.tsx) : un dossier au
   format à plat montre deux faces DÉCOUPÉES du même fichier plus l'objet
   entier ; un dossier historique montre ses trois fichiers. Mêmes mots des
   deux côtés, toujours. */
function vuesDeLApercu(
  apercu: FicheVue["apercu"],
  /* Le format MESURÉ de chaque couverture, par URL (11/09/2026). Absent =
     pas encore mesuré : on montre l'image ENTIÈRE, jamais une moitié au
     hasard. Même règle et même module que la page du client — cet encart
     annonce « ce que le client voit », il ne peut pas s'en écarter. */
  formats: Record<string, FormatVisuel | undefined> = {},
): ApercuVue[] {
  if (apercu.plat) {
    const premiere = apercu.plats.length ? apercu.plats[0] : apercu.plat;
    /* Une COUVERTURE SEULE (portrait) n'a pas de quatrième dans son fichier :
       la découper montrait une demi-couverture sous « La couverture » et
       l'autre moitié sous « La quatrième ». Une seule vue, entière. */
    if (formats[premiere] !== "planche") {
      const vues: ApercuVue[] = [
        { cle: "plat", src: premiere, legende: "La couverture", loupe: "La couverture" },
      ];
      (apercu.plats.length ? apercu.plats : [apercu.plat]).slice(1).forEach((src, i) => {
        const nom = `Couverture ${i + 2}`;
        vues.push({ cle: `plat-${i + 1}`, src, legende: nom, loupe: nom });
      });
      apercu.doubles.forEach((src, i) => {
        const nom = apercu.doubles.length > 1 ? `Double page ${i + 1}` : "Une double page";
        vues.push({ cle: `double-${i}`, src, legende: nom, loupe: nom, cadrage: apercu.doublesCadrage[i] || undefined });
      });
      return vues;
    }
    /* T-090 — la planche découpée en trois faces, puis 0 à cinq doubles
       pages dans l'ordre. Les légendes sont uniques (« Double page 1/2/… »
       s'il y en a plusieurs) : la loupe navigue par légende.
       T-093 — quand plusieurs couvertures sont proposées, l'atelier doit voir
       EXACTEMENT ce que verra la cliente : la première en trois faces (c'est
       celle qu'elle a d'emblée), puis les autres, nommées par leur rang.
       T-090 (rouvert 07/09) — « exactement » inclut le CADRAGE réglé sur
       chaque face : sans lui, ce récap mentirait dès qu'on ajuste une coupe. */
    const plats = apercu.plats.length ? apercu.plats : [apercu.plat];
    const vues: ApercuVue[] = [
      {
        cle: "plat-c1",
        src: plats[0],
        legende: "La couverture",
        loupe: "La couverture à plat",
        decoupe: "droite",
        cadrage: apercu.platsCadrageDroite[0] || undefined,
      },
      {
        cle: "plat-c4",
        src: plats[0],
        legende: "La quatrième",
        loupe: "La couverture à plat",
        decoupe: "gauche",
        cadrage: apercu.platsCadrageGauche[0] || undefined,
      },
      { cle: "plat", src: plats[0], legende: "La couverture à plat", loupe: "La couverture à plat" },
    ];
    /* Les autres propositions (T-093) : montrées entières, comme avant —
       cette liste n'a jamais reçu le traitement `decoupe`, changer ça
       déborde du cadrage demandé le 07/09. */
    plats.slice(1).forEach((src, i) => {
      const nom = `Couverture ${i + 2}`;
      vues.push({ cle: `plat-${i + 1}`, src, legende: nom, loupe: nom });
    });
    apercu.doubles.forEach((src, i) => {
      const nom = apercu.doubles.length > 1 ? `Double page ${i + 1}` : "Une double page";
      vues.push({ cle: `double-${i}`, src, legende: nom, loupe: nom, cadrage: apercu.doublesCadrage[i] || undefined });
    });
    return vues;
  }
  return APERCU_VUES.map(({ cle, legende }) => ({ cle, src: apercu[cle], legende, loupe: legende }));
}

/**
 * Ce que le téléchargement raconte à l'écran.
 *
 * Un lot de deux cents photos prend des minutes. Un bouton qui ne dit rien
 * pendant deux minutes est un bouton cassé : on le reclique, et on repart
 * pour un tour. La phase est donc affichée en toutes lettres, avec un moyen
 * d'arrêter.
 */
type EtatLot =
  | { phase: "repos" }
  | { phase: "prepare" }
  | { phase: "ecrit"; faites: number; total: number; enCours: string }
  | { phase: "fini"; dossier: string; ecrites: number; ratees: string[]; interrompu: boolean }
  | { phase: "repli"; fichier: string }
  | { phase: "erreur"; message: string };

/** La fiche vue par le brief. Le brief ne connaît pas la fiche : il demande. */
function matiereDe(fiche: FicheVue): MatiereBrief {
  const l = fiche.ligne;
  return {
    titre: l.titre,
    prenom: l.prenom,
    email: l.email,
    token: l.token,
    libelleEtat: l.libelleEtat,
    nbPhotos: fiche.photos.length,
    nbPages: l.nbPages,
    euros: l.euros,
    createdAt: l.createdAt,
    occasion: fiche.occasion,
    histoire: fiche.histoire,
    sousTitre: fiche.sousTitre,
    motQuatrieme: fiche.motQuatrieme,
    /* Ce que le client a répondu sur sa couverture (11/09/2026). Le brief est
       ouvert DANS Canva, au moment de composer : c'est le seul endroit où
       cette réponse arrive à l'heure. */
    choixCouverture: fiche.choixCouverture,
    canvaTravail: fiche.canvaTravail,
    notes: fiche.notes.map((n) => ({ prenom: n.prenom, texte: n.texte, createdAt: n.createdAt })),
    /* T-123 — ce que les photos savent d'elles-mêmes, dans l'ordre du dépôt :
       le brief en fait son bloc « chronologie et lieux ». */
    photos: fiche.photos,
  };
}

/** T-123 — l'infobulle d'une vignette : ce qu'on sait, en une ligne. */
function titreVignette(p: FicheVue["photos"][number], poidsTexte: string): string {
  const morceaux = [`${p.nom ?? ""} ${poidsTexte}`.trim()];
  if (p.priseLe) morceaux.push(`${jourEnClair(p.priseLe.slice(0, 10))} à ${p.priseLe.slice(11, 16)}`);
  const lieu = [p.lieuVille, p.lieuPays].filter(Boolean).join(", ");
  if (lieu) morceaux.push(lieu);
  if (p.largeur && p.hauteur) morceaux.push(`${p.largeur} × ${p.hauteur}`);
  if (p.appareil) morceaux.push(p.appareil);
  return morceaux.join(" · ");
}

export default function Fiche({
  fiche,
  moi,
  demo,
  collectif = false,
  nonLus = null,
}: {
  fiche: FicheVue;
  /** Identifiant du compte connecté — décide qui peut supprimer ses notes. */
  moi: string;
  demo?: boolean;
  /** La barre commune (T-152) : l'interrupteur des éditions et leurs messages à lire. */
  collectif?: boolean;
  nonLus?: number | null;
}) {
  /* Un COMPTE, pas un booleen. La grille servait les ORIGINAUX R2 (plafond
     5200 px, plusieurs Mo piece) dans des cases de 84 px : deplier d'un coup
     un lot de cent, c'etait des centaines de Mo a decoder sur le thread
     principal, et l'onglet qui se fige. On deplie par tranches.
     ⚠️ LA CAUSE EST REGLEE DEPUIS LE 30/08 (D7) : le navigateur depose sa
     vignette de 320 px a cote de l'original, et `urlVignette` la sert ici.
     Ce depliage par tranches RESTE, parce que les dossiers anterieurs n'ont
     pas de vignette tant que `scripts/vignettes-rattrapage.ts` n'est pas
     passe, et parce qu'un HEIC que le navigateur n'a pas su decoder n'en
     aura jamais. Le retirer, c'est parier que toutes les photos de toutes
     les fiches sont legeres. */
  const [visibles, setVisibles] = useState(VIGNETTES_VISIBLES);
  const [lot, setLot] = useState<EtatLot>({ phase: "repos" });
  /* T-125 — le choix du lot : `choix` ouvre le mode, `ecartees` porte les
     ids qui ne partiront pas. Un état d'ÉCRAN comme `parDate` : rien n'est
     écrit, et les noms du lot restent ceux du lot COMPLET (la route nomme
     puis filtre, T2-5) : écarter la 03 laisse 01, 02, 04. */
  const [choix, setChoix] = useState(false);
  const [ecartees, setEcartees] = useState<Set<string>>(() => new Set());
  const [apercuOuvert, setApercuOuvert] = useState<number | null>(null);
  /* Le style de couverture en grand (21/09). Sa propre loupe, à une seule
     vue : il n'est pas une étape de la visite de l'aperçu, et le mêler à ses
     index lui ferait tourner « la couverture » puis « le style » comme s'il
     s'agissait de deux faces du même objet. */
  const [styleOuvert, setStyleOuvert] = useState<number | null>(null);
  const modeleChoisi =
    fiche.modeleCouverture && fiche.modeleCouverture !== MODELE_AUCUN
      ? COVER_MODELS.find((m) => m.id === fiche.modeleCouverture) ?? null
      : null;
  /* `supporteDossier()` lit `window` : appelé au rendu, il rendrait `false`
     côté serveur et `true` ensuite, et React refuserait l'hydratation. On
     décide donc APRÈS le premier rendu, ce qui affiche brièvement le libellé
     de repli et n'a jamais trompé personne. */
  const [ecritDirect, setEcritDirect] = useState(false);
  useEffect(() => setEcritDirect(supporteDossier()), []);
  const router = useRouter();

  /* ── T-123 : CE QUE LES PHOTOS SAVENT D'ELLES-MÊMES ────────────────
     Tout est calculé ici, depuis les colonnes de `photos`, par les modules
     purs : le résumé sous le titre, l'ordre chronologique, les remarques
     sur chaque vignette. `parDate` est un état d'ÉCRAN : rien n'est écrit.
     La grille se réordonne, et le lot téléchargé la suit (T-128) : les noms
     « 01 - », « 02 - » prennent l'ordre affiché au moment du clic. */
  const [ordreGrille, setOrdreGrille] = useState<OrdreLot>("depot");
  const parDate = ordreGrille === "date";
  /* Un bouton enfoncé se relâche vers l'ordre du dépôt ; l'autre le remplace. */
  const basculerOrdre = (o: OrdreLot) => setOrdreGrille((v) => (v === o ? "depot" : o));
  /* T-131 — où vont les sans date hors de l'ordre du dépôt : en queue, ou
     calées près de leurs voisines de dépôt. Un état d'écran, et le lot suit. */
  const [caleSansDate, setCaleSansDate] = useState<CaleSansDate>("queue");
  const [lecture, setLecture] = useState<"repos" | "en_cours" | "erreur">("repos");
  const nbLues = fiche.photos.filter((p) => p.metadonneesLe).length;
  const nbDatees = fiche.photos.filter((p) => p.priseLe).length;
  const nbSansDate = fiche.photos.length - nbDatees;
  const nbDoublons = fiche.photos.filter((p) => p.doublonDe).length;
  /* T-125 — ce qui s'écarte d'office en entrant dans le choix (doublons et
     captures, règle pure), et ce qui reste. Chaque vignette se bascule. */
  const ecarteesDOffice = fiche.photos
    .filter((p) => ecarteeDOffice(remarquesDe(p, p.doublonDe)))
    .map((p) => p.id);
  const gardees = choix ? fiche.photos.filter((p) => !ecartees.has(p.id)) : fiche.photos;
  const idsGardes = (base: FicheVue["photos"]): string[] | undefined =>
    choix && ecartees.size ? base.filter((p) => !ecartees.has(p.id)).map((p) => p.id) : undefined;
  function entrerChoix() {
    setEcartees(new Set(ecarteesDOffice));
    setChoix(true);
    /* Pour choisir, il faut tout voir : la grille se déplie d'un coup. */
    setVisibles(fiche.photos.length);
  }
  function basculer(id: string) {
    setEcartees((avant) => {
      const apres = new Set(avant);
      if (apres.has(id)) apres.delete(id);
      else apres.add(id);
      return apres;
    });
  }
  const sansLieu = fiche.photos.some((p) => p.gpsLat !== null && !p.lieuVille && !p.lieuPays);
  const lieux = resumeLieux(fiche.photos);
  const resumePhotos = phraseResume(fiche.photos, nbDoublons, lieux);
  const affichees = ordonnerLot(fiche.photos, ordreGrille, caleSansDate);
  /* T-130 — par lieu, la grille se coupe en séjours : un titre (lieu, compte,
     période) avant la première photo de chacun. Le lot descend dans le même
     ordre. */
  const teteDeGroupe =
    ordreGrille === "lieu"
      ? new Map(groupesDuLot(fiche.photos, caleSansDate).map((g) => [g.photos[0].id, g] as const))
      : null;
  /* Un bouton seulement quand il reste quelque chose à lire : des photos
     jamais lues (dossier antérieur au 21/09, tâche de fond ratée) ou des
     GPS sans lieu (clé Geoapify posée après le dépôt). */
  const aLire = nbLues < fiche.photos.length || sansLieu;

  async function lirePhotos() {
    if (demo || lecture === "en_cours") return;
    setLecture("en_cours");
    try {
      const r = await fetch("/api/admin/atelier/metadonnees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: l.token }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setLecture("repos");
      router.refresh();
    } catch {
      setLecture("erreur");
    }
  }
  /* ── LE FORMAT DES COUVERTURES, MESURÉ (11/09/2026) ────────────────
     Planche à plat (C4 | dos | C1) ou couverture seule ? La question se
     tranche sur les dimensions du fichier, pas sur une déclaration : voir
     `formatVisuel.ts`. Cet encart montre « ce que le client voit » — il doit
     donc mesurer comme lui, sinon les deux écrans se contredisent au moment
     précis où l'atelier vérifie avant de publier.
     L'`Image` détachée partage le cache du document : rien n'est téléchargé
     deux fois. Une signature expirée ou un objet absent ne rend RIEN, et la
     vue reste entière — le repli sûr. */
  const [formatsCouverture, setFormatsCouverture] = useState<Record<string, FormatVisuel>>({});
  const clesCouvertures = (
    fiche.apercu.plats.length ? fiche.apercu.plats : fiche.apercu.plat ? [fiche.apercu.plat] : []
  ).join("\n");
  useEffect(() => {
    if (!clesCouvertures) return;
    let vivant = true;
    const images: HTMLImageElement[] = [];
    for (const src of clesCouvertures.split("\n")) {
      const img = new Image();
      img.onload = () => {
        if (!vivant) return;
        const format = formatDepuisRatio(img.naturalWidth, img.naturalHeight);
        setFormatsCouverture((f) => (f[src] === format ? f : { ...f, [src]: format }));
      };
      img.src = src;
      images.push(img);
    }
    return () => {
      vivant = false;
      for (const img of images) img.onload = null;
    };
  }, [clesCouvertures]);
  const arret = useRef<AbortController | null>(null);

  const l = fiche.ligne;
  const base = demo ? "/admin/atelier/demo" : "/admin/atelier";
  const occupe = lot.phase === "prepare" || lot.phase === "ecrit";

  /* ── T2-5 : le premier dépôt et les AJOUTS ────────────────────────
     Toute photo arrivée après la fin du premier dépôt (l'événement
     `consentements`, cf. donnees.ts) est un ajout : reprise 1b, complément.
     Comparaison lexicographique volontaire — deux ISO 8601 UTC s'ordonnent
     comme des chaînes. */
  const finDepot = fiche.depotInitialJusqua;
  const nouvelles = finDepot
    ? fiche.photos.filter((p) => p.ajouteLe && p.ajouteLe > finDepot)
    : [];
  const premiereNouvelle = nouvelles.length
    ? fiche.photos.findIndex((p) => p.id === nouvelles[0].id)
    : -1;

  /* La loupe ne connaît que ce qui existe, une fois chacun : un visuel
     manquant n'est pas une étape de la visite, et l'objet à plat n'y figure
     qu'une fois même s'il remplit trois cadres. Ses index ne sont donc PAS
     ceux de la grille. */
  const apercuVues = vuesDeLApercu(fiche.apercu, formatsCouverture);
  const apercuAgrandissable: VueLoupe[] = apercuVues
    .filter((v): v is ApercuVue & { src: string } => Boolean(v.src))
    .filter((v, i, tous) => tous.findIndex((a) => a.loupe === v.loupe) === i)
    .map((v) => ({ src: v.src, legende: v.loupe }));

  /**
   * Les liens, refaits à l'instant.
   *
   * Ceux de la page ont été signés au rendu, pour deux heures. La fiche reste
   * ouverte toute la matinée : on ne télécharge JAMAIS avec les liens
   * affichés, sous peine d'écrire quarante fichiers de zéro octet sans que
   * rien ne le signale.
   *
   * En démonstration, les photos sont des images de /public : même origine,
   * aucune signature à refaire, et surtout aucun appel qui toucherait la base.
   */
  async function liensFrais(ids?: string[]): Promise<PhotoLot[]> {
    /* T-128 — le lot suit la grille : « Par date » enfoncé, il se numérote
       par date de prise de vue. La route trie sur le lot COMPLET avant de
       nommer puis de filtrer (T2-5) ; en démo, le même module trie ici. */
    const ordre: OrdreLot = ordreGrille;
    const sansDate: CaleSansDate = caleSansDate;
    if (demo) {
      const tout = ordonnerLot(fiche.photos, ordre, sansDate);
      return ids ? tout.filter((p) => ids.includes(p.id)) : tout;
    }
    const r = await fetch("/api/admin/atelier/lot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      /* T2-5 — `ids` restreint aux nouvelles ; la route calcule les noms
         sur le lot COMPLET avant de filtrer, la numérotation tient. */
      body: JSON.stringify({ token: l.token, ordre, sansDate, ...(ids ? { ids } : {}) }),
    });
    if (!r.ok) throw new Error("Les liens du coffre n'ont pas pu être refaits.");
    const d = (await r.json()) as { photos?: PhotoLot[] };
    if (!d.photos?.length) throw new Error("Le coffre n'a rendu aucune photo.");
    return d.photos;
  }

  function leBrief(): string {
    return composerBrief(matiereDe(fiche), new Date());
  }

  /**
   * Le lot sur le disque (Chrome, Edge).
   *
   * ⚠️ Le sélecteur de dossier s'ouvre AVANT tout `await` : Chrome exige une
   * activation utilisateur fraîche, et un aller-retour réseau la consomme.
   */
  async function telechargerDossier(ids?: string[]) {
    const racine = await choisirDossier();
    if (!racine) return;

    const ctrl = new AbortController();
    arret.current = ctrl;
    setLot({ phase: "prepare" });
    try {
      const photos = await liensFrais(ids);
      const r = await ecrireLot(racine, {
        prenom: l.prenom,
        titre: l.titre,
        token: l.token,
        photos,
        brief: leBrief(),
        ordre: ordreGrille,
        cale: caleSansDate,
        signal: ctrl.signal,
        onProgres: (p) => setLot({ phase: "ecrit", ...p }),
      });
      setLot({ phase: "fini", ...r });
    } catch (err) {
      setLot({ phase: "erreur", message: (err as Error)?.message || "Le téléchargement a échoué." });
    } finally {
      arret.current = null;
    }
  }

  /** Le repli : une liste nue de liens, pour `curl`. */
  async function telechargerListe(ids?: string[]) {
    setLot({ phase: "prepare" });
    try {
      const photos = await liensFrais(ids);
      const fichier = `photos-${l.token.slice(0, 8)}.txt`;
      telechargerTexte(fichier, listeDesLiens(photos));
      setLot({ phase: "repli", fichier });
    } catch (err) {
      setLot({ phase: "erreur", message: (err as Error)?.message || "Le téléchargement a échoué." });
    }
  }

  return (
    <div className="adm-root ate-root ate-fiche">
      {demo ? (
        <div className="ate-demo-bar">
          Mode démonstration — dossier fictif, aucune action ne part en base.{" "}
          <Link href="/admin/atelier">Revenir aux vrais dossiers</Link>
        </div>
      ) : null}

      <BarreAtelier monde="particuliers" collectif={collectif && !demo} nonLus={nonLus} liens={liensParticuliers(Boolean(demo))} />

      <header className="ate-fiche-tete">
        <Link href={base} className="ate-retour">
          ← Tous les dossiers
        </Link>
        <h1 className="ate-h1">{l.titre?.trim() || "Sans titre"}</h1>
        <p className="ate-fiche-sous">
          <span className={`ate-etat ate-etat--${l.etat}`}>
            <span className="ate-etape">{l.etape}</span>
            {l.libelleEtat}
          </span>
          <span className={l.urgence.enRetard ? "ate-delai-val ate-delai-val--retard" : "ate-delai-val"}>
            {l.urgence.libelle}
          </span>
          {l.urgence.promesse ? <span className="ate-faint">{l.urgence.promesse}</span> : null}
          {demo ? null : (
            <a className="ate-lien-page" href={`/numero/${l.token}`} target="_blank" rel="noreferrer">
              Voir sa page ↗
            </a>
          )}
        </p>
      </header>

      {/* Qui s'en occupe, tout en haut : c'est la première chose à savoir
          avant de toucher au dossier, pas une information de bas de page.
          Absent tant que la migration 20260826 n'est pas passée. */}
      {fiche.enChargeAbsent ? null : (
        <EnCharge
          token={l.token}
          enCharge={l.enCharge}
          moi={moi}
          prenoms={PRENOM_COMPTE}
          demo={demo}
        />
      )}

      {/* D'où vient le dossier, pour le cockpit (17/09/2026). Absent tant
          que la migration 20260917 n'est pas passée. */}
      {fiche.origine.absent ? null : <Origine token={l.token} origine={fiche.origine.valeur} demo={demo} />}

      {/* T-113 — archiver, récupérer, supprimer. Archivé : un bandeau à la
          place du panneau d'action, le dossier ne bouge plus. */}
      <Archivage
        token={l.token}
        archiveLe={fiche.archive.le}
        absent={fiche.archive.absent}
        suppression={fiche.archive.suppression}
        nbPhotos={l.nbPhotos}
        demo={demo}
        variante="fiche"
      />

      <Parcours parcours={fiche.parcours} />

      {l.rembourse ? (
        <div className="ate-bandeau ate-bandeau--alerte">
          Ce numéro a été remboursé. Aucun état n&apos;a changé automatiquement — c&apos;est à
          nous de décider ce qu&apos;on en fait.
        </div>
      ) : null}

      {/* ── L'ADRESSE NE REÇOIT PAS ──────────────────────────────────
          Le bandeau le plus important de la fiche, parce que c'est le seul
          problème que RIEN d'autre ne montre. Tant qu'on ne l'écoutait pas,
          une faute de frappe sur l'adresse produisait un dossier parfaitement
          normal à l'écran, et un silence total chez la cliente.

          Il porte le téléphone, quand il y en a un : sans lui, le bandeau
          annonce un problème et laisse chercher la solution ailleurs. Le
          téléphone est obligatoire depuis le 28/08, donc les dossiers récents
          l'ont tous. */}
      {l.emailRebond ? (
        <div className="ate-bandeau ate-bandeau--alerte">
          <b>Cette adresse ne reçoit pas nos mails.</b> Un envoi a définitivement
          rebondi sur {l.email || "cette adresse"}{" "}: cette adresse n&apos;a donc reçu aucun
          de nos messages, et n&apos;en recevra aucun. Le détail est dans le journal,
          en bas de cette fiche.
          {fiche.telephone ? (
            <>
              {" "}
              Son téléphone : <b>{fiche.telephone}</b>.
            </>
          ) : (
            " Pas de téléphone : le transporteur appellerait la maison. Ajoute-le ci-dessous."
          )}
        </div>
      ) : null}

      {/* ── LE DÉPÔT N'EST PAS TERMINÉ ──────────────────────────────
          Le cas qui a coûté cher le 25/08 : 55 photos dans le coffre, un
          dossier en tête de pile « à faire », et personne pour remarquer que
          la cliente n'avait jamais cliqué « Envoyer ». Composer là-dessus,
          c'est utiliser des photos sans le droit d'usage.

          On AVERTIT, on ne bloque pas : un coup de téléphone peut très bien
          justifier d'avancer quand même, et une machine qui refuse sans
          pouvoir écouter finit contournée en SQL. */}
      {l.depot !== "termine" ? (
        <div className="ate-bandeau ate-bandeau--alerte">
          <strong>Le client n&apos;a jamais envoyé son dépôt.</strong>{" "}
          {l.depot === "abandonne"
            ? `Les ${l.nbPhotos} photos sont bien arrivées dans le coffre, mais le droit d'usage n'a pas été donné : il a fermé l'onglet avant le dernier bouton. Ne compose rien tant qu'il n'a pas terminé.`
            : "Le questionnaire est rempli, aucune photo n'a été déposée."}{" "}
          Sa page lui propose de finir en un clic, et la relance part
          automatiquement le lendemain de l&apos;ouverture du dossier.
        </div>
      ) : null}

      {/* ── LE DÉPÔT EST VALIDÉ, MAIS IL EN MANQUE ──────────────────
          Nouveau le 01/09. Le bouton « Envoyer à l'atelier » s'ouvre dès que
          le seuil de photos CONFIRMÉES est atteint, sans attendre la fin des
          transferts. Le reste monte en tâche de fond depuis le navigateur de
          la cliente : si elle ferme l'onglet, ces photos-là ne viendront
          jamais, et personne ne peut les reprendre à sa place.

          Le dossier, lui, est bien à nous : elle a donné le droit d'usage, il
          y a de quoi composer. Ce n'est donc PAS l'alerte du dépôt non
          terminé, et surtout pas un blocage — c'est une information, et la
          seule qui existe. Sans elle, « 42 photos » se lit comme un choix.

          ⚠️ Silencieux quand `photosAttendues` est nul : les dossiers
          antérieurs au 01/09 n'ont jamais porté ce témoin, et un écart
          fabriqué à partir d'une absence ferait crier la fiche pour rien —
          une fiche qui crie pour rien cesse d'être crue. */}
      {l.depot === "termine" &&
      fiche.photosAttendues !== null &&
      fiche.photosAttendues > l.nbPhotos ? (
        <div className="ate-bandeau ate-bandeau--attention">
          <strong>
            Son dépôt s&apos;est interrompu : {l.nbPhotos} photos sur les{" "}
            {fiche.photosAttendues}{" "}qu&apos;il envoyait.
          </strong>{" "}
          Il a bien validé (le droit d&apos;usage est donné, le dossier est à
          nous), puis il a quitté la page avant la fin du transfert. Les{" "}
          {fiche.photosAttendues - l.nbPhotos}{" "}manquantes sont restées sur son
          téléphone et ne reviendront pas toutes seules. Compose avec ce qu&apos;on
          a, ou propose-lui d&apos;en redéposer (« Demander plus de photos »).
        </div>
      ) : null}

      {/* ── UNE ADRESSE HORS ZONE TVA DE L'UNION (01/10/2026) ───────
          Le bandeau le plus grave de cette fiche, et il REMPLACE l'ancien
          voyant outre-mer : « vérifie le coût du port » n'a plus de sens pour
          une destination qu'on ne dessert plus du tout. Les DOM en sont un
          sous-ensemble, donc un dossier réunionnais passe par ici.

          Stripe ne sait pas filtrer sur un code postal : la commande a donc
          été payée, et c'est au remboursement qu'on la rattrape. Le refus
          avant l'imprimeur, lui, est dur (route de transition). */}
      {fiche.adresse?.horsTvaUe ? (
        <div className="ate-bandeau ate-bandeau--alerte">
          Adresse en {fiche.adresse.codePostal}, {fiche.adresse.horsTvaUe}&nbsp;: hors zone TVA de
          l&apos;Union, destination non desservie. À REMBOURSER. L&apos;envoi à l&apos;imprimeur
          est bloqué, ne le force pas.
        </div>
      ) : fiche.adresse?.dom ? (
        <div className="ate-bandeau ate-bandeau--attention">
          Adresse en {fiche.adresse.codePostal}{" "}— département d&apos;outre-mer. Stripe l&apos;a
          traitée comme la France métropolitaine : vérifie le coût du port AVANT de commander
          chez l&apos;imprimeur.
        </div>
      ) : null}

      {/* ── T2-13 : DES RETOUCHES ATTENDENT ─────────────────────────
          L'auto-validation à J+7 est suspendue tant que la maquette n'est
          pas republiée — republier lève la suspension et renvoie M5 avec la
          nouvelle échéance. */}
      {l.etat === "maquette_prete" && fiche.retouchesLe ? (
        <div className="ate-bandeau ate-bandeau--attention">
          <strong>Le client a noté des retouches dans le Canva</strong> le{" "}
          {new Date(fiche.retouchesLe).toLocaleDateString("fr-FR", { day: "2-digit", month: "long" })}.
          L&apos;auto-validation à J+7 est suspendue : relis ses commentaires, corrige, puis
          republie la maquette — M5 repartira avec la nouvelle échéance.
        </div>
      ) : null}

      <div className="ate-colonnes">
        <div className="ate-colonne">
          {fiche.archive.le ? null : <PanneauAction fiche={fiche} demo={demo} />}

          {/* La découpe du PDF Canva, à toute étape (10/12/2026) : rien
              n'est écrit, le fichier découpé repart en téléchargement. */}
          <Decoupe nbPages={l.nbPages} finition={fiche.finition} titre={l.titre ?? ""} />

          {/* Les PDF print-ready déposés, enfin VISIBLES avant d'appuyer sur
              « Envoyer à l'impression ». La carte n'existe que s'il y a au
              moins un fichier au coffre — les labels viennent de la même
              table que les cadres de dépôt (SLOTS_IMPRESSION). */}
          <Impression
            token={l.token}
            fichiers={SLOTS_IMPRESSION.flatMap((s): FichierImpression[] => {
              const cle = fiche.impressionFichiers[s.type];
              return cle
                ? [{ type: s.type, label: s.label, cle, url: fiche.impressionUrls[s.type] }]
                : [];
            })}
            souvenir={fiche.souvenir}
            souvenirEnCours={fiche.souvenirEnCours}
            demo={demo}
          />

          <Carnet
            token={l.token}
            notes={fiche.notes}
            indisponibles={fiche.notesIndisponibles}
            canvaTravail={fiche.canvaTravail}
            moi={moi}
            demo={demo}
          />

          {/* ── la matière première ── */}
          <section className="ate-carte">
            <h2 className="ate-carte-titre">Le moment</h2>
            <dl className="ate-defs">
              <dt>Occasion</dt>
              <dd>{fiche.occasion || "—"}</dd>
              {/* Les mots de couverture facultatifs (03/09) : rien à afficher
                  quand il n'y en a pas — la plupart des dossiers n'en ont pas,
                  deux lignes de tirets diraient qu'il manque quelque chose. */}
              {fiche.sousTitre && (
                <>
                  <dt>Sous-titre (1re de couverture)</dt>
                  <dd>{fiche.sousTitre}</dd>
                </>
              )}
              {fiche.motQuatrieme && (
                <>
                  <dt>Quatrième de couverture</dt>
                  <dd>{fiche.motQuatrieme}</dd>
                </>
              )}
              {/* Le style retenu à l'écran 3 (15/09, T-091). C'est une
                  INDICATION, pas une commande : d'où « souhaite plutôt ».
                  « Aucune préférence » s'affiche AUSSI, contrairement aux deux
                  mots ci-dessus qui se taisent quand ils sont vides — parce
                  qu'ici le silence et le « surprenez-moi » ne veulent pas dire
                  la même chose pour celui qui compose. */}
              {fiche.modeleCouverture && (
                <>
                  <dt>Style</dt>
                  <dd>
                    {fiche.modeleCouverture === MODELE_AUCUN ? (
                      "Aucune préférence — proposition libre"
                    ) : modeleChoisi ? (
                      /* 21/09 — le nom ne suffit pas : « il faut le visuel
                         dans l'admin, pour ne pas avoir à se souvenir de
                         quel magazine il s'agit ». La vignette est CELLE de
                         l'écran 3 (mêmes fichiers, même srcset), petite
                         dans la colonne, et s'ouvre en grand dans la loupe
                         d'un clic, comme l'aperçu plus bas. */
                      <span className="ate-style">
                        <button
                          type="button"
                          className="ate-style-vignette"
                          onClick={() => setStyleOuvert(0)}
                          aria-label={`Agrandir : le style «\u00a0${modeleChoisi.nom}\u00a0»`}
                        >
                          <img
                            src={modeleSrc(modeleChoisi)}
                            srcSet={modeleSrcSet(modeleChoisi)}
                            sizes="72px"
                            width={336}
                            height={475}
                            alt={`Couverture « ${modeleChoisi.titreOrigine} », style ${modeleChoisi.tag.toLowerCase()}`}
                            loading="lazy"
                            decoding="async"
                          />
                        </button>
                        <span className="ate-style-texte">
                          {`Souhaite plutôt «\u00a0${modeleChoisi.nom}\u00a0»`}
                          <span className="ate-faint">{modeleChoisi.tag}</span>
                        </span>
                      </span>
                    ) : (
                      /* Un id que coverModels ne connaît plus (modèle retiré,
                         ligne reprise en SQL) reste VISIBLE tel quel plutôt
                         que de disparaître derrière un libellé absent. */
                      `Souhaite plutôt « ${fiche.modeleCouverture} »`
                    )}
                  </dd>
                </>
              )}
            </dl>
            <p className="ate-histoire">{fiche.histoire || "Le client n'a rien écrit."}</p>
          </section>

          <section className="ate-carte">
            <div className="ate-carte-tete">
              <h2 className="ate-carte-titre">
                Les photos <span className="ate-compte">{fiche.photos.length}</span>
              </h2>
              {fiche.photos.length && !fiche.photosSupprimeesLe ? (
                <div className="ate-carte-outils">
                  {/* T-123 — l'ordre du temps, quand au moins une photo est
                      datée. Un état d'écran : rien n'est écrit. */}
                  {nbDatees > 0 ? (
                    <button
                      className="adm-btn adm-btn--ghost"
                      type="button"
                      aria-pressed={parDate}
                      onClick={() => basculerOrdre("date")}
                      title={parDate ? "Revenir à l'ordre du dépôt : la grille et les noms du lot le suivent" : "Trier la grille par date de prise de vue : le lot téléchargé se numérote dans cet ordre"}
                    >
                      Par date
                    </button>
                  ) : null}
                  {/* T-130 — par lieu : un groupe par SÉJOUR, dans l'ordre
                      du temps (un nouveau à chaque changement de ville, sinon
                      de pays), « Sans date » en dernier, dans l'ordre du dépôt. */}
                  {lieux.length > 0 ? (
                    <button
                      className="adm-btn adm-btn--ghost"
                      type="button"
                      aria-pressed={ordreGrille === "lieu"}
                      onClick={() => basculerOrdre("lieu")}
                      title={ordreGrille === "lieu" ? "Revenir à l'ordre du dépôt : la grille et les noms du lot le suivent" : "Grouper la grille par séjour, dans l'ordre du temps : le lot téléchargé se numérote dans cet ordre"}
                    >
                      Par lieu
                    </button>
                  ) : null}
                  {/* T-131 — hors de l'ordre du dépôt, les sans date ferment
                      la grille ; enfoncé, chacune se cale près de la photo
                      déposée juste avant elle. Le lot suit. */}
                  {ordreGrille !== "depot" && nbSansDate > 0 && nbDatees > 0 ? (
                    <button
                      className="adm-btn adm-btn--ghost"
                      type="button"
                      aria-pressed={caleSansDate === "voisines"}
                      onClick={() => setCaleSansDate((v) => (v === "voisines" ? "queue" : "voisines"))}
                      title={
                        caleSansDate === "voisines"
                          ? "Remettre les photos sans date en fin de grille"
                          : `Caler chaque photo sans date juste après la photo déposée avant elle, pour retrouver ses voisines : le lot téléchargé suit (${nbSansDate} sans date)`
                      }
                    >
                      Sans date : voisines
                    </button>
                  ) : null}
                  {aLire && !demo ? (
                    <button
                      className="adm-btn adm-btn--ghost"
                      type="button"
                      disabled={lecture === "en_cours"}
                      onClick={lirePhotos}
                      title="Lire la date, le lieu, l'appareil et les dimensions dans les fichiers du coffre"
                    >
                      {lecture === "en_cours" ? "Lecture…" : lecture === "erreur" ? "Relire les photos" : "Lire les photos"}
                    </button>
                  ) : null}
                  <button
                    className="adm-btn adm-btn--ghost"
                    type="button"
                    onClick={() => telechargerTexte(NOM_BRIEF, leBrief())}
                    title="L'occasion, son histoire et le carnet, en un fichier texte"
                  >
                    Le brief
                  </button>
                  {/* T-125 — choisir ce qui part : doublons et captures
                      écartés d'office, chaque vignette se garde ou s'écarte. */}
                  <button
                    className="adm-btn adm-btn--ghost"
                    type="button"
                    aria-pressed={choix}
                    disabled={occupe}
                    onClick={() => (choix ? setChoix(false) : entrerChoix())}
                    title={
                      choix
                        ? "Reprendre le lot entier"
                        : "Choisir ce qui part dans le lot : doublons et captures d'écran écartés d'office, chaque vignette se garde ou s'écarte d'un clic"
                    }
                  >
                    {choix ? "Annuler le choix" : "Choisir"}
                  </button>
                  {/* T2-5 — après un ajout, on ne veut souvent QUE les
                      nouvelles : même mécanique, filtrée, et la numérotation
                      reste celle du lot complet (la route y veille). En
                      choix, les écartées en sortent aussi. */}
                  {nouvelles.length > 0 && nouvelles.length < fiche.photos.length ? (
                    <button
                      className="adm-btn adm-btn--ghost"
                      type="button"
                      disabled={occupe || nouvelles.every((p) => choix && ecartees.has(p.id))}
                      onClick={() => {
                        const ids = idsGardes(nouvelles) ?? nouvelles.map((p) => p.id);
                        if (ecritDirect) telechargerDossier(ids);
                        else telechargerListe(ids);
                      }}
                    >
                      Les {choix ? nouvelles.filter((p) => !ecartees.has(p.id)).length : nouvelles.length} nouvelles
                    </button>
                  ) : null}
                  <button
                    className="adm-btn"
                    type="button"
                    disabled={occupe || gardees.length === 0}
                    onClick={() => {
                      const ids = idsGardes(fiche.photos);
                      if (ecritDirect) telechargerDossier(ids);
                      else telechargerListe(ids);
                    }}
                  >
                    {choix && ecartees.size
                      ? `${ecritDirect ? "Télécharger" : "Les liens des"} ${gardees.length} gardée${gardees.length > 1 ? "s" : ""}`
                      : ecritDirect
                        ? "Télécharger le lot"
                        : "Télécharger les liens"}
                  </button>
                  {/* L'outil interne de mise en page (brief §2), en lecture
                      seule. Pas en démo : les jetons de la démo n'existent pas. */}
                  {demo ? null : (
                    <Link
                      className="adm-btn adm-btn--ghost"
                      href={`/admin/atelier/mise-en-page/${l.token}`}
                      title="Ouvrir ce dossier dans l'outil de mise en page"
                    >
                      Mettre en page
                    </Link>
                  )}
                </div>
              ) : null}
            </div>

            {/* T-125 — la ligne du choix : le compte, et les deux gestes de
                masse. Ce qui a été écarté d'office se remet d'un clic. */}
            {choix ? (
              <p className="ate-carte-sous ate-photos-choix" role="status" aria-live="polite">
                <span>
                  {`${gardees.length} gardée${gardees.length > 1 ? "s" : ""}, ${ecartees.size} écartée${ecartees.size > 1 ? "s" : ""}. Clique une vignette pour la garder ou l'écarter.`}
                </span>
                <button
                  type="button"
                  className="ate-photos-choix-btn"
                  disabled={ecartees.size === 0}
                  onClick={() => setEcartees(new Set())}
                >
                  Tout garder
                </button>
                {ecarteesDOffice.length ? (
                  <button
                    type="button"
                    className="ate-photos-choix-btn"
                    onClick={() => setEcartees(new Set(ecarteesDOffice))}
                  >
                    {`Écarter les doublons et captures (${ecarteesDOffice.length})`}
                  </button>
                ) : null}
              </p>
            ) : null}

            {lot.phase !== "repos" ? (
              <div className={`ate-lot ate-lot--${lot.phase}`} role="status" aria-live="polite">
                {lot.phase === "prepare" ? <p>Préparation des liens...</p> : null}

                {lot.phase === "ecrit" ? (
                  <>
                    <div className="ate-lot-barre">
                      <span
                        className="ate-lot-jauge"
                        style={{ width: `${Math.round((lot.faites / Math.max(1, lot.total)) * 100)}%` }}
                      />
                    </div>
                    <p>
                      {`${lot.faites} / ${lot.total} photos écrites. En cours : ${lot.enCours}`}
                      <button
                        type="button"
                        className="ate-lot-arret"
                        onClick={() => arret.current?.abort()}
                      >
                        Arrêter
                      </button>
                    </p>
                  </>
                ) : null}

                {lot.phase === "fini" ? (
                  <p>
                    {lot.interrompu
                      ? `Arrêté. ${lot.ecrites} photos écrites dans « ${lot.dossier} ».`
                      : `${lot.ecrites} photos et le brief écrits dans « ${lot.dossier} ».`}
                    {lot.ratees.length ? (
                      <span className="ate-lot-ratees">
                        {` ${lot.ratees.length} n'ont pas pu être écrites : ${lot.ratees.join(", ")}. Relance le téléchargement, elles seules manqueront.`}
                      </span>
                    ) : null}
                  </p>
                ) : null}

                {/* Le repli. La commande vit ICI et non dans le fichier : une
                    ligne de commentaire dans le .txt le rendait inconsommable
                    par xargs, qui passait le dièse à curl comme une adresse. */}
                {lot.phase === "repli" ? (
                  <p>
                    {`${lot.fichier} téléchargé. Dans un dossier vide, ouvre le Terminal et colle :`}
                    <code className="ate-lot-cmd">{`${COMMANDE_REPLI} ~/Downloads/${lot.fichier}`}</code>
                    <span className="ate-faint">
                      Les noms de fichiers sont les mêmes que par le dossier. Les liens valent deux
                      heures.
                    </span>
                  </p>
                ) : null}

                {lot.phase === "erreur" ? <p className="ate-lot-ratees">{lot.message}</p> : null}
              </div>
            ) : null}

            {/* T-123 — ce que le lot sait de lui-même, en une ligne, avant
                d'ouvrir quoi que ce soit. Vide tant que rien n'a été lu. */}
            {resumePhotos ? <p className="ate-carte-sous ate-photos-resume">{resumePhotos}</p> : null}
            {/* ── T-156 : CE LOT EXISTE DANS UN AUTRE DOSSIER ──────────────
                Le 06/10, 92 photos d'une cliente sont arrivées, au fichier
                près, dans le dossier d'une autre, et rien ne l'a dit : on
                l'a su en enquêtant. L'enrichissement compare maintenant
                chaque lot aux autres dossiers (même poids, même empreinte)
                et journalise ; ici, l'autre dossier est NOMMÉ, avec son lien.
                Une REMARQUE, jamais un refus : deux invités d'un même
                mariage se partagent les mêmes photos. */}
            {fiche.doublonsAilleurs.length ? (
              <div className="ate-bandeau ate-bandeau--attention ate-photos-ailleurs" role="note">
                {fiche.doublonsAilleurs.map((d) => {
                  const nom = d.titre ? `« ${d.titre} »${d.prenom ? ` de ${d.prenom}` : ""}` : d.prenom ?? "sans titre";
                  return (
                    <p key={d.numeroId}>
                      <strong>
                        {d.photos === 1
                          ? "1 photo de ce dossier est identique, au fichier près, à une photo du dossier "
                          : `${d.photos} photos de ce dossier sont identiques, au fichier près, à celles du dossier `}
                        {d.token ? <Link href={`${base}/${d.token}`}>{nom}</Link> : `${nom}, supprimé depuis`}
                      </strong>{" "}
                      (remarqué le {new Date(d.le).toLocaleDateString("fr-FR", { day: "2-digit", month: "long" })}).
                    </p>
                  );
                })}
                <p>
                  Une remarque, pas un refus : deux invités d&apos;un même événement partagent souvent
                  des photos. Un lot entier venu d&apos;un autre client, en revanche, se vérifie avant
                  de composer.
                </p>
              </div>
            ) : null}
            {lecture === "erreur" ? (
              <p className="ate-carte-sous ate-photos-resume">
                La lecture a échoué. Si la migration 20260921 n&apos;est pas passée, c&apos;est attendu.
              </p>
            ) : null}

            {fiche.photosSupprimeesLe ? (
              /* T-203 — les photos sont parties du coffre : une ligne, pas des vignettes cassées. */
              <p className="ate-faint">
                Photos effacées le{" "}
                {new Date(fiche.photosSupprimeesLe).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}{" "}
                ({RETENTION_LIVRE_JOURS} jours après la livraison)
              </p>
            ) : fiche.photos.length === 0 ? (
              <p className="ate-faint">Aucune photo déposée.</p>
            ) : (
              <div className="ate-photos">
                {affichees.slice(0, visibles).map((p, i) => {
                  const remarques = remarquesDe(p, p.doublonDe).filter((r) => r !== "sans_date");
                  const ecartee = choix && ecartees.has(p.id);
                  const classes = `ate-photo${remarques.length ? ` ate-photo--${remarques[0]}` : ""}${choix ? " ate-photo--choix" : ""}${ecartee ? " ate-photo--ecartee" : ""}`;
                  const interieur = (
                    <>
                      {/* D7 — la vignette de 320 px si elle existe, l'original
                          sinon (dossiers antérieurs au 30/08, photos que le
                          navigateur n'a pas su décoder). Le lien du cadre,
                          lui, pointe TOUJOURS l'original : on clique pour voir
                          la photo, pas son timbre-poste. */}
                      {p.urlVignette ?? p.url ? (
                        <img
                          src={(p.urlVignette ?? p.url) as string}
                          alt=""
                          width="84"
                          height="84"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span className="ate-photo-vide">?</span>
                      )}
                      {/* T-123 — la remarque sur la vignette : doublon, capture
                          d'écran, très sombre ou très claire. Une REMARQUE, pas
                          une exclusion : l'atelier juge. */}
                      {remarques.length ? (
                        <span className="ate-photo-remarque">{LIBELLE_REMARQUE[remarques[0]]}</span>
                      ) : null}
                      {/* T-129 — le jour sur CHAQUE vignette datée, quel que
                          soit l'ordre : c'est le repère de l'éditeur pendant
                          la mise en page. La même forme que dans le nom du
                          fichier (« 11 juil 2026 »), pour retrouver la photo
                          dans le dossier sans hésiter. T-132 : le lieu dessous. */}
                      {p.priseLe || p.lieuVille || p.lieuPays ? (
                        <span className="ate-photo-jour">
                          {p.priseLe ? <span>{jourCourt(p.priseLe)}</span> : null}
                          {/* T-132 — le lieu sous le jour (la ville, sinon le
                              pays) : dans l'ordre du dépôt, la grille se lit
                              seule, sans survol ni bouton. */}
                          {p.lieuVille || p.lieuPays ? (
                            <span className="ate-photo-lieu">{p.lieuVille ?? p.lieuPays}</span>
                          ) : null}
                        </span>
                      ) : null}
                      {choix ? (
                        <span className="ate-photo-coche" aria-hidden="true">
                          {ecartee ? "✕" : "✓"}
                        </span>
                      ) : null}
                    </>
                  );
                  return (
                  <Fragment key={p.id}>
                    {/* T2-5 — le filet qui sépare le premier dépôt des
                        ajouts. Grille triée par ordre de dépôt : les ajouts
                        arrivent après, un seul filet suffit. Par date, les
                        ajouts se mêlent au reste : pas de filet. */}
                    {ordreGrille === "depot" && i === premiereNouvelle && i > 0 && p.ajouteLe ? (
                      <span className="ate-photos-filet">
                        Ajoutées le{" "}
                        {new Date(p.ajouteLe).toLocaleDateString("fr-FR", { day: "2-digit", month: "long" })}
                      </span>
                    ) : null}
                    {teteDeGroupe?.has(p.id) ? (
                      <span className="ate-photos-lieu">
                        {teteDeGroupe.get(p.id)!.libelle}
                        <span className="ate-compte">{teteDeGroupe.get(p.id)!.photos.length}</span>
                        {teteDeGroupe.get(p.id)!.premier ? (
                          <span className="ate-photos-lieu-quand">
                            {periodeEnClair(teteDeGroupe.get(p.id)!.premier as string, teteDeGroupe.get(p.id)!.dernier as string)}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                    {/* T-125 — en choix, la vignette est un BOUTON qui bascule
                        la photo dans ou hors du lot ; hors choix, le lien vers
                        l'original, comme toujours. */}
                    {choix ? (
                      <button
                        type="button"
                        className={classes}
                        aria-pressed={!ecartee}
                        onClick={() => basculer(p.id)}
                        title={`${ecartee ? "Écartée du lot, cliquer pour la garder" : "Dans le lot, cliquer pour l'écarter"} · ${titreVignette(p, poids(p.taille))}`}
                      >
                        {interieur}
                      </button>
                    ) : (
                      <a
                        className={classes}
                        href={p.url ?? "#"}
                        target="_blank"
                        rel="noreferrer"
                        title={titreVignette(p, poids(p.taille))}
                      >
                        {interieur}
                      </a>
                    )}
                  </Fragment>
                  );
                })}
              </div>
            )}

            {fiche.photos.length > VIGNETTES_VISIBLES && !fiche.photosSupprimeesLe ? (
              <button
                type="button"
                className="ate-photos-plus"
                onClick={() =>
                  setVisibles((n) =>
                    n >= fiche.photos.length ? VIGNETTES_VISIBLES : n + TRANCHE_PHOTOS,
                  )
                }
              >
                {visibles >= fiche.photos.length
                  ? "Replier"
                  : `Voir ${Math.min(TRANCHE_PHOTOS, fiche.photos.length - visibles)} de plus` +
                    ` (${fiche.photos.length - visibles} restantes)`}
              </button>
            ) : null}
          </section>

          {apercuAgrandissable.length ? (
            <section className="ate-carte">
              <h2 className="ate-carte-titre">L&apos;aperçu publié</h2>
              <p className="ate-carte-sous">
                Ce que le client voit sur sa page, dans le même ordre et avec les mêmes mots.
              </p>
              {/* ── SA RÉPONSE SUR LA COUVERTURE (11/09/2026, revue le
                  même jour) ──────────────────────────────────────────────
                  Elle vivait dans le journal, donc en bas de page, entre une
                  trentaine de lignes : personne ne la lisait AU MOMENT de
                  composer. Elle s'est dite ici, en gris, sur une ligne qui
                  ressemblait à une note de bas de page. Mathias : « nous, on
                  reçoit la demande où ? » Elle est maintenant un ENCART, avec
                  sa date : « Couverture choisie par le client : 2 ».
                  ⚠️ TROIS ÉTATS, PAS DEUX. « Pas encore de choix » est écrit
                  en toutes lettres, parce que l'absence de réponse est une
                  information (le client regarde peut-être encore) et qu'un
                  bloc vide se lit comme un bug. Mais aucune couverture n'est
                  désignée dans ce cas : faire passer la proposition par
                  défaut pour son choix, c'est composer sur un malentendu. */}
              <p
                className={
                  fiche.choixCouverture ? "ate-choix ate-choix--dit" : "ate-choix"
                }
              >
                <strong>
                  {fiche.choixCouverture === null
                    ? "Pas encore de choix de couverture"
                    : "indifferent" in fiche.choixCouverture
                      ? "Le client nous laisse choisir"
                      : `Couverture choisie par le client : ${fiche.choixCouverture.rang + 1}`}
                </strong>
                {fiche.choixCouverture === null ? (
                  <span className="ate-faint">
                    Il n’a rien dit. La couverture 1 reste la proposition de l’atelier,
                    pas sa réponse.
                  </span>
                ) : (
                  <span className="ate-faint">Le {fmt(fiche.choixCouvertureLe)}</span>
                )}
              </p>
              <div className="ate-apercu">
                {apercuVues.map(({ cle, src, legende, loupe, decoupe, cadrage }) => {
                  const rang = apercuAgrandissable.findIndex((v) => v.legende === loupe);
                  return (
                    <figure key={cle} className="ate-apercu-item">
                      {src ? (
                        <button
                          type="button"
                          className={
                            decoupe
                              ? `ate-apercu-clic ate-apercu-decoupe ate-apercu-decoupe--${decoupe}`
                              : "ate-apercu-clic"
                          }
                          onClick={() => setApercuOuvert(rang)}
                          aria-label={`Agrandir : ${legende}`}
                        >
                          {/* T-090 (rouvert 07/09) — le cadrage réglé par
                              l'atelier doit se voir ICI aussi : sinon ce récap
                              annonce « ce que le client voit » et ment dès
                              qu'une coupe est ajustée. */}
                          <img src={src} alt={legende} style={cadrage ? { objectPosition: cadrage } : undefined} />
                        </button>
                      ) : (
                        <span className="ate-photo-vide">manquant</span>
                      )}
                      <figcaption>{legende}</figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          ) : null}

          <Loupe
            vues={apercuAgrandissable}
            index={apercuOuvert}
            onIndex={setApercuOuvert}
            onFermer={() => setApercuOuvert(null)}
          />
          {modeleChoisi ? (
            <Loupe
              vues={[{
                src: modeleSrcGrand(modeleChoisi),
                legende: `Le style souhaité : «\u00a0${modeleChoisi.nom}\u00a0» (${modeleChoisi.tag})`,
              }]}
              index={styleOuvert}
              onIndex={setStyleOuvert}
              onFermer={() => setStyleOuvert(null)}
            />
          ) : null}
        </div>

        <div className="ate-colonne ate-colonne--cote">
          {/* ── la cliente ── */}
          <section className="ate-carte">
            <h2 className="ate-carte-titre">{l.prenom || "Le client"}</h2>
            <dl className="ate-defs">
              <dt>Email</dt>
              <dd className="ate-mono">{l.email || "—"}</dd>
              <dt>Téléphone</dt>
              <dd>
                <ChampTelephone token={l.token} telephone={fiche.telephone} demo={demo} />
              </dd>
              <dt>Dossier ouvert</dt>
              <dd>{fmt(l.createdAt)}</dd>
              {fiche.client.totalPaye > 0 ? (
                <>
                  <dt>Total réglé</dt>
                  <dd>
                    <strong>{fiche.client.totalPaye}&nbsp;€</strong>
                  </dd>
                </>
              ) : null}
            </dl>

            {fiche.client.autres.length ? (
              <>
                <h3 className="ate-sous-titre">Ses autres numéros</h3>
                <ul className="ate-autres">
                  {fiche.client.autres.map((a) => (
                    <li key={a.token}>
                      <Link href={`${base}/${a.token}`}>{a.titre?.trim() || "Sans titre"}</Link>
                      <span className="ate-faint">
                        {a.libelleEtat}
                        {a.euros ? ` · ${a.euros} €` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            {/* Lecture seule de la prévente. Raison unique : CGV v3.0 art. 5 bis. */}
            {fiche.client.prevente ? (
              <div className="ate-prevente">
                <h3 className="ate-sous-titre">Prévente</h3>
                {fiche.client.prevente.numeroFondateur ? (
                  fiche.client.prevente.creditConsommeLe ? (
                    /* Le miroir 20260905 : le crédit est DÉPENSÉ. Le statut
                       fondateur, lui, ne bouge jamais — c'est voulu
                       (segmentation de campagnes). Plus rien à frapper :
                       le bouton du code disparaît avec sa raison d'être. */
                    <p className="ate-credit">
                      Fondateur nº{fiche.client.prevente.numeroFondateur} —{" "}
                      <strong>crédit de 30 € consommé</strong> le{" "}
                      {new Date(fiche.client.prevente.creditConsommeLe).toLocaleDateString(
                        "fr-FR",
                        { day: "numeric", month: "long", year: "numeric" },
                      )}
                      {fiche.client.prevente.creditCode
                        ? ` (code ${fiche.client.prevente.creditCode})`
                        : ""}
                      . Le statut fondateur reste acquis.
                    </p>
                  ) : (
                    <>
                      <p className="ate-credit">
                        Fondateur nº{fiche.client.prevente.numeroFondateur} —{" "}
                        <strong>30 € de crédit</strong> à imputer (CGV art. 5 bis), code Stripe
                        nominatif à usage unique.
                      </p>
                      <CodeFondatrice
                        token={l.token}
                        existant={fiche.codeFondatrice}
                        demo={demo}
                      />
                    </>
                  )
                ) : (
                  <p className="ate-faint">
                    Inscrit en prévente ({fiche.client.prevente.status ?? "—"}), sans place de
                    fondateur.
                  </p>
                )}
                {fiche.client.prevente.rattache ? (
                  /* La ligne de prévente n'a PAS été trouvée par l'email du
                     dossier : quelqu'un l'a désignée. Sans cette phrase, la
                     remise de 30 € posée sur un dossier dont l'adresse ne dit
                     rien resterait inexplicable. */
                  <p className="ate-faint">
                    Fondateur nº{fiche.client.prevente.numeroFondateur}, rattaché à la main
                    {fiche.client.prevente.rattachePar
                      ? ` par ${fiche.client.prevente.rattachePar}`
                      : ""}
                    {fiche.client.prevente.rattacheLe
                      ? ` le ${new Date(fiche.client.prevente.rattacheLe).toLocaleDateString(
                          "fr-FR",
                          { day: "numeric", month: "long", year: "numeric" },
                        )}`
                      : ""}
                    . Son email de composition n&apos;est pas celui de sa prévente.
                  </p>
                ) : null}
                {fiche.client.prevente.estAmbassadeur ? (
                  <p className="ate-faint">
                    Ambassadeur · {fiche.client.prevente.pagesCredits} pages de parrainage acquises.
                  </p>
                ) : null}
              </div>
            ) : (
              /* Personne en prévente sous cet email : c'est ici, et nulle part
                 ailleurs, qu'un fondateur qui a composé sous une autre adresse
                 peut être rattaché à son droit. */
              <RattacherFondateur token={l.token} demo={demo} />
            )}
          </section>

          {/* ── ce qui engage ── */}
          <section className="ate-carte">
            <h2 className="ate-carte-titre">Accords et paiement</h2>
            <ul className="ate-accords">
              <li className={fiche.consentPhotos ? "ate-oui" : "ate-non"}>
                Droit d&apos;usage des photos
              </li>
              <li className={fiche.consentCommunication ? "ate-oui" : "ate-non"}>
                Droit de montrer des extraits
                {!fiche.consentCommunication ? (
                  <span className="ate-faint"> — ne rien publier de ce numéro</span>
                ) : null}
              </li>
              <li className={fiche.cgvOk ? "ate-oui" : "ate-non"}>
                CGV {fiche.cgvOkAt ? <span className="ate-faint">{fmt(fiche.cgvOkAt)}</span> : null}
              </li>
              <li className={fiche.renonciation ? "ate-oui" : "ate-non"}>
                Fabrication immédiate{" "}
                {fiche.renonciationAt ? <span className="ate-faint">{fmt(fiche.renonciationAt)}</span> : null}
              </li>
            </ul>

            {/* ── LIVRAISON ──
                DEUX SOURCES, ET ELLES N'ARRIVENT PAS AU MÊME MOMENT.
                Le PAYS est déclaré par le client dès l'écran 4 (lot 3,
                10/09/2026) : il est là bien avant le paiement, et c'est lui
                qui décide du devis de port. L'ADRESSE complète, elle, vient
                de Stripe et n'existe qu'après le paiement.
                Le bloc s'affiche donc dès qu'on a l'un OU l'autre : avant, il
                restait muet jusqu'au paiement, et l'atelier ne pouvait pas
                voir la destination au moment où il publie l'aperçu. */}
            {fiche.paysLivraison || fiche.adresse ? (
              <>
                <h3 className="ate-sous-titre">Livraison</h3>
                {fiche.paysLivraison || fiche.livraisonCentimes !== null ? (
                  <dl className="ate-defs">
                    {fiche.paysLivraison ? (
                      <>
                        <dt>Pays déclaré</dt>
                        <dd>
                          {libellePays(fiche.paysLivraison)}{" "}
                          <span className="ate-faint">annoncé à l&apos;écran 4</span>
                        </dd>
                      </>
                    ) : null}
                    {/* ── LE PORT GELÉ AU DEVIS (lot 6, 10/09/2026) ──
                        Le montant TTC facturé au client, et le service qui a
                        été chiffré. C'est ce niveau-là que la commande
                        d'impression reprendra : l'afficher ici est le seul
                        moyen de voir, avant de commander, qu'on achètera bien
                        ce qu'on a vendu. Absent = pas encore devisé, et le
                        checkout refusera le paiement. */}
                    {/* ── LES EXEMPLAIRES (15/09/2026) ──
                        Le nombre que le client a choisi sur son bon de
                        commande : c'est `count` chez Cloudprinter. Un seul
                        exemplaire ne se dit pas (c'est le cas normal) ; deux
                        ou plus se lisent AVANT de lancer l'impression. */}
                    {fiche.quantite > 1 ? (
                      <>
                        <dt>Exemplaires</dt>
                        <dd>
                          {fiche.quantite}{" "}
                          <span className="ate-faint">choisis par le client, un seul colis</span>
                        </dd>
                      </>
                    ) : null}
                    {fiche.livraisonCentimes !== null ? (
                      <>
                        <dt>Livraison</dt>
                        <dd>
                          {formaterCentimesAdmin(fiche.livraisonCentimes)}
                          {fiche.paysLivraison || fiche.livraisonNiveau ? (
                            <span className="ate-faint">
                              {" "}
                              (
                              {[
                                fiche.paysLivraison ? libellePays(fiche.paysLivraison) : "",
                                fiche.livraisonNiveau ?? "",
                              ]
                                .filter(Boolean)
                                .join(", ")}
                              )
                            </span>
                          ) : null}
                        </dd>
                      </>
                    ) : null}
                  </dl>
                ) : null}
                {fiche.adresse ? (
                  <address className="ate-adresse">
                    {fiche.adresse.nom ? <>{fiche.adresse.nom}<br /></> : null}
                    {fiche.adresse.ligne1}
                    {fiche.adresse.ligne2 ? <><br />{fiche.adresse.ligne2}</> : null}
                    <br />
                    {fiche.adresse.codePostal} {fiche.adresse.ville}
                    <br />
                    {fiche.adresse.pays}
                  </address>
                ) : null}
              </>
            ) : null}

            {/* ── le colis ──
                Rempli tout seul par le webhook Cloudprinter (ItemShipped) :
                le transporteur, le lien de suivi, et le NUMÉRO de suivi qui
                se recopie. Affiché ici, à côté de l'adresse : c'est la même
                question — où va ce colis, et où en est-il ? */}
            {fiche.transporteur || fiche.trackingUrl || fiche.trackingCode ? (
              <>
                <h3 className="ate-sous-titre">Le colis</h3>
                <dl className="ate-defs">
                  <dt>Transporteur</dt>
                  <dd>{fiche.transporteur || "—"}</dd>
                  {fiche.trackingCode ? (
                    <>
                      <dt>Numéro de suivi</dt>
                      <dd className="ate-mono">{fiche.trackingCode}</dd>
                    </>
                  ) : null}
                  {fiche.trackingUrl ? (
                    <>
                      <dt>Suivi</dt>
                      <dd>
                        <a href={fiche.trackingUrl} target="_blank" rel="noreferrer">
                          Suivre le colis ↗
                        </a>
                      </dd>
                    </>
                  ) : null}
                </dl>
                {fiche.cloudprinterOrderId && !fiche.trackingUrl && fiche.trackingCode ? (
                  <p className="ate-faint">
                    Pas de lien de suivi pour ce transporteur : c&apos;est le numéro qui part chez
                    le client, sur sa page.
                  </p>
                ) : null}
              </>
            ) : null}

            {fiche.stripePaymentIntent ? (
              <p className="ate-mono ate-faint ate-pi">{fiche.stripePaymentIntent}</p>
            ) : null}

            {fiche.canvaUrl ? (
              <p className="ate-canva-partage">
                <a href={fiche.canvaUrl} target="_blank" rel="noreferrer">
                  Canva partagé ↗
                </a>
                <span className="ate-faint"> — celui qu&apos;il a reçu, en commentaire</span>
              </p>
            ) : null}
          </section>

          {/* ── les preuves ── */}
          <section className="ate-carte">
            <h2 className="ate-carte-titre">Mails partis</h2>
            {fiche.mails.length === 0 ? (
              <p className="ate-faint">Aucun mail pour l&apos;instant.</p>
            ) : (
              <ul className="ate-mails">
                {fiche.mails.map((m) => (
                  <li key={m.code}>
                    <strong>{m.code}</strong>
                    <span className="ate-faint">{fmt(m.envoyeLe)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ate-carte">
            <h2 className="ate-carte-titre">Ce qui s&apos;est passé</h2>
            <ul className="ate-journal">
              {fiche.evenements.map((e) => (
                <Evenement key={e.id} e={e} />
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
