"use client";

/* L'ALBUM DU LIEN, côté participant (planches 7, 8A et 9C du 20/10, T-199).

   L'en-tête dit le lien, combien de personnes et de photos ; sous quel nom
   on envoie vit dans le « ··· » (09/12) ; deux onglets « Tout l'album » / « Mes
   photos » quand d'autres ont déposé ; « Ajouter des
   photos » fixé en bas, sous le pouce, avec ce qu'il reste à envoyer. Pendant
   l'envoi, la barre du bas devient la progression PAR ARRIVÉE (une photo au
   coffre compte tout de suite, `progression`), et « Mes photos » montre
   chaque photo avec son anneau, puis sa coche (`apercus` du moteur). Après :
   le merci, avec le compte CONFIRMÉ par le serveur.

   Retours de Mathias du 21/10 (édition d'essai « Recette 1 ») :
   - le merci compte le DERNIER envoi (`vue.lot`), et seulement ce qui est
     ARRIVÉ : « Merci Mathias, 2 photos reçues. » Les « déjà là » se disent par
     cas (`phrasesDuLot` : déjà dans l'album, arrivées par « Bateau 2 »,
     revenues de la corbeille, retirées par l'organisateur), jamais comme
     reçues. Après une suppression, le bilan de l'envoi précédent s'efface : il
     ne décrit plus ce qui est là ;
   - « Envoyées depuis cet appareil » (un ordinateur n'est pas un téléphone),
     et les photos à mon nom envoyées d'un autre appareil se COMPTENT
     (`phraseAutresAppareils`), sans se montrer ni se supprimer ;
   - « Tout l'album » se relit toutes les 45 s onglet visible, et au retour sur
     l'onglet (au plus toutes les 20 s) : le compte suit, les photos des autres
     arrivent en tête, « nouvelle », sans faire sauter la grille pendant un
     envoi ou pendant qu'on coche (elles attendent la fin) ;
   - un 404 (le lien régénéré ou supprimé pendant que la page est ouverte) :
     toute la page devient « Ce lien ne fonctionne plus » (`CarteLienMort`),
     plus « L'album ne se charge pas ».

   Ce que la route rend (`depot/album`, contrat §2) fait foi : les photos des
   autres n'entrent dans l'album que sous l'accord du 20/10, avec leur PRÉNOM
   seulement ; « Mes photos », celles de CE téléphone. Une photo sans vignette
   n'a pas d'adresse d'image : la case dit « En préparation ».

   Retours de Mathias du 09/12 (simulation à 60, lien « Soirée de gala ») :
   - « Vous envoyez en tant que Mathias · Ce n'est pas vous ? » était trop
     présent : l'identité et « Ce n'est pas moi » passent dans le « ··· » de
     l'en-tête. « Ajouter des photos » reste LE geste, en bas, inchangé ;
   - « Tout l'album » et « Mes photos » faisaient doublon sur un lien où il
     était seul : « Tout l'album » montre les photos de TOUTES les personnes du
     lien (sous l'accord du 20/10), donc les onglets ne s'affichent que quand
     d'autres que moi y ont déposé (`deuxVues`) ; sinon, une seule vue, mes
     photos ;
   - toucher une photo l'ouvre EN GRAND, jamais recadrée (`Regard.tsx`) ;
   - supprimer se fait SEULEMENT depuis la photo ouverte, comme sur l'iPhone :
     plus de mode « cocher » sur la grille ; et plus de « Récupérables 30
     jours » (la corbeille ne se promet plus au participant ; l'atelier garde
     la sienne). L'ancien code : archive/depot-participant-2026-12/.

   Supprimer (7D) : seulement ce que la route dit `supprimable` (ce téléphone,
   cette personne, collecte ouverte), avec la feuille qui dit l'effet AVANT le
   geste ; la place libérée s'affiche tout de suite (`place` de la réponse).
   Sans la migration 20261023 (`personnes` faux), rien ne se supprime d'ici :
   la photo ouverte n'a pas de bouton.

   `lectureSeule` (9C) : la collecte est close, l'album se regarde, rien ne
   s'y ajoute ni ne s'y supprime. */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRetourFerme } from "@/components/couche/useRetourFerme";
import { useVerrouDefilement } from "@/components/couche/useVerrouDefilement";
import { useEchap } from "@/components/couche/useEchap";
import { useAndroid } from "@/hooks/useClient";
import { TAILLE_PAGE_ALBUM } from "@/lib/collectif/album";
import { phrasesIgnores as phrasesIgnoresFr } from "@/lib/collectif/depot";
import {
  BOUTON_REPRENDRE_EN,
  droitDeLaPersonneEn,
  ligneResteEn,
  phraseAutresAppareilsEn,
  phraseDejaSurLienEn,
  phrasesDuLotEn,
  phrasesIgnoresEn,
  traduireEn,
} from "@/lib/collectif/depotAnglais";
import {
  bilanDuLot,
  cleDeVisite,
  derniereArrivee,
  enTete,
  initiales,
  nouvellesDepuis,
  grilleDesMiennes,
  photosDeLEnvoi,
  phraseAutresAppareils as phraseAutresAppareilsFr,
  BOUTON_REPRENDRE as BOUTON_REPRENDRE_FR,
  phrasesDuLot as phrasesDuLotFr,
  progression,
  SONDAGE_ALBUM_MS,
  SONDAGES_AVANT_RELECTURE,
} from "@/lib/collectif/depotParticipant";
import { droitDeLaPersonne as droitDeLaPersonneFr, ligneReste as ligneResteFr, phraseDejaSurLien as phraseDejaSurLienFr } from "@/lib/collectif/phrasesDepot";
import { ChoixLangue, useEn } from "./Langue";
import type { MoteurDepot } from "../../edition/_composants/depot/moteur";
import { useApercus, useMoteur } from "../../edition/_composants/depot/useMoteur";
import { useSondage } from "../../edition/_composants/useSondage";
import { lireAlbum, supprimerPhotos, type LectureAlbum, type PageAlbum, type PhotoAlbum } from "./appels";
import { IcoAttention, IcoCoche, IcoCorbeille, IcoPlus } from "./icones";
import { CarteLienMort } from "./LienMort";
import Regard from "./Regard";

export type Onglet = "album" | "miennes";

/** Le merci d'un envoi reste ce temps-là, puis s'efface (10/12). */
const MERCI_MS = 6_000;

export type Tete = { organisation: string; evenement: string; lien: string | null; tu: boolean };

type Props = {
  token: string;
  p: string | null;
  tete: Tete;
  /** Sous quel nom ce téléphone envoie (la puce « moi ») ; `nom` seulement s'il vient d'être tapé ici. */
  qui: { prenom: string; nom: string | null } | null;
  /** « Ce n'est pas toi ? » (avec la migration seulement) ; absent : pas de lien. */
  pasMoi?: (() => void) | null;
  /** La suppression est-elle possible (migration 20261023 présente) ? */
  personnes: boolean;
  moteur: MoteurDepot | null;
  ajouter?: (() => void) | null;
  /** La place connue à l'ouverture (serveur) : nombre, `null` sans limite, `undefined` inconnue. */
  place: number | null | undefined;
  /** Le lien n'a pas de plafond par personne : le droit dit « Sans limite » tant que le reste du total est large. */
  sansPlafond?: boolean;
  ongletInitial: Onglet;
  /** Le retour sur le même appareil (8A) : « Content de te revoir, Léa », une fois ; `surCeLien` : ses photos sur CE lien. */
  accueil: { prenom: string; surCeLien: number } | null;
  /** 2A : les photos d'un envoi coupé, à reprendre (0 : rien à dire ; déjà tues dès qu'un envoi part). */
  coupees?: number;
  lectureSeule?: boolean;
  /** La collecte close (9C) : le chemin du retour vers la carte. */
  retour?: (() => void) | null;
};

/** `total` : combien en tout (« Mes photos », page 0), au-delà de la première page ; `null` sinon. */
type Liste = { photos: PhotoAlbum[]; suivante: number | null; charge: boolean; erreur: boolean; total: number | null };
const VIDE: Liste = { photos: [], suivante: null, charge: false, erreur: false, total: null };

function lireRepere(cle: string): string | null {
  try {
    return window.localStorage.getItem(cle);
  } catch {
    return null;
  }
}
function garderRepere(cle: string, v: string) {
  try {
    window.localStorage.setItem(cle, v);
  } catch {
    /* navigation privée : pas de « nouvelles » à la prochaine visite */
  }
}

export default function Album(props: Props) {
  const { tu } = props.tete;
  const v = (vous: string, toi: string) => (tu ? toi : vous);
  /* 11/12, la page en anglais (`depotAnglais.ts`) : les mêmes noms qu'avant, l'anglais derrière ; le français reste mot pour mot. */
  const en = useEn();
  const t = (fr: string, anglais: string) => (en ? anglais : fr);
  const tr = (phrase: string) => (en ? traduireEn(phrase) : phrase);
  const BOUTON_REPRENDRE = en ? BOUTON_REPRENDRE_EN : BOUTON_REPRENDRE_FR;
  const ligneReste = (c: number, pl: number | null | undefined, toi: boolean) => (en ? ligneResteEn(c, pl) : ligneResteFr(c, pl, toi));
  const phraseAutresAppareils = (n: number | null | undefined, toi: boolean) => (en ? phraseAutresAppareilsEn(n) : phraseAutresAppareilsFr(n, toi));
  const phrasesDuLot = (b: Parameters<typeof phrasesDuLotFr>[0], o: { tu: boolean }) => (en ? phrasesDuLotEn(b) : phrasesDuLotFr(b, o));
  const phrasesIgnores = (i: number, vi: number, pv: string | null) => (en ? phrasesIgnoresEn(i, vi, pv) : phrasesIgnoresFr(i, vi, pv));
  const droitDeLaPersonne = (o: Parameters<typeof droitDeLaPersonneFr>[0]) => (en ? droitDeLaPersonneEn(o) : droitDeLaPersonneFr(o));
  const vue = useMoteur(props.moteur);
  const apercus = useApercus(props.moteur);
  /* Le verre (`backdrop-filter`) sur une barre FIXE rame sur Chrome Android : un fond plein à la place (src/app/CLAUDE.md, piège 3). */
  const android = useAndroid();

  const [onglet, setOnglet] = useState<Onglet>(props.ongletInitial);
  const [album, setAlbum] = useState<Liste>(VIDE);
  const [miennes, setMiennes] = useState<Liste>(VIDE);
  const [compte, setCompte] = useState<{ photos: number; personnes: number | null } | null>(null);
  const [moiServeur, setMoiServeur] = useState<PageAlbum["moi"]>(null);
  /* Ce que le moteur avait confirmé au dernier chargement : le compte du serveur l'inclut déjà. */
  const [base, setBase] = useState(0);
  const [nouvelles, setNouvelles] = useState<Set<string>>(() => new Set());
  const [placeServeur, setPlaceServeur] = useState<{ valeur: number | null | undefined; le: number }>({ valeur: props.place, le: 0 });
  /* La photo ouverte en grand (son id), et celle dont la suppression se confirme. */
  const [ouverte, setOuverte] = useState<string | null>(null);
  /* `ensuite` : la photo que la visionneuse montrera si celle-ci part (la suivante, sinon la précédente). */
  const [aSupprimer, setASupprimer] = useState<{ photo: PhotoAlbum; ensuite: string | null } | null>(null);
  /* Le « ··· » de l'en-tête : sous quel nom, et « Ce n'est pas moi ». */
  const [menu, setMenu] = useState(false);
  const feuille = aSupprimer !== null;
  const [suppression, setSuppression] = useState<{ enCours: boolean; erreur: string | null }>({ enCours: false, erreur: null });
  const [annonce, setAnnonce] = useState<{ titre: string; texte: string } | null>(null);
  /* Les photos supprimées d'ici : elles ne reviennent pas par l'envoi en cours (sa liste les garde). */
  const [retirees, setRetirees] = useState<Set<string>>(() => new Set());
  /* Le lien est mort (un 404) : toute la page le dit. */
  const [mort, setMort] = useState(false);
  /* Les photos des autres arrivées depuis la dernière lecture complète (la relecture de 45 s), la plus récente d'abord. */
  const [arriveesAutres, setArriveesAutres] = useState<PhotoAlbum[]>([]);
  /* Le lot dont le bilan ne se dit plus (une suppression d'ici l'a rendu faux). */
  const [bilanEfface, setBilanEfface] = useState<number | null>(null);
  const racine = useRef<HTMLDivElement>(null);
  const bas = useRef<HTMLDivElement>(null);
  const premierChargement = useRef(true);

  const { token, p, moteur } = props;
  const accueilPrenom = props.accueil?.prenom ?? null;
  const accueilSurCeLien = props.accueil?.surCeLien ?? 0;
  const lienNom = props.tete.lien;
  /* Ce que la route a rendu, posé à l'écran (toujours APRÈS la réponse : jamais un setState dans le corps d'un effet). */
  const appliquer = useCallback(
    (quoi: Onglet, page: number, lecture: LectureAlbum, confirmeesAvant: number) => {
      const poser = quoi === "album" ? setAlbum : setMiennes;
      if (lecture.statut === "mort") {
        setMort(true);
        return;
      }
      if (lecture.statut !== "ok") {
        poser((l) => ({ ...l, charge: true, erreur: true }));
        return;
      }
      const lu: PageAlbum = lecture.page;
      poser((l) => ({
        photos: page === 0 ? lu.photos : [...l.photos, ...lu.photos.filter((x) => !l.photos.some((y) => y.id === x.id))],
        suivante: lu.suivante,
        charge: true,
        erreur: false,
        total: page === 0 ? lu.total : l.total,
      }));
      const placeLue = lu.moi ? (lu.moi.sansLimite ? null : lu.moi.place ?? undefined) : undefined;
      if (lu.moi) {
        setMoiServeur(lu.moi);
        setPlaceServeur({ valeur: placeLue, le: Date.now() });
      }
      if (quoi === "album" && page === 0) {
        setCompte(lu.album);
        setBase(confirmeesAvant);
        /* La relecture complète les contient : plus rien n'attend en tête. */
        setArriveesAutres([]);
        /* « Nouvelle » : arrivée depuis la dernière visite de ce lien sur cet appareil. */
        const cle = cleDeVisite(token, p);
        const neuves = nouvellesDepuis(lu.photos, lireRepere(cle));
        setNouvelles(neuves);
        const derniere = derniereArrivee(lu.photos);
        if (derniere) garderRepere(cle, derniere);
        if (premierChargement.current && accueilPrenom) {
          const phraseDejaSurLien = en ? phraseDejaSurLienEn : phraseDejaSurLienFr;
          /* Ce qui est sur CE lien et ce qui reste (21/10), plus le total de l'édition. */
          /* La place ne se redit pas ici : elle est au pied du bouton (une seule fois). Rien à ajouter : pas de carte de plus. */
          const texte = [
            phraseDejaSurLien(accueilSurCeLien, lienNom),
            neuves.size ? (en ? `${neuves.size} new since your last visit.` : `${neuves.size} nouvelle${neuves.size > 1 ? "s" : ""} depuis ${tu ? "ta" : "votre"} visite.`) : "",
          ]
            .filter(Boolean)
            .join(" ");
          if (texte) setAnnonce({ titre: en ? `Welcome back, ${accueilPrenom}` : tu ? `Content de te revoir, ${accueilPrenom}` : `Content de vous revoir, ${accueilPrenom}`, texte });
        }
        premierChargement.current = false;
      }
    },
    [token, p, accueilPrenom, accueilSurCeLien, lienNom, tu, en]
  );

  const charger = useCallback(
    (quoi: Onglet, page: number): Promise<void> => {
      const confirmeesAvant = moteur?.vue().arrivees ?? 0;
      return lireAlbum(token, p, quoi, page).then((lu) => appliquer(quoi, page, lu, confirmeesAvant));
    },
    [token, p, moteur, appliquer]
  );

  /* « Tout l'album » sans recharger (21/10) : la page 0 toutes les 45 s onglet visible, et au retour
     sur l'onglet (au plus toutes les 20 s, `useSondage`). Le compte suit tout de suite ; les photos
     des autres arrivées depuis attendent en tête (`arriveesAutres`), montrées seulement quand rien ne
     part ni ne se coche. Un 404 : le lien est mort. */
  const repereSondage = useRef<{ depuis: string | null; tours: number }>({ depuis: null, tours: 0 });
  const sonder = useCallback(async (): Promise<void> => {
    const confirmeesAvant = moteur?.vue().arrivees ?? 0;
    /* Le serveur ne relit la page que si quelque chose est arrivé depuis (perf-1) ; un tour sur
       SONDAGES_AVANT_RELECTURE relit tout, pour le compte (une photo partie à la corbeille). */
    const r = repereSondage.current;
    r.tours = (r.tours + 1) % SONDAGES_AVANT_RELECTURE;
    const lecture = await lireAlbum(token, p, "album", 0, r.tours === 0 ? null : r.depuis);
    if (lecture.statut === "mort") {
      setMort(true);
      return;
    }
    if (lecture.statut !== "ok") return;
    const lu = lecture.page;
    setCompte(lu.album);
    setBase(confirmeesAvant);
    if (lu.moi) {
      setMoiServeur(lu.moi);
      setPlaceServeur({ valeur: lu.moi.sansLimite ? null : lu.moi.place ?? undefined, le: Date.now() });
    }
    const autres = lu.photos.filter((x) => !x.moi);
    /* Bornée à deux pages : la prochaine relecture complète (fin d'un envoi) les reprend toutes. */
    if (autres.length) setArriveesAutres((avant) => enTete(autres, avant).slice(0, 2 * TAILLE_PAGE_ALBUM));
    const derniere = derniereArrivee(lu.photos);
    r.depuis = derniere;
    if (derniere) garderRepere(cleDeVisite(token, p), derniere);
  }, [token, p, moteur]);
  useSondage(sonder, SONDAGE_ALBUM_MS, !mort);

  /* Les deux onglets se chargent ensemble : chacun porte son nombre. */
  useEffect(() => {
    void charger("album", 0);
    void charger("miennes", 0);
  }, [charger]);

  /* L'envoi vient de finir : le serveur a confirmé, on relit (le compte, les vignettes). */
  const enCoursAvant = useRef(vue.enCours);
  useEffect(() => {
    if (enCoursAvant.current > 0 && vue.enCours === 0) {
      void charger("album", 0);
      void charger("miennes", 0);
    }
    enCoursAvant.current = vue.enCours;
  }, [vue.enCours, charger]);

  /* Le merci s'efface seul (retour de Mathias du 10/12) : il a été lu, la barre redevient « Ajouter des photos ».
     Les refus et les erreurs, eux, restent : ils demandent un geste. */
  const [merciLu, setMerciLu] = useState<number | null>(null);
  const merciNumero = vue.lot.total > 0 && vue.lot.enCours === 0 && vue.lot.erreurs === 0 ? vue.lot.numero : null;
  useEffect(() => {
    if (merciNumero === null) return;
    const t = setTimeout(() => setMerciLu(merciNumero), MERCI_MS);
    return () => clearTimeout(t);
  }, [merciNumero]);

  /* L'annonce de retour s'efface seule. */
  useEffect(() => {
    if (!annonce) return;
    const t = setTimeout(() => setAnnonce(null), 6_000);
    return () => clearTimeout(t);
  }, [annonce]);

  /* La réserve sous la grille suit la barre du bas (elle grandit pendant l'envoi). */
  useEffect(() => {
    const b = bas.current;
    const r = racine.current;
    if (!b || !r || typeof ResizeObserver === "undefined") return;
    const poser = () => r.style.setProperty("--dp-bas-h", `${Math.ceil(b.getBoundingClientRect().height)}px`);
    poser();
    const o = new ResizeObserver(poser);
    o.observe(b);
    return () => o.disconnect();
  });

  /* ── les nombres ── */
  const nouvellesArrivees = Math.max(0, vue.arrivees + vue.auCoffre - base);
  /* « Déjà là » ne se montre pas ici : la liste du serveur la montre si elle est à moi (une photo
     d'une autre personne choisie sur cet appareil n'est pas « à moi »). La barre du bas dit où elle était. */
  const envoiTout = apercus.filter((e) => e.etat !== "deja" && !(e.photoId && retirees.has(e.photoId)));
  const grille = grilleDesMiennes(envoiTout, miennes.photos, false);
  const envoi = grille.envoi;
  /* Une photo arrivée dont l'aperçu a été libéré (les plus anciennes) prend la vignette du serveur. */
  const vignetteServeur = new Map(miennes.photos.map((x) => [x.id, x.vignette]));
  const nbMiennes =
    (miennes.suivante === null ? miennes.photos.length : Math.max(miennes.photos.length, miennes.total ?? 0)) +
    photosDeLEnvoi(envoiTout, miennes.photos).filter((e) => e.etat === "arrivee").length;
  const nbAlbum = (compte?.photos ?? album.photos.length) + nouvellesArrivees;
  /* Le DERNIER envoi (21/10) : sa barre, son merci, ses « déjà là ». Jamais le cumul de la page. */
  const lot = vue.lot;
  const bilan = bilanDuLot(lot);
  const prog = progression(lot);
  const enCours = vue.enCours > 0;
  const termine = lot.total > 0 && lot.enCours === 0 && lot.erreurs === 0;
  /* Reçues = ARRIVÉES par cet envoi : une « déjà là » n'est jamais comptée comme reçue. */
  const recues = bilan.recues;
  /* Une suppression d'ici rend faux le bilan de l'envoi précédent : il ne se dit plus. */
  const bilanVisible = lot.numero !== bilanEfface;
  const merciVisible = bilanVisible && lot.numero !== merciLu;
  const phrasesLot = merciVisible ? phrasesDuLot(bilan, { tu }) : [];
  const ignores = phrasesIgnores(vue.ignores, vue.videos, vue.premiereVideo);
  /* Pendant un envoi ou pendant qu'une photo est ouverte, la grille ne bouge pas : les photos arrivées des autres attendent. */
  const grilleFigee = enCours || ouverte !== null;
  const idsAlbum = new Set(album.photos.map((x) => x.id));
  const neuvesAutres = arriveesAutres.filter((x) => !idsAlbum.has(x.id));
  const photosAlbum = grilleFigee ? album.photos : enTete(neuvesAutres, album.photos);
  const arriveesVues = new Set(grilleFigee ? [] : neuvesAutres.map((x) => x.id));
  const autresAppareils = phraseAutresAppareils(moiServeur?.autresAppareils, tu);
  /* La place la plus récente : celle du moteur (dernière déclaration) ou celle du serveur (album, suppression). */
  const place = (vue.placeLe ?? 0) > placeServeur.le ? vue.place : placeServeur.valeur;
  const plein = typeof place === "number" && place <= 0;
  const coupees = props.lectureSeule ? 0 : (props.coupees ?? 0);
  /* 10/12 : le droit, en gras sous le titre (« Encore 2 photos à envoyer ») ; le pied ne le redit pas. */
  const droit = props.lectureSeule ? null : droitDeLaPersonne({ coupees, reconnu: true, place, plafond: null, sansPlafond: Boolean(props.sansPlafond), tu });

  /* La feuille de suppression : Échap, le geste « retour » et le fond verrouillé (appelés avant tout retour anticipé). */
  const fermerFeuille = () => (suppression.enCours ? null : (setASupprimer(null), setSuppression({ enCours: false, erreur: null })));
  useEchap(fermerFeuille, feuille);
  useRetourFerme(fermerFeuille, feuille);
  useVerrouDefilement(feuille);
  /* Le « ··· » : Échap et le geste « retour » le ferment. */
  const fermerMenu = () => setMenu(false);
  useEchap(fermerMenu, menu);
  useRetourFerme(fermerMenu, menu);

  const peutSupprimer = props.personnes && !props.lectureSeule && Boolean(props.moteur);

  /* Ouvrir une photo en grand : l'annonce d'accueil se retire (elle se poserait sur la photo). */
  const ouvrir = (id: string) => {
    setAnnonce(null);
    setMenu(false);
    setOuverte(id);
  };

  /* Ajouter : « Mes photos » s'ouvre, l'envoi s'y voit (planche 7B). */
  const ajouter = () => {
    setOnglet("miennes");
    setOuverte(null);
    props.ajouter?.();
  };

  const supprimer = async () => {
    if (!aSupprimer) return;
    const { photo, ensuite } = aSupprimer;
    setSuppression({ enCours: true, erreur: null });
    const r = await supprimerPhotos(props.token, props.p, [photo.id]);
    if (r.status === 404) {
      /* Le lien est mort pendant que la page était ouverte. */
      setMort(true);
      return;
    }
    if (r.status !== 200) {
      const message =
        typeof r.json.message === "string" && r.status !== 503
          ? tr(r.json.message)
          : r.status === 429
            ? t(v("Trop de demandes. Réessayez.", "Trop de demandes. Réessaie."), "Too many requests. Try again.")
            : r.status === 0
            ? t(v("Connexion perdue. Réessayez.", "Connexion perdue. Réessaie."), "Connection lost. Try again.")
            : t("Suppression impossible.", "Couldn't delete.");
      setSuppression({ enCours: false, erreur: message });
      return;
    }
    const parties = new Set(Array.isArray(r.json.ids) ? (r.json.ids as string[]) : []);
    setRetirees((avant) => new Set([...avant, ...parties]));
    /* Le moteur les oublie : choisies de nouveau, elles redemandent au serveur, qui les restaure. */
    props.moteur?.oublier(parties);
    /* Le merci et les « déjà là » de l'envoi précédent ne décrivent plus ce qui est là. */
    if (parties.size) setBilanEfface(lot.numero);
    setMiennes((l) => ({ ...l, photos: l.photos.filter((x) => !parties.has(x.id)), total: l.total === null ? null : Math.max(0, l.total - parties.size) }));
    const dansAlbum = album.photos.filter((x) => parties.has(x.id)).length;
    setAlbum((l) => ({ ...l, photos: l.photos.filter((x) => !parties.has(x.id)) }));
    if (dansAlbum) setCompte((c) => (c ? { ...c, photos: Math.max(0, c.photos - dansAlbum) } : c));
    setMoiServeur((m) => (m ? { ...m, ceTelephone: m.ceTelephone === null ? null : Math.max(0, m.ceTelephone - parties.size), photos: m.photos === null ? null : Math.max(0, m.photos - parties.size) } : m));
    /* La place libérée, tout de suite (« tu peux encore en envoyer 39 »). */
    if (typeof r.json.place === "number" || r.json.place === null) setPlaceServeur({ valeur: r.json.place as number | null, le: Date.now() });
    setASupprimer(null);
    setSuppression({ enCours: false, erreur: null });
    if (!parties.size) {
      setAnnonce({ titre: t("Photo non supprimée", "Photo not deleted"), texte: "" });
      return;
    }
    /* La photo partie, la visionneuse passe à la suivante (la précédente si c'était la dernière), ou se ferme. */
    setOuverte(parties.has(photo.id) ? ensuite : photo.id);
    setAnnonce({ titre: t("Photo supprimée", "Photo deleted"), texte: "" });
  };

  const lien = props.tete.lien;
  const titre = lien ?? props.tete.evenement;
  const marque = lien ? `${props.tete.organisation} · ${props.tete.evenement}` : props.tete.organisation;
  /* « Tout l'album » montre aussi les photos des AUTRES personnes du lien : les deux onglets n'ont de sens que si
     d'autres y ont déposé. Seul sur le lien, une seule vue : mes photos (retour du 09/12, « ça fait doublon »). */
  const deuxVues = (compte?.personnes ?? 0) > 1 || album.photos.some((x) => !x.moi) || neuvesAutres.some((x) => !x.moi);
  const vueAffichee: Onglet = deuxVues ? onglet : "miennes";
  const listeCourante =
    vueAffichee === "album"
      ? { ...album, photos: photosAlbum }
      : /* Tant que l'album n'est pas lu, on ne sait pas s'il y a deux vues : la grille attend (pas de saut d'une vue à l'autre). */
        { ...miennes, charge: miennes.charge && album.charge, photos: grille.serveur };
  /* Ce qui s'ouvre en grand, dans l'ordre de l'écran : dans « Mes photos », les photos ARRIVÉES de l'envoi (en haut)
     puis la liste du serveur ; une photo qui part encore ne s'ouvre pas. */
  const parId = new Map(miennes.photos.map((x) => [x.id, x]));
  const ouvrables: PhotoAlbum[] =
    vueAffichee === "album"
      ? listeCourante.photos
      : [
          ...grille.envoi.flatMap((e) => {
            const x = e.etat === "arrivee" && e.photoId ? parId.get(e.photoId) : undefined;
            return x ? [x] : [];
          }),
          ...listeCourante.photos,
        ];
  const indexOuvert = ouverte === null ? -1 : ouvrables.findIndex((x) => x.id === ouverte);

  /* Un 404 (album, envoi, suppression) : le lien a été régénéré ou supprimé pendant que la page était
     ouverte. Toute la page le dit, avec le texte de la 404 du serveur. */
  if (mort || vue.lienMort) return <CarteLienMort />;

  return (
    <div className="ec-dp-al" ref={racine}>
      <header className="ec-dp-al-tete">
        <div className="ec-dp-al-marque">
          <b>Bellajour</b>
          <span>{marque}</span>
          <ChoixLangue />
        </div>
        {props.retour ? (
          <button type="button" className="ec-dp-lien ec-dp-al-retour" onClick={props.retour}>
            {t("Retour", "Back")}
          </button>
        ) : null}
        <div className="ec-dp-al-titre-l">
          <h1 className="ec-dp-al-titre">{titre}</h1>
          {props.qui ? (
            /* 09/12 : sous quel nom on envoie, et « Ce n'est pas moi », rangés dans un « ··· » discret. */
            <div className="ec-dp-al-menu">
              <button
                type="button"
                className="ec-dp-al-menu-bouton"
                aria-label={t("Plus d'options", "More options")}
                aria-haspopup="menu"
                aria-expanded={menu}
                onClick={() => setMenu((m) => !m)}
              >
                <span aria-hidden="true">···</span>
              </button>
              {menu ? (
                <>
                  <div className="ec-dp-al-menu-voile" onClick={fermerMenu} aria-hidden="true" />
                  <div className="ec-dp-al-menu-liste" role="menu">
                    <p className="ec-dp-al-menu-qui">
                      <i aria-hidden="true">{initiales(props.qui.prenom, props.qui.nom)}</i>
                      <span>
                        {en ? (
                          <>
                            Sending as <b>{props.qui.nom ? `${props.qui.prenom} ${props.qui.nom}` : props.qui.prenom}</b>
                          </>
                        ) : (
                          <>
                            Envoi au nom de <b>{props.qui.nom ? `${props.qui.prenom} ${props.qui.nom}` : props.qui.prenom}</b>
                          </>
                        )}
                      </span>
                    </p>
                    {props.pasMoi && !enCours && !props.lectureSeule ? (
                      <button
                        type="button"
                        role="menuitem"
                        className="ec-dp-al-menu-item"
                        onClick={() => {
                          setMenu(false);
                          props.pasMoi?.();
                        }}
                      >
                        {en ? "Not me" : <>Ce n&apos;est pas moi</>}
                      </button>
                    ) : null}
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
        <p className="ec-dp-al-compte">
          {compte === null
            ? " "
            : nbAlbum
              ? `${compte.personnes ? (en ? `${compte.personnes} ${compte.personnes > 1 ? "people" : "person"} · ` : `${compte.personnes} personne${compte.personnes > 1 ? "s" : ""} · `) : ""}${nbAlbum} photo${nbAlbum > 1 ? "s" : ""}`
              : t("Aucune photo pour l'instant", "No photos yet")}
        </p>
        {droit ? (
          <p className="ec-dp-droit">
            {droit.avant}
            <b>{droit.gras}</b>
            {droit.apres}
          </p>
        ) : null}
      </header>

      {deuxVues ? (
        <div className="ec-dp-al-onglets" role="tablist" aria-label={t("Les photos", "Photos")}>
          <button type="button" role="tab" aria-selected={onglet === "album"} className={onglet === "album" ? "on" : ""} onClick={() => setOnglet("album")}>
            {/* 10/12 (Mathias : « pourquoi les deux points ? ») : le nombre dans sa pastille, plus de « · ». */}
            {t("Tout l'album", "All photos")}{compte !== null ? <span className="ec-dp-al-n">{nbAlbum}</span> : null}
          </button>
          <button type="button" role="tab" aria-selected={onglet === "miennes"} className={onglet === "miennes" ? "on" : ""} onClick={() => setOnglet("miennes")}>
            {t("Mes photos", "My photos")}{miennes.charge ? <span className="ec-dp-al-n">{nbMiennes}</span> : null}
          </button>
        </div>
      ) : null}
      {/* « … sont dans Tout l'album » : ne se dit que quand l'onglet existe. */}
      {vueAffichee === "miennes" && deuxVues && autresAppareils ? <p className="ec-dp-note ec-dp-al-autres">{autresAppareils}</p> : null}

      <div className="ec-dp-al-grille">
        {vueAffichee === "miennes" && envoi.length ? (
          <ul className="ec-dp-g">
            {envoi.map((e) => {
              const image = e.apercu ?? (e.photoId ? vignetteServeur.get(e.photoId) : null) ?? null;
              /* Arrivée et connue du serveur : elle s'ouvre en grand, comme les autres. */
              const ouvrable = e.etat === "arrivee" && e.photoId && parId.has(e.photoId) ? e.photoId : null;
              return (
              <li key={`envoi-${e.n}`} className={`ec-dp-t${e.etat === "refusee" || e.etat === "erreur" ? " ec-dp-t--refus" : ""}${image ? "" : " ec-dp-t--attente"}`}>
                {image ? <img src={image} alt="" decoding="async" /> : null}
                {e.etat === "envoi" || e.etat === "attente" ? (
                  <span className="ec-dp-t-envoi" aria-hidden="true">
                    <span className="ec-dp-anneau" style={{ ["--p" as string]: `${Math.round(e.progres * 100)}%` }} />
                  </span>
                ) : e.etat === "arrivee" ? (
                  <span className="ec-dp-t-arrivee" aria-label={t("Arrivée", "Arrived")}>
                    <IcoCoche taille={12} />
                  </span>
                ) : (
                  <span className="ec-dp-t-arrivee ec-dp-t-arrivee--refus" title={e.raison ? tr(e.raison) : undefined} aria-label={e.raison ? tr(e.raison) : t("Pas partie", "Not sent")}>
                    <IcoAttention taille={12} />
                  </span>
                )}
                {props.qui ? <span className="ec-dp-t-qui">{props.qui.prenom}</span> : null}
                {ouvrable ? <button type="button" className="ec-dp-t-ouvrir" aria-label={t("Ouvrir la photo", "Open photo")} onClick={() => ouvrir(ouvrable)} /> : null}
              </li>
              );
            })}
          </ul>
        ) : null}

        {!listeCourante.charge ? (
          <ul className="ec-dp-g" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="ec-dp-t ec-dp-t--attente" />
            ))}
          </ul>
        ) : listeCourante.erreur && !listeCourante.photos.length ? (
          <div className="ec-dp-al-vide">
            <p>{t("Chargement impossible.", "Couldn't load.")}</p>
            <button type="button" className="ec-dp-bouton ec-dp-bouton--clair" onClick={() => void charger(vueAffichee, 0)}>
              {t("Réessayer", "Try again")}
            </button>
          </div>
        ) : listeCourante.photos.length ? (
          <>
          {/* Un nouvel envoi passe en haut : les photos d'avant sont dessous, et on le dit (retour du 10/12). */}
          {vueAffichee === "miennes" && envoi.length ? <p className="ec-dp-al-avant">{t("Envoyées avant", "Sent earlier")}</p> : null}
          <ul className="ec-dp-g">
            {listeCourante.photos.map((x) => {
              const neuve = vueAffichee === "album" && (nouvelles.has(x.id) || arriveesVues.has(x.id));
              return (
                <li key={x.id} className={`ec-dp-t${neuve ? " ec-dp-t--neuve" : ""}${x.vignette ? "" : " ec-dp-t--prep"}`}>
                  {en && !x.vignette ? <span className="ec-dp-t-prep">Processing</span> : x.vignette ? <img src={x.vignette} alt="" loading="lazy" decoding="async" /> : <span className="ec-dp-t-prep">En préparation</span>}
                  {neuve ? <span className="ec-dp-t-neuve">{t("nouvelle", "new")}</span> : null}
                  <span className="ec-dp-t-qui">{x.prenom}</span>
                  {/* Toute la case ouvre la photo en grand (09/12) ; supprimer se fait là, plus d'ici. */}
                  <button type="button" className="ec-dp-t-ouvrir" aria-label={t("Ouvrir la photo", "Open photo")} onClick={() => ouvrir(x.id)} />
                </li>
              );
            })}
          </ul>
          </>
        ) : !(vueAffichee === "miennes" && envoi.length) ? (
          <div className="ec-dp-al-vide">
            {vueAffichee === "album" ? (
              en ? <p className="ec-dp-al-vide-titre">Empty album.</p> : <p className="ec-dp-al-vide-titre">Album vide.</p>
            ) : (
              <p>{t("Aucune photo envoyée.", "No photos sent.")}</p>
            )}
          </div>
        ) : null}

        {listeCourante.suivante !== null && (listeCourante.photos.length || (vueAffichee === "miennes" && envoi.length)) ? (
          <button type="button" className="ec-dp-bouton ec-dp-bouton--clair ec-dp-al-plus" onClick={() => void charger(vueAffichee, listeCourante.suivante as number)}>
            {t("Voir plus", "See more")}
          </button>
        ) : null}
      </div>

      {annonce ? (
        <div className="ec-dp-annonce" role="status">
          {props.qui ? <span className="ec-dp-annonce-ini">{initiales(props.qui.prenom, props.qui.nom)}</span> : null}
          <span>
            <b>{annonce.titre}</b>
            {annonce.texte ? <span>{annonce.texte}</span> : null}
          </span>
        </div>
      ) : null}

      {props.lectureSeule ? null : (
        <div className={`ec-dp-bas${android ? " ec-dp-bas--plat" : ""}`} ref={bas}>
          <div className="ec-dp-bas-in" role="status" aria-live="polite">
              {vue.reseauBloque ? (
                /* Rien ne part : l'état et « Réessayer », sans consigne qui le contredit ni autre geste. */
                <>
                  <p className="ec-dp-note ec-dp-note--refus">{tr(vue.reseauBloque)}</p>
                  <button type="button" className="ec-dp-bouton ec-dp-bouton--clair" onClick={() => props.moteur?.reessayer()}>
                    {t("Réessayer", "Try again")}
                  </button>
                </>
              ) : (
              <>
              {enCours ? (
                <>
                  <div className="ec-dp-progres-l">
                    {en ? (
                      <b>
                        {prog.envoyees} <small>of {prog.total} sent</small>
                      </b>
                    ) : (
                      <b>
                        {prog.envoyees} <small>sur {prog.total} envoyée{prog.total > 1 ? "s" : ""}</small>
                      </b>
                    )}
                    <span>
                      {en ? `${prog.restent} to go` : `il en reste ${prog.restent}`}
                    </span>
                  </div>
                  <div className="ec-dp-jauge" aria-hidden="true">
                    <i style={{ width: `${prog.part}%` }} />
                  </div>
                  <p className="ec-dp-note">
                    {t(v("Gardez la page ouverte.", "Garde la page ouverte."), "Keep this page open.")}
                  </p>
                </>
              ) : termine && recues > 0 && merciVisible ? (
                <div className="ec-dp-merci">
                  {en ? (
                    <>
                      <b>
                        Thank you{props.qui ? ` ${props.qui.prenom}` : ""}, {recues} photo{recues > 1 ? "s" : ""} received.
                      </b>
                      <span>{lien ? `In the ${lien} album.` : "In the album."}</span>
                    </>
                  ) : (
                    <>
                      <b>
                        Merci{props.qui ? ` ${props.qui.prenom}` : ""}, {recues} photo{recues > 1 ? "s" : ""} reçue{recues > 1 ? "s" : ""}.
                      </b>
                      <span>
                        {lien ? `Dans l'album de ${lien}.` : "Dans l'album."}
                      </span>
                    </>
                  )}
                </div>
              ) : null}
              {/* Ce qui était déjà là, par cas, dès que le serveur l'a dit (pendant l'envoi aussi). */}
              {phrasesLot.map((t) => (
                <p key={t} className="ec-dp-note">
                  {t}
                </p>
              ))}
              {!enCours && vue.erreurs ? (
                <p className="ec-dp-note ec-dp-note--refus">
                  {en
                    ? `${vue.erreurs} photo${vue.erreurs > 1 ? "s" : ""} couldn’t be sent.`
                    : `${vue.erreurs} photo${vue.erreurs > 1 ? "s" : ""} n'${vue.erreurs > 1 ? "ont" : "a"} pas pu partir.`}
                </p>
              ) : null}
              {bilanVisible && lot.refusees ? (
                <p className="ec-dp-note">
                  {en ? `${lot.refusees} photo${lot.refusees > 1 ? "s" : ""} not accepted:` : `${lot.refusees} photo${lot.refusees > 1 ? "s" : ""} refusée${lot.refusees > 1 ? "s" : ""} :`}
                </p>
              ) : null}
              {(bilanVisible ? lot.raisons : []).map((r) => (
                <p key={r} className="ec-dp-note ec-dp-note--refus">
                  {tr(r)}
                </p>
              ))}
              {vue.horsLigne ? <p className="ec-dp-note">{t("Connexion perdue. Reprise automatique.", "Connection lost. Resuming automatically.")}</p> : null}
              {vue.serveurLent ? <p className="ec-dp-note">{t("Serveur lent. Reprise automatique.", "Server slow. Resuming automatically.")}</p> : null}
              {/* Les vidéos écartées se disent pendant l'envoi (planche 7B) ; le merci (7C) ne les redit pas. */}
              {(enCours || !termine ? ignores : []).map((t) => (
                <p key={t} className="ec-dp-note ec-dp-note--refus">
                  {t}
                </p>
              ))}
              {vue.ferme ? (
                <p className="ec-dp-note ec-dp-note--refus">{tr(vue.ferme)}</p>
              ) : enCours ? (
                props.ajouter ? (
                  <button type="button" className="ec-dp-lien ec-dp-bas-ajout" onClick={ajouter}>
                    {t("Ajouter d'autres photos", "Add more photos")}
                  </button>
                ) : null
              ) : (
                <>
                  {vue.erreurs ? (
                    <button type="button" className="ec-dp-bouton ec-dp-bouton--clair" onClick={() => props.moteur?.reessayer()}>
                      {t("Réessayer", "Try again")} ({vue.erreurs})
                    </button>
                  ) : null}
                  {/* 2A : l'envoi coupé, dit en quatre mots ; « Reprendre » rouvre le choix (les mêmes photos repartent
                      sur leur ligne, la place qu'elles réservent ne bloque donc pas le bouton). */}
                  {coupees ? <p className="ec-dp-note ec-dp-note--refus">{ligneReste(coupees, place, tu)}</p> : null}
                  {props.ajouter ? (
                    <button
                      type="button"
                      className="ec-dp-bouton"
                      onClick={() => {
                        /* Actif même quand tout est parti : il dit pourquoi, au lieu de se taire grisé. */
                        if (plein && !coupees) setAnnonce({ titre: ligneReste(0, place, tu).replace(/^./, (c) => c.toUpperCase()), texte: "" });
                        else ajouter();
                      }}
                    >
                      <IcoPlus />
                      {en ? <>{coupees ? BOUTON_REPRENDRE : "Add photos"}</> : <>{coupees ? BOUTON_REPRENDRE : "Ajouter des photos"}</>}
                    </button>
                  ) : null}
                  {/* « Photos seulement » est parti (10/12) : le sélecteur n'accepte que des photos de toute façon. Reste la place, s'il y a une limite (« sans limite » est déjà dit en haut). */}
                  {coupees || droit || typeof place !== "number" ? null : <p className="ec-dp-reste">{ligneReste(0, place, tu)}</p>}
                </>
              )}
              </>
              )}
          </div>
        </div>
      )}

      {indexOuvert >= 0 ? (
        <Regard
          photos={ouvrables}
          index={indexOuvert}
          changer={(i) => setOuverte(ouvrables[i]?.id ?? null)}
          fermer={() => setOuverte(null)}
          supprimer={
            peutSupprimer && !enCours
              ? (x) => setASupprimer({ photo: x, ensuite: (ouvrables[indexOuvert + 1] ?? ouvrables[indexOuvert - 1])?.id ?? null })
              : null
          }
          enPause={feuille}
        />
      ) : null}

      {feuille ? (
        <div className="ec-dp-voile" onClick={fermerFeuille}>
          <div className="ec-dp-feuille" role="dialog" aria-modal="true" aria-labelledby="ec-dp-feuille-titre" onClick={(e) => e.stopPropagation()}>
            <span className="ec-dp-poignee" aria-hidden="true" />
            <h2 id="ec-dp-feuille-titre" className="ec-dp-feuille-titre">
              {t("Supprimer cette photo ?", "Delete this photo?")}
            </h2>
            {en ? <p className="ec-dp-texte">Removed from the album and the magazine.</p> : <p className="ec-dp-texte">Hors album et magazine.</p>}
            {suppression.erreur ? <p className="ec-dp-note ec-dp-note--refus">{suppression.erreur}</p> : null}
            <button type="button" className="ec-dp-bouton ec-dp-bouton--plein-danger" disabled={suppression.enCours} onClick={() => void supprimer()}>
              <IcoCorbeille />
              {suppression.enCours ? t("Suppression…", "Deleting…") : t("Supprimer la photo", "Delete photo")}
            </button>
            <button type="button" className="ec-dp-bouton ec-dp-bouton--clair" disabled={suppression.enCours} onClick={fermerFeuille}>
              {t("Garder", "Keep")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
