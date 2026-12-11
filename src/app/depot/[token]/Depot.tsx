"use client";

/* Le dépôt d'un participant (PRD §5.1, planches 6, 7 et 8 du 20/10) : d'abord
   sur téléphone.

   ══════════════════════════════════════════════════════════════════════════
   LE PARCOURS (contrat `docs/produit/collectif/CONTRAT-PERSONNES-CORBEILLE.md`)

   1. Se présenter (planche 6) : l'ADRESSE d'abord. Dès qu'elle est complète,
      la page demande au serveur s'il la connaît (`depot/participant`, action
      `presenter`, sans nom : rien n'est écrit pour une adresse inconnue).
      Connue : « Content de te revoir, Léa » (8B), et ce téléphone parle pour
      elle ; inconnue : prénom ET nom, et la personne n'est créée qu'au choix
      des photos, AVANT l'envoi (le serveur rattache la photo à la personne du
      téléphone : présenter d'abord, envoyer ensuite).
   2. L'accord, puis « Choisir mes photos ». Puis l'album du lien (planche 7) :
      « Mes photos » s'ouvre, chaque photo y avance, la barre du bas compte ce
      qui ARRIVE (`Album.tsx`).
   3. Le même téléphone qui revient (8A) s'ouvre sur l'album s'il a déjà
      accepté le texte d'aujourd'hui (`accordAJour`) ; sinon la carte le
      reconnaît et redemande l'accord. « Ce n'est pas toi ? » ouvre la saisie
      d'une autre adresse SANS rien oublier côté serveur (28/10) : « Retour » remet la personne
      d'avant, l'appareil ne change qu'à la présentation d'une autre adresse.

   ⚠️ L'adresse n'est PAS vérifiée : une personne retrouvée ne montre que son
   PRÉNOM (jamais son nom de famille) ; le nom complet ne s'affiche que s'il
   vient d'être tapé ici. La phrase sous le champ dit à quoi elle sert, et à
   rien d'autre.

   ⚠️ Le texte de l'accord est un texte LÉGAL : il vient de `texteAccord`
   (accord.ts), jamais écrit ici. Sa VERSION est `VERSION_ACCORD` : cocher la
   donne au moteur, qui l'envoie avec chaque photo ; le serveur refuse un
   participant sans elle et l'enregistre horodatée (T-184). L'accord est
   redemandé sur chaque nouveau téléphone.

   SANS LA MIGRATION 20261023 (`personnes` faux, ou la présentation qui répond
   503 `migration_personnes_absente`) : la règle d'avant, sans adresse. Le nom
   se GARDE sur le téléphone (T-180, propre à ce lien depuis T-198) et ne se
   CHANGE plus une fois des photos choisies (participant.ts) ; le serveur fait
   foi (`nomConnu`, lu par le cookie de l'appareil). L'album reste lisible,
   rien ne s'y supprime.
   ⚠️ Aucune promesse que l'écran ne tient pas : l'envoi ne continue pas page
   fermée (iOS surtout), on le dit.

   Retours de Mathias du 21/10 : la carte « Content de vous revoir » dit ce qui
   est sur CE lien et ce qui reste (`phraseRetour` : « 2 photos déjà sur
   « Bateau 1 ». Vous pouvez encore en envoyer 3. »), plus le total de
   l'édition ; « cet appareil » partout (un ordinateur n'est pas un
   téléphone) ; un 404 de la présentation (le lien régénéré ou supprimé
   pendant que la page est ouverte) fait basculer toute la page sur « Ce lien
   ne fonctionne plus » (`CarteLienMort`).
   ══════════════════════════════════════════════════════════════════════════ */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { texteAccord, VERSION_ACCORD } from "@/lib/collectif/accord";
import { TAILLE_PAGE_ALBUM } from "@/lib/collectif/album";
import { BOUTON_REPRENDRE, cleDeVisite, coupeesADire, decouperAccord, initiales } from "@/lib/collectif/depotParticipant";
import {
  type ChampManquant,
  droitDeLaPersonne as droitDeLaPersonneFr,
  libellePasMoi,
  ligneReste,
  limiteDeCarte as limiteDeCarteFr,
  messageManquant,
  phraseDejaSurLien as phraseDejaSurLienFr,
  piedDeCarte,
} from "@/lib/collectif/phrasesDepot";
import { useMoteur } from "../../edition/_composants/depot/useMoteur";
import { deNom } from "@/lib/collectif/espace";
import { NOM_MAX, nettoyerMorceau, nomComplet, premierMot } from "@/lib/collectif/participant";
import { EMAIL_MAX, lireIdentite, normaliserEmail } from "@/lib/collectif/personnes";
import { MoteurDepot } from "../../edition/_composants/depot/moteur";
import { phraseSilence, useSelecteur } from "../../edition/_composants/depot/useSelecteur";
import Album, { type Onglet, type Tete } from "./Album";
import { lirePersonne, presenter } from "./appels";
import { TeteCarte } from "./Etats";
import { IcoAppareil } from "./icones";
import { CarteLienMort } from "./LienMort";
import { useEn } from "./Langue";
import {
  accordEn,
  BOUTON_REPRENDRE_EN,
  droitDeLaPersonneEn,
  LIBELLE_PAS_MOI_EN,
  ligneResteEn,
  limiteDeCarteEn,
  messageManquantEn,
  phraseDejaSurLienEn,
  phraseSilenceEn,
  piedDeCarteEn,
  traduireEn,
} from "@/lib/collectif/depotAnglais";

type Props = {
  token: string;
  p: string | null;
  tete: Tete;
  /** Le message d'accueil de l'édition (ou la phrase par défaut, au registre). */
  invitation: string;
  /** L'organisateur l'a-t-il écrite ? La phrase par défaut répète le titre : elle ne s'affiche pas. */
  invitationEcrite: boolean;
  plafond: number | null;
  sansPlafond: boolean;
  cloture: string;
  /** La même date en anglais (« December 20 »), pour la page en anglais (11/12). */
  clotureEn: string;
  /** La migration 20261023 est-elle là (adresse, « Ce n'est pas toi ? », supprimer) ? */
  personnes: boolean;
  /** La personne pour qui CE téléphone parle déjà (lue au serveur) : son prénom seulement ; `surCeLien` : ses photos sur CE lien. */
  moi: { prenom: string; photos: number; ceTelephone: number; surCeLien: number; accordAJour: boolean } | null;
  /** La place qui reste (serveur) : nombre, `null` sans limite, `undefined` inconnue. */
  place: number | null | undefined;
  /** Sans la migration : le nom que CE téléphone a déjà donné dans l'édition, ou `null`. */
  nomConnu: string | null;
  /** Sans la migration : ses photos déjà arrivées dans l'édition. */
  dejaArrivees: number;
  /** 2A : les photos que CET appareil a déclarées sans qu'elles arrivent (un envoi coupé), lues au serveur. */
  coupees: number;
};

/** Le nom gardé sur ce téléphone (sans la migration), PROPRE à ce lien (T-198 : un téléphone prêté reprenait le nom d'une autre édition). */
function clePrenom(token: string, p: string | null): string {
  return `bj-depot-prenom-${cleDeVisite(token, p).slice("bj-depot-vu-".length)}`;
}
function prenomGarde(cle: string): string {
  try {
    return window.localStorage.getItem(cle) ?? "";
  } catch {
    return "";
  }
}
function garderPrenom(cle: string, v: string) {
  try {
    if (v.trim()) window.localStorage.setItem(cle, v.trim());
    else window.localStorage.removeItem(cle);
  } catch {
    /* rien de gardé : on le redemandera */
  }
}
const sansAbonnement = () => () => {};

type Qui = { prenom: string; nom: string | null };
type EtatEmail = "attente" | "cherche" | "inconnu" | "connu" | "erreur";

export default function Depot(props: Props) {
  const { token, p, tete } = props;
  const { tu, lien } = tete;
  const v = (vous: string, toi: string) => (tu ? toi : vous);
  /* 11/12 : la page en anglais (`depotAnglais.ts`) ; le français reste mot pour mot, `tr` ne traduit qu'une phrase connue. */
  const en = useEn();
  const tr = (phrase: string) => (en ? traduireEn(phrase) : phrase);
  /* Les mêmes noms qu'avant : la règle est la même, seule la langue change. */
  type Regles = Parameters<typeof droitDeLaPersonneFr>[0];
  const droitDeLaPersonne = (o: Regles) => (en ? droitDeLaPersonneEn(o) : droitDeLaPersonneFr(o));
  const limiteDeCarte = (o: Regles) => (en ? limiteDeCarteEn(o) : limiteDeCarteFr(o));
  const phraseDejaSurLien = (n: number, l: string | null) => (en ? phraseDejaSurLienEn(n, l) : phraseDejaSurLienFr(n, l));

  /* ── la règle d'avant (sans la migration) : le nom gardé sur le téléphone ── */
  const cle = clePrenom(token, p);
  const garde = useSyncExternalStore(sansAbonnement, () => prenomGarde(cle), () => "");
  const [fige, setFige] = useState<string | null>(null);
  const nomFixe = props.nomConnu ?? fige ?? (garde || null);
  const [repliForce, setRepliForce] = useState(false);
  const repli = !props.personnes || repliForce;

  /* ── la personne ── */
  const [identite, setIdentite] = useState<Qui | null>(props.moi ? { prenom: props.moi.prenom, nom: null } : null);
  /* `surCeLien` : ses photos sur CE lien (21/10 : la carte disait le total de l'édition, « 11 photos » sur un lien à 5). */
  const [reconnu, setReconnu] = useState<{ par: "telephone" | "email"; surCeLien: number } | null>(props.moi ? { par: "telephone", surCeLien: props.moi.surCeLien } : null);
  /* « Ce n'est pas toi ? » ne touche PLUS au serveur : on garde ici ce qu'il y avait avant, et « Retour » le remet. Le serveur ne change
     d'avis qu'à la confirmation : présenter une autre adresse rattache l'appareil à cette personne (upsert par appareil). */
  const [avant, setAvant] = useState<{
    identite: Qui | null;
    reconnu: { par: "telephone" | "email"; surCeLien: number } | null;
    accord: boolean;
    email: string;
    demande: string | null;
    place: number | null | undefined;
    mode: { ecran: "carte" | "album"; onglet: Onglet; accueil: boolean };
  } | null>(null);
  const [email, setEmail] = useState("");
  const emailCourant = useRef("");
  const dejaDemande = useRef<string | null>(null);
  const [etatEmail, setEtatEmail] = useState<{ etat: EtatEmail; message: string | null }>({ etat: "attente", message: null });
  const [prenomSaisi, setPrenomSaisi] = useState("");
  const [nomSaisi, setNomSaisi] = useState("");
  const [place, setPlace] = useState(props.place);
  const [erreur, setErreur] = useState<string | null>(null);
  /* Le champ manquant signalé au clic sur le bouton (jamais un bouton grisé avec la raison ailleurs). */
  const [manque, setManque] = useState<ChampManquant | null>(null);
  /* Le lien est mort (un 404 de la présentation) : toute la page le dit. */
  const [mort, setMort] = useState(false);
  const occupe = useRef(false);

  const accordInitial = Boolean(props.moi?.accordAJour);
  const [accord, setAccord] = useState(accordInitial);
  const [accordDeplie, setAccordDeplie] = useState(false);
  const moteur = useMemo(() => {
    const m = new MoteurDepot({ token, p, tu, apercus: TAILLE_PAGE_ALBUM });
    /* Ce téléphone a déjà accepté le texte d'aujourd'hui pour cette personne (8A) : il n'est pas redemandé. */
    if (accordInitial) m.definirAccord(VERSION_ACCORD);
    return m;
  }, [token, p, tu, accordInitial]);
  /* 2A : un envoi coupé se dit tant que rien n'a été choisi sur cette page (ensuite, le moteur parle). */
  const vueMoteur = useMoteur(moteur);
  const coupees = coupeesADire(props.coupees, vueMoteur.total);
  const [mode, setMode] = useState<{ ecran: "carte" | "album"; onglet: Onglet; accueil: boolean }>(
    props.moi?.accordAJour ? { ecran: "album", onglet: "album", accueil: true } : { ecran: "carte", onglet: "album", accueil: false }
  );

  /* Réseau lent : le formulaire est rendu par le serveur et se tape bien avant l'hydratation. React remet alors
     les champs à l'état (vide) et efface la saisie. Au montage, on reprend donc ce que le DOM contient déjà.
     Le setState dans l'effet est voulu : c'est la seule façon de lire le DOM d'avant l'hydratation. */
  useEffect(() => {
    const lire = (id: string) => (document.getElementById(id) as HTMLInputElement | null) ?? null;
    const mail = lire("ec-dp-f-email")?.value ?? "";
    const prenom = lire("ec-dp-f-prenom")?.value ?? "";
    const nom = lire("ec-dp-f-nom")?.value ?? "";
    const accepte = lire("ec-dp-f-accord")?.checked ?? false;
    if (mail) {
      setEmail(mail);
      emailCourant.current = mail;
    }
    if (prenom) setPrenomSaisi(prenom);
    if (nom) setNomSaisi(nom);
    if (accepte) {
      setAccord(true);
      moteur.definirAccord(VERSION_ACCORD);
    }
    // Une seule fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* Faux côté serveur et pendant l'hydratation, vrai ensuite : tant que la page n'a pas pris la main, le bouton le dit. */
  const pret = useSyncExternalStore(sansAbonnement, () => true, () => false);

  const emailLu = normaliserEmail(email);
  const nomPret = repli ? Boolean(nomFixe ?? nomComplet(prenomSaisi, nomSaisi)) : Boolean(identite ?? (emailLu && nomComplet(prenomSaisi, nomSaisi)));

  /* L'adresse complète : le serveur la reconnaît-il ? (rien n'est écrit pour une adresse inconnue). */
  useEffect(() => {
    if (repli || reconnu || !emailLu || emailLu === dejaDemande.current) return;
    const minuteur = setTimeout(async () => {
      dejaDemande.current = emailLu;
      setEtatEmail({ etat: "cherche", message: null });
      const r = await presenter(token, p, emailLu);
      if (normaliserEmail(emailCourant.current) !== emailLu) return;
      if (r.status === 503) {
        setRepliForce(true);
        return;
      }
      if (r.status === 404) {
        setMort(true);
        return;
      }
      if (r.status === 200 && r.json.statut === "connu") {
        const lu = lirePersonne(r.json, null);
        if (lu) {
          setIdentite({ prenom: lu.prenom, nom: null });
          setReconnu({ par: "email", surCeLien: lu.surCeLien });
          setPlace(lu.place);
          setEtatEmail({ etat: "connu", message: null });
          if (lu.accordAJour) {
            setAccord(true);
            moteur.definirAccord(VERSION_ACCORD);
          }
          return;
        }
      }
      if (r.status === 400) {
        setEtatEmail({ etat: "erreur", message: typeof r.json.message === "string" ? r.json.message : null });
        return;
      }
      if (r.status === 429) {
        dejaDemande.current = null;
        setEtatEmail({ etat: "erreur", message: tu ? "Trop d'essais. Réessaie dans une minute." : "Trop d'essais. Réessayez dans une minute." });
        return;
      }
      /* Inconnue, ou une coupure : on demande prénom et nom ; la création redira si l'adresse était connue. */
      setEtatEmail({ etat: "inconnu", message: null });
    }, 700);
    return () => clearTimeout(minuteur);
  }, [emailLu, repli, reconnu, token, p, tu, moteur]);

  const changerEmail = (valeur: string) => {
    setEmail(valeur);
    emailCourant.current = valeur;
    setErreur(null);
    setManque(null);
    if (etatEmail.etat === "erreur") setEtatEmail({ etat: "attente", message: null });
    /* L'adresse reconnue a changé : ce n'est plus elle (le téléphone sera rattaché à la bonne au choix des photos). */
    if (reconnu?.par === "email" && normaliserEmail(valeur) !== dejaDemande.current) {
      setIdentite(null);
      setReconnu(null);
      setEtatEmail({ etat: "attente", message: null });
      dejaDemande.current = null;
    }
  };

  /* « Ce n'est pas toi ? » : on ouvre la saisie d'une autre adresse, sans rien oublier côté serveur. */
  const pasMoi = () => {
    setAvant({ identite, reconnu, accord, email, demande: dejaDemande.current, place, mode });
    setErreur(null);
    setIdentite(null);
    setReconnu(null);
    setEmail("");
    emailCourant.current = "";
    dejaDemande.current = null;
    setEtatEmail({ etat: "attente", message: null });
    setPrenomSaisi("");
    setNomSaisi("");
    setAccord(false);
    moteur.definirAccord(null);
    setMode({ ecran: "carte", onglet: "album", accueil: false });
    window.scrollTo(0, 0);
  };

  /* « Retour » : la personne d'avant, son accord, son écran. Aucun appel serveur : l'appareil ne l'a jamais quittée. */
  const retour = () => {
    if (!avant) return;
    setIdentite(avant.identite);
    setReconnu(avant.reconnu);
    setPlace(avant.place);
    setAccord(avant.accord);
    moteur.definirAccord(avant.accord ? VERSION_ACCORD : null);
    /* L'adresse tapée revient avec la personne (reconnue par email, son champ resterait vide). */
    setEmail(avant.email);
    emailCourant.current = avant.email;
    dejaDemande.current = avant.demande;
    setEtatEmail({ etat: avant.reconnu?.par === "email" ? "connu" : "attente", message: null });
    setPrenomSaisi("");
    setNomSaisi("");
    setErreur(null);
    setManque(null);
    setMode(avant.mode);
    setAvant(null);
    window.scrollTo(0, 0);
  };

  /* Les photos choisies : présenter d'abord (une adresse nouvelle devient une personne), puis envoyer. */
  const choisir = async (fichiers: File[]) => {
    if (!fichiers.length || occupe.current) return;
    setErreur(null);
    let qui = identite;
    let enRepli = repli;
    if (!enRepli && !qui) {
      const adresse = normaliserEmail(email);
      const nomTape = nomComplet(prenomSaisi, nomSaisi);
      if (!adresse || !nomTape) return;
      occupe.current = true;
      const r = await presenter(token, p, adresse, prenomSaisi, nomSaisi);
      occupe.current = false;
      if (r.status === 503) {
        /* La migration manque : la règle d'avant, le nom tapé part avec les photos. */
        enRepli = true;
        setRepliForce(true);
      } else if (r.status === 404) {
        /* Le lien a été régénéré ou supprimé pendant que la page était ouverte. */
        setMort(true);
        return;
      } else if ((r.status === 200 || r.status === 201) && (r.json.statut === "cree" || r.json.statut === "connu")) {
        const lu = lirePersonne(r.json, nettoyerMorceau(nomSaisi));
        if (!lu) {
          setErreur(en ? "Something went wrong. Try again." : v("Échec. Réessayez.", "Échec. Réessaie."));
          return;
        }
        qui = { prenom: lu.prenom, nom: lu.nom };
        setIdentite(qui);
        setPlace(lu.place);
      } else {
        setErreur(
          typeof r.json.message === "string"
            ? tr(r.json.message)
            : r.status === 429
              ? en ? "Too many requests. Try again in a minute." : v("Trop de demandes. Réessayez dans une minute.", "Trop de demandes. Réessaie dans une minute.")
              : r.status === 0
                ? en ? "Connection lost. Try again." : v("Connexion perdue. Réessayez.", "Connexion perdue. Réessaie.")
                : en ? "Something went wrong. Try again." : v("Échec. Réessayez.", "Échec. Réessaie.")
        );
        return;
      }
    }
    let nomEnvoye: string | null;
    if (enRepli) {
      /* Le nom part avec les photos, puis il est FIGÉ sur ce téléphone. */
      nomEnvoye = nomFixe ?? nomComplet(prenomSaisi, nomSaisi);
      if (!nomEnvoye) return;
      garderPrenom(cle, nomEnvoye);
      setFige(nomEnvoye);
    } else {
      if (!qui) return;
      /* Aucune adresse ne part avec les photos : la personne est celle que CE téléphone représente
         (la présentation vient d'avoir lieu, ou ce téléphone parlait déjà pour elle). */
      nomEnvoye = qui.nom ? `${qui.prenom} ${qui.nom}` : qui.prenom;
    }
    moteur.definirDeposant(nomEnvoye);
    if (fichiers.length) moteur.ajouter(fichiers);
    setMode({ ecran: "album", onglet: "miennes", accueil: false });
    /* L'album s'ouvre par son en-tête : le bouton était en bas de la carte. */
    window.scrollTo(0, 0);
  };

  /* Le choix des photos ne finit plus en silence (iPhone, grande sélection : useSelecteur). */
  const selecteur = useSelecteur((f) => void choisir(f), { rechargement: true });
  const entree = (
    <>
      <input type="file" accept="image/*,.heic,.heif" multiple hidden {...selecteur.champ} />
      {selecteur.silence ? <p className="ec-dp-note ec-dp-note--refus" role="alert">{en ? phraseSilenceEn(selecteur.silence) : phraseSilence(selecteur.silence, tu)}</p> : null}
    </>
  );

  /* Un 404 : le lien a été régénéré ou supprimé pendant que la page était ouverte. */
  if (mort) return <CarteLienMort />;

  /* ── l'album (planches 7 et 8A) ── */
  if (mode.ecran === "album") {
    const quiAlbum: Qui | null = repli
      ? nomFixe
        ? { prenom: premierMot(nomFixe), nom: nettoyerMorceau(nomFixe).slice(premierMot(nomFixe).length).trim() || null }
        : null
      : identite;
    return (
      <>
        {entree}
        <Album
          token={token}
          p={p}
          tete={tete}
          qui={quiAlbum}
          pasMoi={!repli && identite ? pasMoi : null}
          personnes={!repli}
          moteur={moteur}
          ajouter={() => selecteur.ouvrir()}
          place={place}
          sansPlafond={props.sansPlafond}
          ongletInitial={mode.onglet}
          accueil={mode.accueil && identite ? { prenom: identite.prenom, surCeLien: props.moi?.surCeLien ?? 0 } : null}
          coupees={coupees}
        />
      </>
    );
  }

  /* ── la carte : se présenter, l'accord, choisir (planches 6, 8B, 8C) ── */
  const texte = texteAccord(VERSION_ACCORD, { evenement: tete.evenement, deOrganisation: deNom(tete.organisation), lien });
  const accordTexte = decouperAccord(texte ?? "", lien);
  /* L'anglais est la TRADUCTION de la même version (celle qui part avec les photos) ; sans traduction, le français. */
  const accordAnglais = en ? accordEn(VERSION_ACCORD, { evenement: tete.evenement, organisation: tete.organisation, lien }) : null;
  const lireAdresse = lireIdentite({ email }, tu);

  /* Le bouton reste actif : au clic, le premier champ manquant prend le focus et dit son message à côté de lui. */
  const continuer = () => {
    let champ: ChampManquant | null = null;
    if (!repli && !identite && !emailLu) champ = "email";
    else if (!nomPret) champ = prenomSaisi.trim() ? "nom" : "prenom";
    else if (!accord) champ = "accord";
    if (champ) {
      setManque(champ);
      document.getElementById(`ec-dp-f-${champ}`)?.focus();
      return;
    }
    selecteur.ouvrir();
  };
  /* Entrée : le champ suivant, puis (au dernier) le même geste que le bouton. */
  const entrer = (suite: string | null) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (suite) document.getElementById(suite)?.focus();
    else continuer();
  };
  const messageEmail = manque === "email" ? (email.trim() && !lireAdresse.ok ? tr(lireAdresse.message) : en ? messageManquantEn("email") : messageManquant("email", tu)) : null;
  const messageNom = manque === "prenom" || manque === "nom" ? (en ? messageManquantEn(manque) : messageManquant(manque, tu)) : null;
  const champsNom = (note: string) => (
    <div className="ec-dp-nom">
      <div className="ec-dp-duo">
        <label className="ec-dp-champ">
          <span>{en ? "First name" : v("Votre prénom", "Ton prénom")}</span>
          <input
            id="ec-dp-f-prenom"
            className="ec-dp-input"
            value={prenomSaisi}
            onChange={(e) => {
              setPrenomSaisi(e.target.value);
              setManque(null);
            }}
            onKeyDown={entrer("ec-dp-f-nom")}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="next"
            maxLength={NOM_MAX}
            required
          />
        </label>
        <label className="ec-dp-champ">
          <span>{en ? "Last name" : v("Votre nom", "Ton nom")}</span>
          <input
            id="ec-dp-f-nom"
            className="ec-dp-input"
            value={nomSaisi}
            onChange={(e) => {
              setNomSaisi(e.target.value);
              setManque(null);
            }}
            onKeyDown={entrer(null)}
            autoComplete="family-name"
            autoCapitalize="words"
            enterKeyHint="go"
            maxLength={NOM_MAX}
            required
          />
        </label>
      </div>
      {messageNom ? (
        <p className="ec-dp-note ec-dp-note--refus" role="alert">
          {messageNom}
        </p>
      ) : note ? (
        <p className="ec-dp-note">{note}</p>
      ) : null}
    </div>
  );
  /* 10/12 : le droit se dit EN GRAS sous l'invitation ; le pied ne le redit pas. */
  const droit = droitDeLaPersonne({ coupees, reconnu: Boolean(reconnu), place, plafond: props.plafond, sansPlafond: props.sansPlafond, tu });
  const limite = droit ? "" : limiteDeCarte({ coupees, reconnu: Boolean(reconnu), place, plafond: props.plafond, sansPlafond: props.sansPlafond, tu });
  const dejaSurLien = reconnu ? phraseDejaSurLien(reconnu.surCeLien, lien) : "";
  /* Sans la migration : la formule d'avant (T-192), le nom donné une fois puis figé sur ce téléphone. */
  const formuleAvant = nomFixe ? (
    <div className="ec-dp-qui">
      <p>
        {en ? "Sending as" : v("Vous envoyez en tant que", "Tu envoies en tant que")} <strong>{nomFixe}</strong>
      </p>
      {props.dejaArrivees ? (
        <p className="ec-dp-note">
          {en
            ? `${props.dejaArrivees} photo${props.dejaArrivees > 1 ? "s" : ""} already received from this device.`
            : `${props.dejaArrivees} photo${props.dejaArrivees > 1 ? "s" : ""} déjà reçue${props.dejaArrivees > 1 ? "s" : ""} depuis cet appareil.`}
        </p>
      ) : null}
    </div>
  ) : (
    champsNom(en ? "Final: type it carefully." : v("Définitif : écrivez-le bien.", "Définitif : écris-le bien."))
  );

  return (
    <div className="ec-dp-carte">
      <div className="ec-dp-in">
        <TeteCarte
          tete={tete}
          sansSurtitre
          haut={
            avant && !repli && !reconnu ? (
              <button type="button" className="ec-dp-lien ec-dp-lien--retour" onClick={retour} disabled={etatEmail.etat === "cherche"}>
                <span aria-hidden="true">‹</span> {en ? "Back" : "Retour"}
              </button>
            ) : undefined
          }
        />
        {/* 11/12 (Agicap) : le message d'invitation ne s'affiche plus sur la carte ; il part dans le message de partage. */}
        {droit ? (
          <p className="ec-dp-droit">
            {droit.avant}
            <b>{droit.gras}</b>
            {droit.apres}
          </p>
        ) : null}

        <div className="ec-dp-form">
          {repli ? (
            formuleAvant
          ) : (
            <>
              {reconnu?.par === "telephone" ? null : (
                <label className="ec-dp-champ">
                  <span>{en ? "Your email" : v("Votre email", "Ton email")}</span>
                  <input
                    id="ec-dp-f-email"
                    className={`ec-dp-input${etatEmail.etat === "connu" ? " ec-dp-input--actif" : ""}`}
                    type="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => changerEmail(e.target.value)}
                    onBlur={() => {
                      if (email.trim() && !lireAdresse.ok) setEtatEmail({ etat: "erreur", message: tr(lireAdresse.message) });
                    }}
                    onKeyDown={entrer(reconnu ? "ec-dp-f-accord" : "ec-dp-f-prenom")}
                    placeholder={en ? "first.last@example.com" : "prenom.nom@exemple.fr"}
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    maxLength={EMAIL_MAX}
                    aria-describedby="ec-dp-email-note"
                    required
                  />
                </label>
              )}
              {/* 11/12 (Agicap) : la note sous l'adresse ne parle plus que pour un refus ; « Pour vous reconnaître… » est parti. */}
              {reconnu || !(messageEmail || (etatEmail.etat === "erreur" && etatEmail.message)) ? null : (
                <p className="ec-dp-note" id="ec-dp-email-note">
                  {messageEmail ? (
                    <span className="ec-dp-note--refus" role="alert">
                      {messageEmail}
                    </span>
                  ) : (
                    <span className="ec-dp-note--refus">{tr(etatEmail.message ?? "")}</span>
                  )}
                </p>
              )}
              {reconnu && identite ? (
                <>
                  <div className="ec-dp-reconnu" role="status">
                    <span className="ec-dp-reconnu-ini" aria-hidden="true">
                      {initiales(identite.prenom)}
                    </span>
                    <span>
                      <b>{en ? `Welcome back, ${identite.prenom}` : v(`Content de vous revoir, ${identite.prenom}`, `Content de te revoir, ${identite.prenom}`)}</b>
                      {dejaSurLien ? <span>{dejaSurLien}</span> : null}
                    </span>
                  </div>
                  <button type="button" className="ec-dp-lien ec-dp-lien--doux" onClick={pasMoi}>
                    {en ? LIBELLE_PAS_MOI_EN : libellePasMoi(tu)}
                  </button>
                </>
              ) : (
                champsNom("")
              )}
            </>
          )}

          {/* 11/12 : l'accord se lit replié (le début du texte), la flèche le déroule en entier, phrase de l'album comprise.
             Le texte reste celui de `texteAccord`, entier dans la page : seul l'affichage est replié. */}
          <div className="ec-dp-accord-ligne" data-deplie={accordDeplie ? "" : undefined}>
          <label className="ec-dp-accord">
            <input
              id="ec-dp-f-accord"
              type="checkbox"
              checked={accord}
              onChange={(e) => {
                setAccord(e.target.checked);
                setManque(null);
                moteur.definirAccord(e.target.checked ? VERSION_ACCORD : null);
              }}
            />
            {/* Le texte LÉGAL, tel que `texteAccord` le rend ; seule la phrase de l'album est encadrée. */}
            {accordAnglais ? (
              <span>
                {accordAnglais.principal}
                {accordAnglais.album ? <span className="ec-dp-accord-album">{accordAnglais.album}</span> : null}
              </span>
            ) : (
              <span>
                {accordTexte.principal}
                {accordTexte.album ? <span className="ec-dp-accord-album">{accordTexte.album}</span> : null}
              </span>
            )}
          </label>
          <button
            type="button"
            className="ec-dp-accord-fleche"
            aria-expanded={accordDeplie}
            aria-label={accordDeplie ? (en ? "Fold the text" : "Replier le texte") : en ? "Read the full text" : "Lire tout le texte"}
            onClick={() => setAccordDeplie((d) => !d)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          </div>
          {manque === "accord" ? (
            <p className="ec-dp-note ec-dp-note--refus" role="alert">
              {en ? messageManquantEn("accord") : messageManquant("accord", tu)}
            </p>
          ) : null}

          {coupees ? (
            <p className="ec-dp-note ec-dp-note--refus" role="status">
              {en ? ligneResteEn(coupees, place) : ligneReste(coupees, place, tu)}
            </p>
          ) : null}
          {entree}
          <button type="button" className="ec-dp-bouton" onClick={continuer} aria-busy={!pret} data-attente={pret ? undefined : ""}>
            <IcoAppareil />
            {en ? <>{coupees ? BOUTON_REPRENDRE_EN : "Choose my photos"}</> : <>{coupees ? BOUTON_REPRENDRE : "Choisir mes photos"}</>}
          </button>
          {erreur ? <p className="ec-dp-note ec-dp-note--refus">{tr(erreur)}</p> : null}

          {/* 11/12 : plus de « jusqu'au … » sous le bouton (l'invitation le dit) ; le pied ne parle que s'il reste une limite à dire. */}
          {limite ? <p className="ec-dp-pied">{en ? piedDeCarteEn(limite, "") : piedDeCarte("", limite, "")}</p> : null}
        </div>
      </div>
    </div>
  );
}
