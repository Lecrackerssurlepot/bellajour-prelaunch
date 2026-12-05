/**
 * Le jeu de démonstration.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * POURQUOI IL EXISTE
 *
 * Le back-office ne se juge pas sur une capture : il se juge sur un lundi
 * matin. Or en production il n'y a qu'une poignée de dossiers, tous dans le
 * même état, et on ne voit donc jamais l'écran qui compte — celui où deux
 * dossiers sont en retard, trois attendent une couverture et un vient d'être
 * payé.
 *
 * Ces neuf dossiers couvrent les neuf états, avec des âges choisis pour que
 * le tri par urgence ait quelque chose à trier. Ils passent par les MÊMES
 * composants et le MÊME calcul d'urgence que les vrais : ce n'est pas une
 * maquette, c'est l'outil, avec d'autres données.
 *
 * Rien ici ne touche la base. Le panneau d'action détecte le mode et
 * n'appelle aucune route (cf. PanneauAction, `demo`).
 * ══════════════════════════════════════════════════════════════════════════
 */

/* Le prix vient de la PAGINATION depuis le 10/09/2026, plus du palier : les
   fixtures dérivent donc leurs montants de `nbPages`, comme le serveur. Le
   `palier` de chaque dossier reste posé — c'est le bucket hérité qu'on écrit
   toujours en base, et la démo doit montrer un dossier réaliste. */
import { eurosPourPages } from "@/lib/atelier/grille";
import { ETAPE_ETAT, LIBELLE_ETAT, actionsDepuis, type Etat } from "@/lib/atelier/transitions";
import { compter, comparerUrgence, urgencePour, etapeDepot, type EtapeDepot } from "@/lib/atelier/urgence";
import { raconter } from "@/lib/atelier/recit";
import { COVER_MODELS } from "@/app/(atelier)/composer/coverModels";
import { dernierMailParti, depuisEnMots, evaluerRelance } from "@/lib/atelier/relance";
import { OBJET_MAIL, type CodeMail } from "@/lib/atelier/mails";
import { construireParcours } from "@/lib/atelier/parcours";
import { prochaineEtape } from "@/lib/atelier/prochaineEtape";
import { releverArrivees } from "@/lib/atelier/arrivees";
import { verdictSuppression } from "@/lib/atelier/archive";
import { COLONNES } from "../donnees";
import type { Fiche, LigneDossier, VueListe } from "../types";

/* En démonstration, la règle d'envoi n'est pas rejouée : on montre le mail
   attendu à l'arrivée de chaque état. Sur un vrai dossier, c'est `codesPour`
   qui tranche (cf. donnees.ts, mailDeLAction). */
const MAIL_A_L_ARRIVEE: Partial<Record<Etat, string>> = {
  photos_recues: "M1",
  photos_insuffisantes: "M9",
  apercu_pret: "M3",
  maquette_prete: "M5",
  en_production: "M6",
  expediee: "M7",
  livree: "M7b",
};

/* Des jetons de 32 caractères, comme les vrais : la fiche de démonstration
   se partage par URL et doit avoir la même tête qu'un vrai lien. */
const T = (n: string) => (n + "0".repeat(32)).slice(0, 32);

type Graine = {
  token: string;
  titre: string;
  prenom: string;
  email: string;
  telephone: string;
  occasion: string;
  histoire: string;
  etat: Etat;
  nbPhotos: number;
  nbPages: number | null;
  palier: "p30" | "p40" | "p45" | null;
  /** Heures écoulées depuis l'entrée dans l'état courant. */
  depuis: number;
  /** Jours depuis l'ouverture du dossier. */
  ouvertIlYA: number;
  paye?: boolean;
  rembourse?: boolean;
  dom?: boolean;
  fondatrice?: number;
  /** Qui a le dossier en main, pour montrer la marque en démonstration. */
  enCharge?: string;
  /**
   * Ce que le client a répondu sur sa couverture (T-093, 11/09/2026).
   *
   * Un seul dossier de la démonstration en porte un, et c'est voulu : le tag
   * doit se voir DANS une liste où la plupart des lignes n'en ont pas,
   * sinon on met au point sur un écran qui n'existera jamais. Le rang 1 (la
   * seconde couverture) plutôt que 0 : un rang 0 mal affiché passerait pour
   * un « pas de choix » sans qu'on s'en aperçoive.
   */
  choixCouverture?: { rang: number } | { indifferent: true };
  /**
   * Photos montées, bouton final jamais cliqué (cf. urgence.ts, etapeDepot).
   * Cas réel du 25/08 : sans lui, la démonstration ne montre jamais l'état
   * où le compteur de photos et l'avancement réel se contredisent.
   */
  depotAbandonne?: boolean;
  /**
   * À l'état 4, le client a noté des retouches (T2-13) : la balle revient
   * chez nous. Un seul dossier le porte, pour que la boîte du jour et la pile
   * « À nous » montrent le cas où un dossier « chez le client » remonte.
   */
  retouches?: boolean;
  /** T-113 : archivé il y a N heures. Un seul, pour voir le filtre « Archivés ». */
  archiveIlYA?: number;
  /**
   * T-156 : tout ou partie du lot se retrouve, au fichier près, dans le
   * dossier d'une autre graine (`chez` = son token). Un seul dossier, pour
   * voir la remarque de la carte des photos sans base : c'est le cas du
   * 06/10, un lot entier d'une autre cliente.
   */
  lotAilleurs?: { chez: string; photos: number };
};

const GRAINES: Graine[] = [
  {
    token: T("demo1"),
    titre: "Notre été à Séville",
    prenom: "Camille",
    email: "camille.reynaud@example.com",
    telephone: "06 12 34 56 78",
    occasion: "Un voyage à deux",
    histoire:
      "Dix jours en juillet, avec une chaleur à ne pas sortir avant sept heures du soir. On a marché des kilomètres dans Triana, on s'est perdus deux fois, et on a mangé les mêmes churros tous les matins au même comptoir. La photo que je préfère, c'est celle où il rit sur le pont de Isabel II, parce qu'il ne rit jamais sur les photos.",
    etat: "payee",
    nbPhotos: 74,
    nbPages: 34,
    palier: "p40",
    depuis: 96,
    ouvertIlYA: 9,
    paye: true,
  },
  {
    token: T("demo2"),
    titre: "Jeanne a un an",
    prenom: "Marion",
    email: "marion.leclerc@example.com",
    telephone: "06 98 76 54 32",
    occasion: "Le premier anniversaire",
    histoire:
      "Une année entière en photos. Il y a la maternité, les premiers bains, la maison de ma mère en Bretagne au mois d'août, et le gâteau qu'elle a écrasé avec les deux mains. Beaucoup d'intérieur, beaucoup de lumière chaude. Ses deux grands frères sont sur presque toutes, j'aimerais qu'on ne les oublie pas.",
    etat: "photos_recues",
    nbPhotos: 63,
    nbPages: null,
    palier: null,
    depuis: 61,
    ouvertIlYA: 3,
  },
  {
    token: T("demo3"),
    titre: "La maison de Kerlouan",
    prenom: "Élise",
    email: "elise.bertin@example.com",
    telephone: "07 61 20 44 09",
    occasion: "Une maison de famille",
    histoire:
      "Mes grands-parents l'ont vendue en mai. Trente ans d'étés dans le même jardin. J'ai récupéré les albums de ma mère et scanné ce que j'ai pu, il y a du très vieux et du très récent mélangés.",
    etat: "photos_recues",
    nbPhotos: 41,
    nbPages: null,
    palier: null,
    depuis: 14,
    ouvertIlYA: 1,
    lotAilleurs: { chez: T("demo1"), photos: 41 },
  },
  {
    token: T("demo4"),
    titre: "Le mariage de Léa et Sam",
    prenom: "Léa",
    email: "lea.marchand@example.com",
    telephone: "06 44 55 66 77",
    occasion: "Un mariage",
    histoire:
      "Cent quatre-vingts invités, une grange dans le Gers, et un orage à vingt-deux heures qui a tout fait rentrer d'un coup. Le photographe nous a rendu neuf cents photos, on a essayé d'en garder les plus vraies.",
    etat: "apercu_pret",
    nbPhotos: 88,
    nbPages: 44,
    palier: "p45",
    /* 96 h et non 52 : le silence minimum entre deux relances est passé à
       72 h le 11/09, et la démonstration doit continuer à montrer un bouton
       « Relancer » ACTIF à côté du bouton éteint. Un écran de démonstration
       où aucune action n'est possible ne démontre rien. */
    depuis: 96,
    ouvertIlYA: 6,
    fondatrice: 7,
    choixCouverture: { rang: 1 },
  },
  {
    token: T("demo5"),
    titre: "Trois semaines au Japon",
    prenom: "Hugo",
    email: "hugo.vidal@example.com",
    telephone: "06 23 45 67 89",
    occasion: "Un voyage",
    histoire: "Tokyo, Kanazawa, Kyoto. Beaucoup de trains, beaucoup de pluie, aucun regret.",
    etat: "maquette_prete",
    nbPhotos: 96,
    nbPages: 48,
    retouches: true,
    palier: "p45",
    depuis: 40,
    ouvertIlYA: 14,
    paye: true,
  },
  {
    token: T("demo6"),
    titre: "Pour les 70 ans de papa",
    prenom: "Sophie",
    email: "sophie.nguyen@example.com",
    telephone: "06 11 22 33 44",
    occasion: "Un anniversaire",
    histoire: "On lui offre le 12 octobre, en famille. Il ne sait rien.",
    etat: "validee",
    nbPhotos: 52,
    nbPages: 30,
    palier: "p40",
    depuis: 30,
    ouvertIlYA: 19,
    paye: true,
  },
  {
    token: T("demo7"),
    titre: "L'année du déménagement",
    prenom: "Anaïs",
    email: "anais.pereira@example.com",
    telephone: "06 55 44 33 22",
    occasion: "Une année",
    histoire: "De Lille à Saint-Denis de La Réunion, avec deux chats et beaucoup de cartons.",
    etat: "en_production",
    nbPhotos: 58,
    nbPages: 36,
    palier: "p40",
    depuis: 26,
    ouvertIlYA: 24,
    paye: true,
    dom: true,
  },
  {
    token: T("demo8"),
    titre: "Le dernier été de Gribouille",
    prenom: "Thomas",
    email: "thomas.andre@example.com",
    telephone: "06 77 88 99 00",
    occasion: "Un souvenir",
    histoire: "Quinze ans de chat. Il est parti en juin, on voulait quelque chose de beau.",
    etat: "expediee",
    nbPhotos: 39,
    nbPages: 24,
    palier: "p30",
    depuis: 48,
    ouvertIlYA: 28,
    paye: true,
  },
  {
    token: T("demo9"),
    titre: "Marseille, encore",
    prenom: "Inès",
    email: "ines.moreau@example.com",
    telephone: "06 10 20 30 40",
    occasion: "Un week-end",
    histoire: "Le même week-end, tous les ans, depuis six ans.",
    etat: "photos_insuffisantes",
    nbPhotos: 11,
    nbPages: null,
    palier: null,
    depuis: 20,
    ouvertIlYA: 2,
  },
  {
    token: T("demoA"),
    titre: "Sans titre",
    prenom: "Claire",
    email: "claire.dumas@example.com",
    telephone: "",
    occasion: "Une naissance",
    histoire: "",
    etat: "photos_recues",
    nbPhotos: 0,
    nbPages: null,
    palier: null,
    depuis: 30,
    ouvertIlYA: 1,
  },
  {
    token: T("demoD"),
    titre: "Joëlle, quatre-vingts ans",
    prenom: "Sophie",
    email: "sophie.leroy@example.com",
    telephone: "06 22 33 44 55",
    occasion: "Un anniversaire",
    histoire: "Toute la famille pour ses quatre-vingts ans, dans le jardin de Vendée.",
    etat: "photos_recues",
    nbPhotos: 55,
    nbPages: null,
    palier: null,
    depuis: 26,
    ouvertIlYA: 1,
    depotAbandonne: true,
    enCharge: "louis",
  },
  {
    token: T("demoB"),
    titre: "Le tour du Mont-Blanc",
    prenom: "Paul",
    email: "paul.girard@example.com",
    telephone: "06 60 70 80 90",
    occasion: "Une randonnée",
    histoire: "Sept jours, sept refuges. Remboursé à sa demande, il repassera commande plus tard.",
    etat: "payee",
    nbPhotos: 47,
    nbPages: 30,
    palier: "p40",
    depuis: 12,
    ouvertIlYA: 5,
    paye: true,
    rembourse: true,
  },
  {
    token: T("demoC"),
    titre: "Nos dimanches",
    prenom: "Fatou",
    email: "fatou.sarr@example.com",
    telephone: "06 30 40 50 60",
    occasion: "Une année",
    histoire: "Un an de dimanches au parc, avec les mêmes trois enfants qui grandissent.",
    etat: "livree",
    nbPhotos: 66,
    nbPages: 40,
    palier: "p45",
    depuis: 120,
    ouvertIlYA: 41,
    paye: true,
  },
];

/* T-113 — le dossier de test qu'on a mis de côté. C'est le cas d'usage
   exact de l'archivage : un essai du parcours, à retirer de la table de
   travail sans le perdre tout de suite. */
GRAINES.push({
  token: T("demoE"),
  titre: "Test du 12 septembre",
  prenom: "Mathias",
  email: "mdurand+test@example.com",
  telephone: "06 00 00 00 00",
  occasion: "Un essai",
  histoire: "Un parcours de test, du questionnaire au paiement, pour vérifier que tout tient.",
  etat: "apercu_pret",
  nbPhotos: 12,
  nbPages: 24,
  palier: "p30",
  depuis: 40,
  ouvertIlYA: 2,
  archiveIlYA: 30,
});

const H = 3_600_000;
const J = 86_400_000;

function ligneDe(g: Graine, maintenant: Date): { ligne: LigneDossier; urgence: ReturnType<typeof urgencePour> } {
  const etatMajLe = new Date(maintenant.getTime() - g.depuis * H).toISOString();
  const createdAt = new Date(maintenant.getTime() - g.ouvertIlYA * J).toISOString();
  /* Un dossier sans photo n'a pas terminé son dépôt : la graine « Sans
     titre » (0 photo) passait pour un dépôt terminé et s'affichait dans « À
     faire » avec un compte à rebours de 48 h, c'est-à-dire exactement la
     confusion du 27/08 que la démo doit MONTRER, pas reproduire. */
  const depot: EtapeDepot =
    g.etat === "photos_recues"
      ? etapeDepot(g.depotAbandonne || g.nbPhotos === 0 ? null : true, g.nbPhotos)
      : "termine";
  const retouches = g.etat === "maquette_prete" && Boolean(g.retouches);
  const urgence = urgencePour(g.etat, etatMajLe, maintenant, { depot, retouches });
  const prochaine = prochaineEtape(g.etat, { depot, retouches });

  /* Le dernier mail de la démonstration : celui que l'état d'ARRIVÉE a fait
     partir, daté de l'entrée dans l'état. Il donne à la colonne « Dernier
     mot » et à la relance manuelle de quoi se prononcer — sans lui, la démo
     montrerait une colonne vide et un bouton toujours allumé, c'est-à-dire
     l'inverse de ce qu'il faut montrer.
     Les dossiers récents tombent donc sous le délai de 48 h et affichent le
     bouton ÉTEINT avec sa raison : c'est le cas le plus utile à voir. */
  const envoyes = new Map<string, string>(
    MAIL_A_L_ARRIVEE[g.etat] ? [[MAIL_A_L_ARRIVEE[g.etat]!, etatMajLe]] : [],
  );
  const relance = evaluerRelance({
    etat: g.etat,
    depot,
    paye: Boolean(g.paye),
    emailRebond: false,
    email: g.email,
    envoyes,
    maintenant,
  });
  const dernier = dernierMailParti(envoyes);

  return {
    urgence,
    ligne: {
      numeroId: g.token,
      token: g.token,
      titre: g.titre === "Sans titre" ? null : g.titre,
      prenom: g.prenom,
      email: g.email,
      etat: g.etat,
      etape: ETAPE_ETAT[g.etat],
      libelleEtat: LIBELLE_ETAT[g.etat],
      nbPhotos: g.nbPhotos,
      nbPages: g.nbPages,
      euros: eurosPourPages(g.nbPages),
      /* La démo joue des dossiers français : c'est le cas normal, et le
         champ « Pays de livraison » de la publication s'y trouve prérempli
         comme sur un vrai dossier ouvert après le 10/09. */
      pays: "FR",
      /* ⚠️ AUCUN PORT INVENTÉ DANS LA DÉMONSTRATION. Un tarif de livraison
         vient d'un devis Cloudprinter (lot 6), pas d'une constante : écrire
         un montant ici ferait lire à l'atelier un chiffre que personne n'a
         décidé (interdit nº5). `null` est exactement ce que montre un vrai
         dossier pas encore devisé. */
      livraisonCentimes: null,
      createdAt,
      etatMajLe,
      urgence: {
        pile: urgence.pile,
        libelle: urgence.libelle,
        promesse: urgence.promesse,
        enRetard: urgence.pile === "retard",
        age: urgence.age,
      },
      prochaine,
      archiveLe: g.archiveIlYA !== undefined ? new Date(maintenant.getTime() - g.archiveIlYA * H).toISOString() : null,
      depot,
      enCharge: g.enCharge ?? null,
      paye: Boolean(g.paye),
      rembourse: Boolean(g.rembourse),
      /* La démo ne met en scène aucun rebond : elle sert à montrer le
         parcours nominal, pas ses pannes. */
      emailRebond: false,
      couvertureChoisie: g.choixCouverture ?? null,
      /* En démonstration, « nouveau » = arrivé dans les deux derniers jours
         et jamais ouvert : on veut voir le badge, pas simuler une table. */
      nouveau: g.archiveIlYA === undefined && depot === "termine" && g.ouvertIlYA <= 2,
      relance: relance.possible
        ? {
            possible: true,
            libelle: relance.libelle,
            objet: OBJET_MAIL[relance.code],
            rang: relance.rang,
          }
        : { possible: false, raison: relance.raison, pertinent: relance.pertinent },
      dernierMot: {
        depuis: dernier ? depuisEnMots(dernier.iso, maintenant) : null,
        quoi: dernier ? (OBJET_MAIL[dernier.code as CodeMail] ?? null) : null,
        rebond: false,
      },
      actions: actionsDepuis(g.etat).map((a) => ({
        cle: a.cle,
        libelle: a.libelle,
        explication: a.explication,
        vers: a.vers,
        /* La démonstration montre le cas nominal : tous les templates posés,
           et le mail de l'état d'arrivée sur le point de partir. */
        mail: MAIL_A_L_ARRIVEE[a.vers] ? { code: MAIL_A_L_ARRIVEE[a.vers]!, absent: false } : null,
        note: a.note,
      })),
    },
  };
}

export function listeDemo(qui: string): VueListe {
  const maintenant = new Date();
  const evaluees = GRAINES.map((g) => ligneDe(g, maintenant));
  evaluees.sort((a, b) => comparerUrgence(a.urgence, b.urgence));
  /* Un dossier archivé ne compte nulle part : ni la boîte, ni le bandeau. */
  const vivants = evaluees.filter((e) => !e.ligne.archiveLe);

  /* Un fil d'activité fabriqué : sans lui, la démonstration montrerait un
     encart vide là où, en vrai, se lit la journée de l'atelier. */
  const ilYA = (h: number) => new Date(maintenant.getTime() - h * 3_600_000).toISOString();
  const activite: VueListe["activite"] = [
    { t: T("demo1"), titre: "Notre été à Séville", h: 2, type: "etat_change", p: { vers: "payee", euros: 40 } },
    { t: T("demo1"), titre: "Notre été à Séville", h: 2, type: "mail_envoye", p: { code: "M4" } },
    { t: T("demo4"), titre: "Le mariage de Léa et Sam", h: 6, type: "mail_envoye", p: { code: "M3" } },
    {
      t: T("demo4"),
      titre: "Le mariage de Léa et Sam",
      h: 6,
      type: "etat_change",
      p: { vers: "apercu_pret", par: "Mathias", nbPages: 44, euros: 45 },
    },
    { t: T("demo9"), titre: "Marseille, encore", h: 20, type: "etat_change", p: { vers: "photos_insuffisantes", par: "Louis" } },
    { t: T("demo3"), titre: "La maison de Kerlouan", h: 14, type: "consentements", p: { consent_photos: true } },
    { t: T("demo8"), titre: "Le dernier été de Gribouille", h: 34, type: "etat_change", p: { vers: "expediee", par: "Louis", transporteur: "Colissimo" } },
  ].map((e, i) => ({
    id: `act-${i}`,
    token: e.t,
    titre: e.titre,
    createdAt: ilYA(e.h),
    recit: raconter(e.type, e.p as Record<string, unknown>),
  }));
  /* La boîte du jour passe par la VRAIE règle (releverArrivees) sur un
     journal fabriqué : la démonstration doit montrer qu'une demande sort de
     la boîte quand la balle n'est plus chez nous, pas une liste figée. Les
     heures sont choisies pour tomber dans « depuis hier » quel que soit le
     jour où on ouvre la démo (sauf un dimanche soir tard, tant pis). */
  const journal = [
    { t: T("demo3"), type: "consentements", h: 14, p: { consent_photos: true } },
    { t: T("demoB"), type: "etat_change", h: 12, p: { vers: "payee", euros: eurosPourPages(30) } },
    { t: T("demo5"), type: "retouches_demandees", h: 20, p: {} },
    { t: T("demoA"), type: "numero_cree", h: 22, p: {} },
    { t: T("demoD"), type: "numero_cree", h: 25, p: {} },
    /* Publié depuis : la balle est chez le client, la demande NE DOIT PAS
       apparaître. C'est le cas qui prouve la règle. */
    { t: T("demo4"), type: "consentements", h: 8, p: { consent_photos: true } },
  ].map((e) => ({ numeroId: e.t, type: e.type, payload: e.p, createdAt: ilYA(e.h) }));
  const parToken = new Map(evaluees.map((e) => [e.ligne.token, e.ligne]));
  const arrivees = releverArrivees(
    journal,
    vivants.map((e) => ({
      numeroId: e.ligne.token,
      etat: e.ligne.etat,
      pile: e.urgence.pile,
      depot: e.ligne.depot,
    })),
    maintenant,
  ).map((a) => {
    const l = parToken.get(a.numeroId)!;
    return {
      token: l.token,
      titre: l.titre,
      prenom: l.prenom,
      nbPhotos: l.nbPhotos,
      motif: a.motif,
      quoi: a.quoi,
      quand: a.quand,
      camp: l.prochaine.camp,
      geste: l.prochaine.geste,
      promesse: l.urgence.promesse,
    };
  });

  return {
    lignes: evaluees.map((e) => e.ligne),
    compteurs: compter(vivants.map((e) => e.urgence)),
    colonnes: COLONNES,
    enChargeAbsent: false,
    archiveAbsent: false,
    quiCle: "mathias",
    activite,
    arrivees,
    fenetre: { depuis: ilYA(34) },
    flux: {
      nouveaux: evaluees.filter((e) => e.ligne.nouveau).length,
      marqueurAbsent: false,
    },
    fetchedAt: maintenant.toISOString(),
    qui,
    demo: true,
  };
}

/* Des photos qui existent réellement dans /public : une grille de cadres gris
   ne dirait rien de ce que sera l'écran un lundi matin. */
const PHOTOS = [
  "/images/anxiete/grid-01.webp",
  "/images/anxiete/grid-02.webp",
  "/images/anxiete/grid-03.webp",
  "/images/anxiete/grid-04.webp",
  "/images/anxiete/grid-05.webp",
  "/images/anxiete/grid-06.webp",
  "/images/anxiete/float-01.webp",
  "/images/anxiete/float-02.webp",
  "/images/anxiete/float-03.webp",
  "/images/anxiete/float-04.webp",
  "/images/hero/hero-01.webp",
  "/images/hero/hero-03.webp",
];

/**
 * T-123 — ce que les douze photos de la démonstration « savent » : un
 * séjour de quatre jours à Lisbonne puis Sintra, déposé dans le désordre
 * (la dixième photo est la plus ancienne, pour que « Par date » change
 * visiblement l'ordre), un doublon (la 6e copie de la 5e), une capture
 * d'écran sans date (la 12e). Un dossier sans photo ne sait rien.
 */
const EMPREINTES_DEMO = [
  "0000000000000000", "ffffffffffffffff", "0f0f0f0f0f0f0f0f", "f0f0f0f0f0f0f0f0",
  "00ff00ff00ff00ff", "ff00ff00ff00ff00", "3333333333333333", "cccccccccccccccc",
  "5555555555555555", "aaaaaaaaaaaaaaaa", "0000ffff0000ffff", "ffff0000ffff0000",
];

function metaDemo(i: number, lu: boolean) {
  const rien = {
    largeur: null, hauteur: null, priseLe: null, appareil: null, gpsLat: null, gpsLon: null,
    empreinte: null, luminance: null, lieuVille: null, lieuPays: null, metadonneesLe: null, doublonDe: null,
  };
  if (!lu) return rien;
  const capture = i === 11;
  const jour = i === 9 ? 8 : 10 + Math.floor(i / 4);
  const heure = 9 + ((i * 3) % 9);
  const sintra = i >= 7 && i !== 9 && !capture;
  return {
    largeur: capture ? 1170 : i % 3 === 0 ? 3024 : 4032,
    hauteur: capture ? 2532 : i % 3 === 0 ? 4032 : 3024,
    priseLe: capture ? null : `2025-05-${String(jour).padStart(2, "0")}T${String(heure).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")}:00`,
    appareil: capture ? null : "Apple iPhone 15",
    gpsLat: capture ? null : sintra ? 38.7973 : 38.7223,
    gpsLon: capture ? null : sintra ? -9.3904 : -9.1393,
    /* Douze empreintes à plus de 16 bits les unes des autres, sauf la 6e,
       copie de la 5e : le seul doublon que `groupesDeDoublons` doit voir. */
    empreinte: capture ? null : EMPREINTES_DEMO[i === 5 ? 4 : i],
    luminance: capture ? 0.9 : 0.42,
    lieuVille: capture ? null : sintra ? "Sintra" : "Lisbonne",
    lieuPays: capture ? null : "Portugal",
    metadonneesLe: "2025-05-14T10:00:00.000Z",
    doublonDe: i === 5 ? "demo-4" : null,
  };
}

export function ficheDemo(token: string, maintenant = new Date()): Fiche | null {
  const g = GRAINES.find((x) => x.token === token);
  if (!g) return null;

  const { ligne } = ligneDe(g, maintenant);
  const publie = !["photos_recues", "photos_insuffisantes"].includes(g.etat);
  const il = (h: number) => new Date(maintenant.getTime() - h * H).toISOString();

  /* Le journal, reconstitué à l'envers depuis l'état courant : c'est ce qui
     rend la démonstration crédible, un dossier sans histoire ne ressemble à
     rien. */
  const journal: Array<{ type: string; payload: Record<string, unknown>; h: number }> = [
    { type: "numero_cree", payload: { occasion: g.occasion }, h: g.ouvertIlYA * 24 },
  ];
  if (g.nbPhotos > 0) {
    journal.push({ type: "consentements", payload: { consent_photos: true }, h: g.ouvertIlYA * 24 - 2 });
    journal.push({ type: "mail_envoye", payload: { code: "M1" }, h: g.ouvertIlYA * 24 - 2 });
  }
  if (publie) {
    journal.push({
      type: "etat_change",
      payload: { de: "photos_recues", vers: "apercu_pret", par: "Mathias", nbPages: g.nbPages, euros: eurosPourPages(g.nbPages) },
      h: g.depuis + 48,
    });
    journal.push({ type: "mail_envoye", payload: { code: "M3" }, h: g.depuis + 48 });
    /* Le choix du client, DANS le journal : la fiche le relit là où le vrai
       code le relit, et la ligne « Couverture choisie » a une date à
       afficher. Sans cet événement, la démonstration montrerait une réponse
       sans quand, c'est-à-dire pas la même ligne que la production. */
    if (g.choixCouverture) {
      journal.push({
        type: "couverture_choisie",
        payload: { source: "page_numero", ...g.choixCouverture },
        h: g.depuis + 30,
      });
    }
  }
  if (g.paye) {
    journal.push({ type: "etat_change", payload: { de: "apercu_pret", vers: "payee", par: "Stripe" }, h: g.depuis + 24 });
    journal.push({ type: "mail_envoye", payload: { code: "M4" }, h: g.depuis + 24 });
  }
  if (g.rembourse) {
    journal.push({ type: "remboursement", payload: { montant: eurosPourPages(g.nbPages) }, h: g.depuis + 2 });
  }
  /* L'état courant, SAUF s'il vient déjà d'être poussé au-dessus : pour un
     dossier « payée », la boucle produisait deux « Paiement reçu » à la
     suite, ce qui donnait à la démonstration l'air d'un bug du journal. */
  /* T-156 — la ligne que l'enrichissement pose quand le lot existe ailleurs. */
  if (g.lotAilleurs) {
    journal.push({
      type: "doublons_autre_dossier",
      payload: { photos: g.lotAilleurs.photos, dossiers: [{ numero_id: `demo-${g.lotAilleurs.chez}`, photos: g.lotAilleurs.photos }] },
      h: g.ouvertIlYA * 24 - 3,
    });
  }
  if (!journal.some((e) => e.payload?.vers === g.etat)) {
    journal.push({ type: "etat_change", payload: { vers: g.etat, par: "Mathias" }, h: g.depuis });
  }

  /* `h` = « il y a tant d'heures », donc le plus PETIT h est le plus récent.
     La vraie requête trie `created_at` décroissant : la démo doit lire dans
     le même sens, sinon on met au point sur un ordre qui n'existe pas. */
  const evenementsVus = journal
    .sort((a, b) => a.h - b.h)
    .map((e, i) => ({
      id: `ev-${i}`,
      type: e.type,
      payload: e.payload,
      createdAt: il(Math.max(e.h, 0)),
      recit: raconter(e.type, e.payload),
    }));

  return {
    ligne,
    parcours: construireParcours(g.etat, evenementsVus),
    occasion: g.occasion,
    histoire: g.histoire || null,
    /* Les mots de couverture (03/09) : la démo n'en met pas, comme la
       plupart des vrais dossiers — l'écran doit être juste sans eux. */
    sousTitre: null,
    motQuatrieme: null,
    /* Le style retenu à l'écran 3 (T-091). La démo en montre un : c'est un
       champ neuf, et l'endroit où il s'affiche sur la fiche ne se devine pas
       tant qu'on ne l'a pas vu. Un dossier sur trois répond « aucune
       préférence », comme dans la vraie vie — les deux rendus doivent être
       lisibles côte à côte dans la pile de démonstration. */
    modeleCouverture: g.nbPhotos % 3 === 0 ? "aucune"
      : COVER_MODELS[g.nbPhotos % COVER_MODELS.length].id,
    telephone: g.telephone || null,
    consentPhotos: !g.depotAbandonne && g.nbPhotos > 0,
    consentCommunication: g.nbPhotos > 40,
    cgvOk: Boolean(g.paye),
    cgvOkAt: g.paye ? il(g.depuis + 25) : null,
    renonciation: Boolean(g.paye),
    renonciationAt: g.paye ? il(g.depuis + 25) : null,
    palier: g.palier,
    paysLivraison: "FR",
    /* Même règle que la ligne : la démo ne chiffre aucun port. */
    livraisonCentimes: null,
    livraisonNiveau: null,
    quantite: 1,
    prixHtCentimes: null,
    /* La démo ne choisit pas de finition : comme un dossier d'avant le 11/09. */
    finition: null,
    canvaUrl: ["maquette_prete", "validee", "en_production", "expediee", "livree"].includes(g.etat)
      ? "https://www.canva.com/design/DEMO/view?mode=comment"
      : null,
    canvaTravail: publie ? "https://www.canva.com/design/DEMO/edit" : null,
    maquettePdfUrl: null,
    /* La demo ne branche pas Cloudprinter : mode manuel partout, et aucun
       PDF au coffre — la carte des fichiers d'impression ne s'affiche pas. */
    impressionFichiers: { product: null, cover: null, book: null },
    impressionUrls: { product: null, cover: null, book: null },
    souvenir: null,
    souvenirEnCours: null,
    cloudprinterOrderId: null,
    transporteur: ["expediee", "livree"].includes(g.etat) ? "Colissimo" : null,
    trackingUrl: ["expediee", "livree"].includes(g.etat)
      ? "https://www.laposte.fr/outils/suivre-vos-envois?code=6A123456789FR"
      : null,
    trackingCode: ["expediee", "livree"].includes(g.etat) ? "6A123456789FR" : null,
    /* T-134 — la graine porte `retouches`, la fiche l'ignorait : le bandeau
       T2-13 et la case « j'ai corrigé » ne se voyaient donc JAMAIS en démo,
       alors qu'un dossier de démonstration est fait pour les montrer. */
    retouchesLe: g.retouches ? il(20) : null,
    depotInitialJusqua: null,
    /* La démo ne joue pas le dépôt interrompu : `null` veut dire « aucun
       témoin », donc aucune alerte — exactement ce qu'on veut par défaut. */
    photosAttendues: null,
    doublonsAilleurs: (() => {
      const autre = g.lotAilleurs ? GRAINES.find((x) => x.token === g.lotAilleurs!.chez) : null;
      return g.lotAilleurs && autre
        ? [{
            numeroId: `demo-${autre.token}`,
            token: autre.token,
            titre: autre.titre,
            prenom: autre.prenom,
            photos: g.lotAilleurs.photos,
            le: il(g.ouvertIlYA * 24 - 3),
          }]
        : [];
    })(),
    /* T-090/T-093 — la démo joue le format normal : DEUX couvertures
       proposées (pour montrer le choix et son rang « par défaut ») et deux
       doubles pages, dans leurs gestionnaires réordonnables. Un dossier non
       publié n'a encore rien. */
    apercu: publie
      ? {
          plat: PHOTOS[10],
          plats: [PHOTOS[10], PHOTOS[11]],
          c1: null,
          c4: null,
          doubles: [PHOTOS[2], PHOTOS[3]],
          double: PHOTOS[2],
          doublesCadrage: ["", ""],
          platsCadrageDroite: ["", ""],
          platsCadrageGauche: ["", ""],
        }
      : {
          plat: null,
          plats: [],
          c1: null,
          c4: null,
          doubles: [],
          double: null,
          doublesCadrage: [],
          platsCadrageDroite: [],
          platsCadrageGauche: [],
        },
    /* La démonstration montre les DEUX réponses possibles : sur un dossier
       publié, le client a préféré la seconde couverture. Sans ligne ici,
       l'écran de démonstration n'apprendrait pas à la relire. */
    choixCouverture: publie ? (g.choixCouverture ?? null) : null,
    choixCouvertureLe:
      publie && g.choixCouverture ? il(Math.max(g.depuis + 30, 0)) : null,
    apercuBrut: publie
      ? { plat: PHOTOS[10], plats: [PHOTOS[10], PHOTOS[11]], c1: null, c4: null, doubles: [PHOTOS[2], PHOTOS[3]], double: PHOTOS[2], cadrages: {} }
      : { plat: null, plats: [], c1: null, c4: null, doubles: [], double: null, cadrages: {} },
    adresse: g.paye
      ? {
          nom: `${g.prenom} ${g.email.split("@")[0].split(".")[1] ?? ""}`.trim(),
          ligne1: g.dom ? "12 rue des Filaos" : "8 rue de la Grange aux Belles",
          ligne2: null,
          codePostal: g.dom ? "97400" : "75010",
          ville: g.dom ? "Saint-Denis" : "Paris",
          pays: "FR",
          dom: Boolean(g.dom),
          /* La démo garde le cas réel : 97400 est La Réunion, donc hors zone
             TVA de l'UE depuis le 01/10/2026 et plus desservie. C'est ce
             dossier-là qui montre le bandeau rouge dans la démo. */
          horsTvaUe: g.dom ? "DOM-COM" : null,
        }
      : null,
    stripePaymentIntent: g.paye ? "pi_3QdemoDEMO0000000000000" : null,
    photos: Array.from({ length: Math.min(g.nbPhotos, 12) }, (_, i) => ({
      id: `demo-${i}`,
      nom: `IMG_${4200 + i}.HEIC`,
      taille: 2_400_000 + i * 130_000,
      ajouteLe: null,
      url: PHOTOS[i % PHOTOS.length],
      /* La démonstration sert des images de /public : elles sont déjà légères,
         il n'y a pas de seconde version à montrer. Le repli sur `url` est
         exactement ce que fait une fiche réelle sans vignette. */
      urlVignette: null,
      /* T-123 — un séjour inventé de quatre jours à Lisbonne puis Sintra,
         déposé dans le désordre (la dixième photo est la plus ancienne),
         avec un doublon et une capture d'écran : tout ce que la fiche sait
         montrer, sur une seule grille. */
      ...metaDemo(i, g.nbPhotos > 0),
    })),
    evenements: evenementsVus,
    mails: [
      ...(g.nbPhotos > 0 ? [{ code: "M1", templateId: 27, envoyeLe: il(g.ouvertIlYA * 24 - 2) }] : []),
      ...(publie ? [{ code: "M3", templateId: 28, envoyeLe: il(g.depuis + 48) }] : []),
      ...(g.paye ? [{ code: "M4", templateId: 29, envoyeLe: il(g.depuis + 24) }] : []),
    ],
    notes: g.histoire
      ? [
          {
            id: "note-1",
            qui: "mathias",
            prenom: "Mathias",
            texte:
              "Ton chaud, beaucoup d'intérieur. Éviter les cadres blancs, ça casse la lumière.",
            createdAt: il(g.depuis + 20),
          },
          {
            id: "note-2",
            qui: "louis",
            prenom: "Louis",
            texte: "Attention : deux enfants sur les photos, ne pas en faire disparaître un.",
            createdAt: il(g.depuis + 6),
          },
        ]
      : [],
    notesIndisponibles: false,
    codeFondatrice: null,
    enChargeAbsent: false,
    origine: { valeur: null, absent: false },
    archive: {
      le: ligne.archiveLe,
      absent: false,
      suppression: verdictSuppression({
        etat: g.etat,
        archiveLe: ligne.archiveLe,
        paye: Boolean(g.paye),
        commandeImpression: false,
      }),
    },
    photosSupprimeesLe: null,
    client: {
      autres:
        g.token === T("demo1")
          ? [
              {
                token: T("demoC"),
                titre: "Nos dimanches",
                libelleEtat: LIBELLE_ETAT.livree,
                createdAt: il(41 * 24),
                euros: 45,
              },
            ]
          : [],
      totalPaye: g.paye ? (eurosPourPages(g.nbPages) ?? 0) + (g.token === T("demo1") ? 45 : 0) : 0,
      prevente: g.fondatrice
        ? {
            offerType: "founder",
            numeroFondateur: g.fondatrice,
            status: "confirmed",
            estAmbassadeur: true,
            pagesCredits: 15,
            /* La démo montre le crédit ENCORE DÛ : c'est l'écran où le
               bouton « frapper le code » se voit. */
            creditConsommeLe: null,
            creditCode: null,
          }
        : null,
    },
    actions: ligne.actions,
  };
}
