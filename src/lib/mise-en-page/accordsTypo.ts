/**
 * LES TYPES ET LES COMBOS DE POLICES (06/12, demande de Mathias) : « chaque police doit avoir plusieurs types ou catégories, et des
 * doubles combos : une police display qui va avec plein de petites polices, avec des critères pour que l'algorithme choisisse le
 * meilleur combo selon le type d'album ; le client pourra voir d'autres propositions ».
 *
 * Trois couches, toutes en DONNÉES :
 * 1. `CLASSEMENT` : chaque facette du catalogue FERMÉ de `style.ts` (31 familles, 35 facettes, aucune autre) reçoit des CATÉGORIES
 *    tirées du vocabulaire de son document Canva « MAGAZINE - FONTS » (`CATEGORIES`), des RÔLES possibles et des AMBIANCES. Chaque
 *    classement dit sur quoi il repose (famille, empattements, graisse, chasse) ; ce qui n'est pas sûr porte `aConfirmer`.
 * 2. `COMBOS_TYPO` : une police DISPLAY (le titre) et la liste des petites polices qui vont avec, chacune avec ses rôles
 *    (sous-titre, corps, légende), une note de 1 à 5 et la raison en une ligne.
 * 3. `choisirCombo(album)` : PUR et déterministe. Type d'album, ambiance (dite, sinon devinée des tags puis des couleurs), niveau
 *    graphique : le meilleur combo et trois autres propositions, variées.
 *
 * N'EST BRANCHÉ NULLE PART (ni compositeur, ni éditeur) : un réglage ne s'allume que sur le oui de Mathias. Les polices de sa liste
 * Canva absentes du catalogue sont dans `POLICES_CANVA_ABSENTES` : à acheter plus tard, jamais servies avant leur licence.
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { POLICES, policeParId } from "./style";

/* ─────────────────────────── le vocabulaire ─────────────────────────── */

/**
 * Le vocabulaire FERMÉ, ses mots à lui (« MAGAZINE - FONTS ») :
 * - titres : `peinte-surf` (« Côte d'Azur / surf, style peint »), `main-levee` (« dessin enfant, main levée »), `epaisse-moderne`
 *   (« visuels qui claquent »), `calligraphie` (« élégante, en minuscule pour sous-titre, mouvement »), `elegante-droite` (« juste
 *   milieu entre industrielle et calligraphique, ne doit pas ressembler à Vogue »), `vogue` ;
 * - `editorial` : le classique de presse (serif de magazine), titre ou texte ;
 * - sous-titre : `sous-titre-magazine` (« entre titre et corps, DA plus underground, très magazine ») ;
 * - corps : `corps-main` (« une griffonnée main »), `corps-grosse-lettre` (« une en grosse lettre »), `corps-sobre` (« une éditoriale sobre »).
 */
export const CATEGORIES = [
  "editorial", "vogue", "elegante-droite", "calligraphie", "epaisse-moderne", "peinte-surf", "main-levee",
  "sous-titre-magazine", "corps-sobre", "corps-main", "corps-grosse-lettre",
] as const;
export type CategorieTypo = (typeof CATEGORIES)[number];

export const ROLES_TYPO = ["titre", "sous-titre", "corps", "legende"] as const;
export type RoleTypo = (typeof ROLES_TYPO)[number];

/** Ses deux visages d'ambiance (« Ensoleillé » : Méditerranée, affiches club, plage ; « Nuit » : soirée, bar, noir et rouge), et le neutre. */
export const AMBIANCES = ["ensoleille", "nuit", "neutre"] as const;
export type Ambiance = (typeof AMBIANCES)[number];

/** Ce que la police EST, lu sur elle-même : c'est la preuve de chaque catégorie. */
export type Famille = "serif" | "didone" | "sans" | "sans-condensee" | "sans-arrondie" | "mono" | "script" | "manuscrite";

export type ClassementPolice = {
  id: string;
  graisse: number;
  famille: Famille;
  empattements: boolean;
  categories: readonly CategorieTypo[];
  roles: readonly RoleTypo[];
  ambiances: readonly Ambiance[];
  /** Sur quoi reposent les catégories, en une ligne. */
  pourquoi: string;
  /** Les catégories qu'on ne peut pas tenir par la police seule : à trancher par Mathias. */
  aConfirmer?: readonly CategorieTypo[];
};

const c = (
  id: string, graisse: number, famille: Famille, empattements: boolean, categories: CategorieTypo[], roles: RoleTypo[], ambiances: Ambiance[],
  pourquoi: string, aConfirmer?: CategorieTypo[],
): ClassementPolice => ({ id, graisse, famille, empattements, categories, roles, ambiances, pourquoi, ...(aConfirmer ? { aConfirmer } : {}) });

/** Les 35 facettes du catalogue, dans l'ordre de `POLICES`. Le harnais exige que chaque facette de `style.ts` soit ici, et rien d'autre. */
export const CLASSEMENT: readonly ClassementPolice[] = [
  c("bodoni-moda", 400, "didone", true, ["vogue", "editorial"], ["titre", "sous-titre"], ["nuit", "neutre"],
    "didone à fort contraste et empattements filiformes : la lettre des couvertures de mode"),
  c("hanken-grotesk", 400, "sans", false, ["corps-sobre", "sous-titre-magazine"], ["sous-titre", "corps", "legende"], ["neutre", "ensoleille"],
    "grotesque neutre, chasse normale : se tient sous un titre fort sans lui parler", ["sous-titre-magazine"]),
  c("instrument-serif", 400, "serif", true, ["editorial", "elegante-droite"], ["titre", "sous-titre"], ["neutre", "nuit"],
    "serif display étroite, contraste moyen : élégante sans la coupe de mode des didones (police nommée dans son Canva)", ["elegante-droite"]),
  c("instrument-sans", 400, "sans", false, ["corps-sobre"], ["sous-titre", "corps", "legende"], ["neutre"],
    "sans régulière de la même famille qu'Instrument Serif : le texte sobre"),
  c("marcellus", 400, "serif", true, ["elegante-droite", "editorial"], ["titre", "sous-titre"], ["ensoleille", "neutre"],
    "capitales romaines à empattements évasés (dans l'esprit des inscriptions) : droite et élégante, sans contraste de mode"),
  c("ysabeau", 400, "sans", false, ["corps-sobre", "editorial"], ["sous-titre", "corps", "legende"], ["neutre", "ensoleille"],
    "sans humaniste aux formes tirées du Garamond : sobre mais littéraire (police nommée dans son Canva)"),
  c("archivo", 400, "sans", false, ["corps-sobre", "corps-grosse-lettre"], ["corps", "legende", "sous-titre"], ["ensoleille", "neutre"],
    "grotesque régulière, large et franche, grand œil", ["corps-grosse-lettre"]),
  c("archivo", 900, "sans", false, ["epaisse-moderne"], ["titre"], ["ensoleille", "nuit"],
    "grotesque Black, très grasse : la capitale qui claque"),
  c("barlow-condensed", 900, "sans-condensee", false, ["epaisse-moderne", "sous-titre-magazine"], ["titre", "sous-titre"], ["ensoleille", "nuit"],
    "grotesque condensée Black, angles adoucis, tirée de la signalisation routière : le cousin le plus proche de Highway / FHWA de son Canva", ["sous-titre-magazine"]),
  c("barlow", 400, "sans", false, ["corps-sobre"], ["corps", "legende"], ["ensoleille", "neutre"],
    "la même famille en chasse normale : texte net et un peu technique"),
  c("anton", 400, "sans-condensee", false, ["epaisse-moderne"], ["titre"], ["nuit", "ensoleille"],
    "grotesque très condensée et grasse, d'affiche : le titre qui crie"),
  c("source-serif-4", 400, "serif", true, ["corps-sobre", "editorial"], ["corps", "legende"], ["neutre"],
    "serif de texte de transition, faite pour le long : l'éditoriale sobre"),
  c("fraunces", 900, "serif", true, ["epaisse-moderne", "peinte-surf"], ["titre"], ["ensoleille"],
    "serif Black aux formes molles et rondes, années 70 : épaisse mais chaude, d'affiche de plage", ["peinte-surf"]),
  c("work-sans", 400, "sans", false, ["corps-sobre", "corps-grosse-lettre"], ["corps", "legende", "sous-titre"], ["ensoleille", "neutre"],
    "grotesque large, à grand œil : le texte qui se lit en grosse lettre", ["corps-grosse-lettre"]),
  c("yellowtail", 400, "script", false, ["calligraphie", "peinte-surf"], ["titre", "sous-titre"], ["ensoleille"],
    "script au pinceau, liée, rétro : l'enseigne de club de plage ; en minuscule, du mouvement"),
  c("permanent-marker", 400, "manuscrite", false, ["main-levee"], ["titre", "sous-titre"], ["ensoleille", "neutre"],
    "capitales au feutre, irrégulières : le dessin à main levée, proche du geste du logo", ["main-levee"]),
  c("space-grotesk", 400, "sans", false, ["sous-titre-magazine", "corps-sobre"], ["sous-titre", "corps", "legende"], ["nuit", "neutre"],
    "grotesque aux formes tirées d'une chasse fixe : la note underground qui fait magazine"),
  c("caveat", 700, "manuscrite", false, ["main-levee", "corps-main"], ["titre", "sous-titre", "corps", "legende"], ["neutre", "ensoleille"],
    "écriture cursive de stylo, grasse : la griffonnée main, lisible en texte court"),
  c("lora", 400, "serif", true, ["corps-sobre", "editorial"], ["corps", "legende"], ["neutre"],
    "serif de texte aux courbes calligraphiques : le corps doux"),
  c("nunito", 400, "sans-arrondie", false, ["corps-grosse-lettre"], ["corps", "legende", "sous-titre"], ["ensoleille", "neutre"],
    "sans aux terminaisons arrondies, grand œil : la grosse lettre amicale"),
  c("nunito", 900, "sans-arrondie", false, ["epaisse-moderne"], ["titre"], ["ensoleille"],
    "la même en Black : épaisse et ronde, plus douce qu'une grotesque"),
  c("alegreya", 700, "serif", true, ["editorial", "calligraphie"], ["titre", "sous-titre"], ["neutre", "ensoleille"],
    "serif au dessin calligraphique, en gras : livresque et vivante", ["calligraphie"]),
  c("alegreya-sans", 400, "sans", false, ["corps-sobre"], ["corps", "legende", "sous-titre"], ["neutre"],
    "sans humaniste de la même famille : le texte calme"),
  c("ibm-plex-sans-condensed", 400, "sans-condensee", false, ["sous-titre-magazine", "corps-sobre"], ["sous-titre", "corps", "legende"], ["nuit", "neutre"],
    "grotesque condensée, industrielle : le surtitre qui fait journal"),
  c("ibm-plex-sans-condensed", 600, "sans-condensee", false, ["sous-titre-magazine", "epaisse-moderne"], ["titre", "sous-titre"], ["nuit"],
    "la même en demi-gras : titre industriel, pas épais au point de claquer", ["epaisse-moderne"]),
  c("ibm-plex-mono", 400, "mono", true, ["sous-titre-magazine"], ["sous-titre", "legende"], ["nuit"],
    "chasse fixe à empattements de machine : la DA underground, l'heure, le lieu, le repère"),
  c("libre-caslon-display", 400, "serif", true, ["editorial", "elegante-droite"], ["titre", "sous-titre"], ["neutre", "nuit"],
    "Caslon de titrage, contraste fin : la presse classique, droite sans être de mode"),
  c("libre-franklin", 400, "sans", false, ["corps-sobre", "sous-titre-magazine"], ["sous-titre", "corps", "legende"], ["neutre"],
    "grotesque américaine de presse (Franklin Gothic) : la voix des magazines d'information"),
  c("italiana", 400, "didone", true, ["vogue", "elegante-droite"], ["titre"], ["neutre", "nuit"],
    "didone maigre, capitales hautes : le chic de mode, seulement en grand corps"),
  c("jost", 400, "sans", false, ["corps-sobre"], ["corps", "legende", "sous-titre"], ["neutre", "ensoleille"],
    "géométrique dans l'esprit Futura : nette, aérée"),
  c("jost", 700, "sans", false, ["epaisse-moderne", "sous-titre-magazine"], ["titre", "sous-titre"], ["neutre", "ensoleille"],
    "géométrique grasse : directe, très magazine en capitales espacées", ["sous-titre-magazine"]),
  c("inter-tight", 800, "sans", false, ["epaisse-moderne"], ["titre"], ["nuit", "neutre"],
    "grotesque serrée ExtraBold : le titre contemporain, dense"),
  c("newsreader", 400, "serif", true, ["corps-sobre", "editorial"], ["corps", "legende", "sous-titre"], ["neutre", "nuit"],
    "serif de presse dessinée pour le long texte : l'éditoriale par excellence"),
  c("eb-garamond", 400, "serif", true, ["editorial", "corps-sobre"], ["titre", "sous-titre", "corps"], ["neutre"],
    "Garamond : le livre, intime ; en capitales espacées, un titre calme"),
  c("gravitas-one", 400, "didone", true, ["epaisse-moderne", "vogue"], ["titre"], ["nuit", "neutre", "ensoleille"],
    "fat face : capitales display très larges et très grasses à empattements, sa couverture à lui", ["vogue"]),
];

const cle = (id: string, graisse: number): string => `${id}|${graisse}`;
const CLASSEMENT_PAR_CLE: ReadonlyMap<string, ClassementPolice> = new Map(CLASSEMENT.map((x) => [cle(x.id, x.graisse), x]));
export const classementDe = (id: string, graisse: number): ClassementPolice | null => CLASSEMENT_PAR_CLE.get(cle(id, graisse)) ?? null;

/** Les facettes du catalogue de `style.ts`, à classer toutes. */
export const facettesDuCatalogue = (): { id: string; graisse: number }[] =>
  POLICES.flatMap((p) => Object.keys(p.graisses).map((g) => ({ id: p.id, graisse: Number(g) })));

/**
 * Les polices nommées dans son Canva « MAGAZINE - FONTS » qui NE SONT PAS au catalogue (lu le 06/12 dans `style.ts`) : à acheter ou à
 * licencier plus tard. `assets/typo/` n'est pas une réserve de webfonts : aucune n'est servie avant sa licence.
 * Ysabeau et Instrument (Serif et Sans) y sont déjà.
 */
export const POLICES_CANVA_ABSENTES: readonly { nom: string; proche?: string }[] = [
  { nom: "Highway", proche: "barlow-condensed" },
  { nom: "FHWA Série", proche: "barlow-condensed" },
  { nom: "Aileron", proche: "hanken-grotesk" },
  { nom: "Libertinus", proche: "source-serif-4" },
  { nom: "Amarna" },
  { nom: "Tenor", proche: "marcellus" },
  { nom: "Muro slant" },
  { nom: "Oddval" },
  { nom: "OliJo" },
];

/* ─────────────────────────── les combos ─────────────────────────── */

/** Les types d'album : ceux qu'on vend. `typeDuProfil` y range les six profils du compositeur. */
export const TYPES_ALBUM = ["voyage", "plage", "ville", "fete", "famille", "mariage", "sport", "enfance", "couple", "annee"] as const;
export type TypeAlbum = (typeof TYPES_ALBUM)[number];

export type NiveauGraphique = 1 | 2 | 3;

/** Une petite police d'un combo : ses rôles dans CE combo, sa note (1 à 5) et pourquoi, en une ligne. */
export type PetitePolice = { id: string; graisse: number; roles: readonly RoleTypo[]; note: 1 | 2 | 3 | 4 | 5; raison: string };

export type ComboTypo = {
  /** Stable : `TC-01`… jamais renuméroté. */
  id: string;
  nom: string;
  titre: { id: string; graisse: number; capitales: boolean };
  petites: readonly PetitePolice[];
  ambiances: readonly Ambiance[];
  /** 1 sobre, 2 décalé, 3 très stylé : le geste du combo. */
  niveau: NiveauGraphique;
  /** À quel point le combo sert chaque type d'album (0 absent, 3 fait pour). */
  affinites: Partial<Readonly<Record<TypeAlbum, 1 | 2 | 3>>>;
  /** La paire fermée de `style.ts` dont il est l'élargissement, s'il y en a une (le jour du branchement, le pont). */
  paire?: string;
};

const p = (id: string, graisse: number, roles: RoleTypo[], note: PetitePolice["note"], raison: string): PetitePolice => ({ id, graisse, roles, note, raison });

/** Dix-neuf combos : un par police qui sait tenir un titre. Les petites sont les seules polices du catalogue. */
export const COMBOS_TYPO: readonly ComboTypo[] = [
  {
    id: "TC-01", nom: "Couverture de mode", titre: { id: "bodoni-moda", graisse: 400, capitales: true }, paire: "T-01",
    ambiances: ["nuit", "neutre"], niveau: 2, affinites: { mariage: 3, ville: 3, couple: 2, voyage: 2, fete: 1 },
    petites: [
      p("hanken-grotesk", 400, ["corps", "legende"], 5, "grotesque neutre : laisse tout le contraste au Bodoni"),
      p("ibm-plex-mono", 400, ["sous-titre", "legende"], 4, "la chasse fixe casse le chic : surtitre underground sous la didone"),
      p("newsreader", 400, ["corps"], 4, "serif de presse plus calme : un long texte qui reste dans le registre"),
      p("jost", 700, ["sous-titre"], 3, "capitales géométriques espacées : un surtitre net entre deux mondes"),
      p("libre-franklin", 400, ["legende", "corps"], 3, "la grotesque de presse : légende sèche, efficace"),
    ],
  },
  {
    id: "TC-02", nom: "Fat face", titre: { id: "gravitas-one", graisse: 400, capitales: true },
    ambiances: ["nuit", "neutre", "ensoleille"], niveau: 3, affinites: { voyage: 3, famille: 2, annee: 2, ville: 2, fete: 2, couple: 2, plage: 1 },
    petites: [
      p("newsreader", 400, ["corps", "legende"], 5, "serif de texte fine : le seul contrepoids possible à une fat face"),
      p("ibm-plex-sans-condensed", 400, ["sous-titre", "legende"], 5, "condensée industrielle : surtitre très magazine sous une capitale large"),
      p("hanken-grotesk", 400, ["corps", "legende"], 4, "grotesque neutre : aucun conflit avec les empattements massifs"),
      p("space-grotesk", 400, ["sous-titre"], 4, "grotesque à détails de chasse fixe : la note underground"),
      p("eb-garamond", 400, ["corps"], 3, "Garamond : chaleur livresque, au risque de deux serifs"),
    ],
  },
  {
    id: "TC-03", nom: "Lumière des lieux", titre: { id: "marcellus", graisse: 400, capitales: true }, paire: "T-03",
    ambiances: ["ensoleille", "neutre"], niveau: 1, affinites: { voyage: 3, plage: 2, mariage: 2, couple: 2, famille: 1 },
    petites: [
      p("ysabeau", 400, ["corps", "legende", "sous-titre"], 5, "humaniste aux formes de Garamond : prolonge les capitales romaines sans les copier"),
      p("jost", 400, ["corps", "legende"], 4, "géométrique aérée : la lumière, sans ornement"),
      p("ibm-plex-sans-condensed", 400, ["sous-titre"], 3, "surtitre condensé : la date et le lieu en repère"),
      p("lora", 400, ["corps"], 3, "serif douce : un texte de récit, plus littéraire"),
    ],
  },
  {
    id: "TC-04", nom: "Été pop", titre: { id: "archivo", graisse: 900, capitales: true }, paire: "T-05",
    ambiances: ["ensoleille", "nuit"], niveau: 3, affinites: { plage: 3, fete: 3, sport: 2, voyage: 2, annee: 1 },
    petites: [
      p("archivo", 400, ["corps", "legende"], 5, "la même famille en régulier : un bloc net, aucune troisième voix"),
      p("yellowtail", 400, ["sous-titre"], 4, "le pinceau en minuscule sous la Black : le mouvement de son Canva"),
      p("space-grotesk", 400, ["sous-titre", "legende"], 4, "grotesque underground : surtitre de club"),
      p("source-serif-4", 400, ["corps"], 3, "un serif de texte : le contraste classique sous l'affiche"),
    ],
  },
  {
    id: "TC-05", nom: "Route et vitesse", titre: { id: "barlow-condensed", graisse: 900, capitales: true }, paire: "T-06",
    ambiances: ["ensoleille", "nuit"], niveau: 2, affinites: { sport: 3, voyage: 2, fete: 1, plage: 1 },
    petites: [
      p("barlow", 400, ["corps", "legende"], 5, "la même famille, chasse normale : le texte de la route"),
      p("ibm-plex-mono", 400, ["sous-titre", "legende"], 4, "chasse fixe : les temps, les kilomètres, le chrono"),
      p("source-serif-4", 400, ["corps"], 3, "serif de texte : un récit plus posé sous le titre condensé"),
    ],
  },
  {
    id: "TC-06", nom: "Affiche de bande", titre: { id: "anton", graisse: 400, capitales: true }, paire: "T-07",
    ambiances: ["nuit", "ensoleille"], niveau: 3, affinites: { fete: 3, sport: 2, annee: 2, ville: 1 },
    petites: [
      p("source-serif-4", 400, ["corps", "legende"], 5, "serif de texte : le contraste net d'une affiche et d'un journal"),
      p("ibm-plex-mono", 400, ["sous-titre", "legende"], 4, "chasse fixe : l'heure de la soirée, le lieu, la DA nuit"),
      p("caveat", 700, ["sous-titre"], 3, "la griffonnée main : la blague écrite à côté de l'affiche"),
      p("work-sans", 400, ["corps"], 3, "grotesque large : un texte en grosse lettre"),
    ],
  },
  {
    id: "TC-07", nom: "Rétro soleil", titre: { id: "fraunces", graisse: 900, capitales: true }, paire: "T-08",
    ambiances: ["ensoleille"], niveau: 3, affinites: { plage: 3, voyage: 2, famille: 2, couple: 2, annee: 1 },
    petites: [
      p("work-sans", 400, ["corps", "legende"], 5, "grotesque large et claire : laisse la rondeur au titre"),
      p("yellowtail", 400, ["sous-titre"], 4, "pinceau rétro en minuscule : l'affiche de plage complète"),
      p("ysabeau", 400, ["corps", "sous-titre"], 3, "humaniste : un texte plus doux, plus littéraire"),
    ],
  },
  {
    id: "TC-08", nom: "Carte postale", titre: { id: "yellowtail", graisse: 400, capitales: false }, paire: "T-09",
    ambiances: ["ensoleille"], niveau: 2, affinites: { plage: 3, voyage: 3, couple: 2, famille: 1 },
    petites: [
      p("archivo", 400, ["corps", "legende"], 5, "grotesque franche : le pinceau a besoin d'un texte sans détour"),
      p("barlow-condensed", 900, ["sous-titre"], 4, "condensée Black en capitales : la route de la côte sous l'enseigne"),
      p("work-sans", 400, ["corps", "legende"], 4, "grotesque large : grosse lettre lisible"),
      p("jost", 400, ["corps"], 3, "géométrique : plus sage, plus Méditerranée chic"),
    ],
  },
  {
    id: "TC-09", nom: "Bande de copains", titre: { id: "permanent-marker", graisse: 400, capitales: false }, paire: "T-10",
    ambiances: ["ensoleille", "neutre"], niveau: 3, affinites: { fete: 3, annee: 2, enfance: 2, famille: 1 },
    petites: [
      p("space-grotesk", 400, ["corps", "legende", "sous-titre"], 5, "grotesque à détails de chasse fixe : tient le désordre du feutre"),
      p("nunito", 400, ["corps"], 4, "sans arrondie : la grosse lettre amicale"),
      p("ibm-plex-mono", 400, ["sous-titre", "legende"], 3, "chasse fixe : le repère, l'heure"),
    ],
  },
  {
    id: "TC-10", nom: "Carnet", titre: { id: "caveat", graisse: 700, capitales: false }, paire: "T-11",
    ambiances: ["neutre", "ensoleille"], niveau: 1, affinites: { couple: 3, enfance: 2, famille: 2, voyage: 1 },
    petites: [
      p("lora", 400, ["corps", "legende"], 5, "serif douce : la lettre recopiée au propre sous la main"),
      p("instrument-sans", 400, ["corps", "legende", "sous-titre"], 4, "sans sobre : un carnet plus moderne, le surtitre discret"),
      p("eb-garamond", 400, ["corps"], 3, "Garamond : le carnet devenu livre"),
    ],
  },
  {
    id: "TC-11", nom: "Rondeur", titre: { id: "nunito", graisse: 900, capitales: false }, paire: "T-12",
    ambiances: ["ensoleille"], niveau: 2, affinites: { enfance: 3, famille: 2, annee: 1 },
    petites: [
      p("nunito", 400, ["corps", "legende"], 5, "la même famille : une seule voix ronde"),
      p("caveat", 700, ["sous-titre", "legende"], 4, "la main d'un parent qui annote"),
      p("work-sans", 400, ["corps"], 3, "grotesque large : la grosse lettre moins ronde"),
    ],
  },
  {
    id: "TC-12", nom: "Maison de famille", titre: { id: "alegreya", graisse: 700, capitales: false }, paire: "T-13",
    ambiances: ["neutre", "ensoleille"], niveau: 1, affinites: { famille: 3, voyage: 2, annee: 2, couple: 1 },
    petites: [
      p("alegreya-sans", 400, ["corps", "legende", "sous-titre"], 5, "la sans de la même famille : texte calme, même main"),
      p("ibm-plex-sans-condensed", 400, ["sous-titre"], 3, "surtitre condensé : la date comme un repère d'archive"),
      p("lora", 400, ["corps"], 3, "serif douce : plus livresque"),
    ],
  },
  {
    id: "TC-13", nom: "Journal de nuit", titre: { id: "ibm-plex-sans-condensed", graisse: 600, capitales: false }, paire: "T-14",
    ambiances: ["nuit"], niveau: 2, affinites: { fete: 2, ville: 2, annee: 2, sport: 1 },
    petites: [
      p("ibm-plex-mono", 400, ["sous-titre", "legende"], 5, "chasse fixe de la même famille : l'heure par heure"),
      p("ibm-plex-sans-condensed", 400, ["corps"], 4, "la même en régulier : le texte industriel"),
      p("newsreader", 400, ["corps"], 3, "serif de presse : le journal, plus chaud"),
    ],
  },
  {
    id: "TC-14", nom: "Classique chaleureux", titre: { id: "libre-caslon-display", graisse: 400, capitales: false }, paire: "T-15",
    ambiances: ["neutre", "nuit"], niveau: 1, affinites: { famille: 3, annee: 3, mariage: 2, couple: 2, voyage: 1 },
    petites: [
      p("libre-franklin", 400, ["corps", "legende", "sous-titre"], 5, "la grotesque de presse américaine : le couple Caslon-Franklin des journaux"),
      p("ibm-plex-mono", 400, ["sous-titre", "legende"], 3, "chasse fixe : un surtitre plus underground"),
      p("source-serif-4", 400, ["corps"], 3, "serif de texte : tout en serif, plus livre"),
    ],
  },
  {
    id: "TC-15", nom: "Chic léger", titre: { id: "italiana", graisse: 400, capitales: true }, paire: "T-16",
    ambiances: ["neutre", "nuit"], niveau: 2, affinites: { mariage: 3, couple: 2, ville: 1 },
    petites: [
      p("jost", 400, ["corps", "legende", "sous-titre"], 5, "géométrique aérée : la maigreur du titre respectée"),
      p("yellowtail", 400, ["sous-titre"], 3, "la calligraphie en minuscule : le prénom, le mouvement"),
      p("newsreader", 400, ["corps"], 3, "serif de presse : plus éditorial, moins mode"),
    ],
  },
  {
    id: "TC-16", nom: "Éditorial moderne", titre: { id: "inter-tight", graisse: 800, capitales: true }, paire: "T-17",
    ambiances: ["nuit", "neutre"], niveau: 2, affinites: { ville: 3, voyage: 2, fete: 2, couple: 2, sport: 1 },
    petites: [
      p("newsreader", 400, ["corps", "legende", "sous-titre"], 5, "serif de presse fine : le contraste du magazine contemporain"),
      p("space-grotesk", 400, ["sous-titre", "legende"], 4, "grotesque underground : surtitre de DA"),
      p("ibm-plex-mono", 400, ["legende"], 3, "chasse fixe : le repère technique"),
    ],
  },
  {
    id: "TC-17", nom: "Intime aéré", titre: { id: "eb-garamond", graisse: 400, capitales: true }, paire: "TW-1",
    ambiances: ["neutre"], niveau: 1, affinites: { couple: 3, mariage: 2, famille: 1, annee: 1 },
    petites: [
      p("jost", 400, ["corps", "legende"], 5, "géométrique aérée : le blanc reste le sujet"),
      p("caveat", 700, ["sous-titre"], 3, "la main, en minuscule : le mot doux"),
      p("ysabeau", 400, ["corps", "sous-titre"], 4, "humaniste de Garamond : la même lettre, sans empattements"),
    ],
  },
  {
    id: "TC-18", nom: "Direct et cultivé", titre: { id: "jost", graisse: 700, capitales: false }, paire: "TW-2",
    ambiances: ["neutre", "ensoleille"], niveau: 1, affinites: { ville: 2, voyage: 2, annee: 1, couple: 1 },
    petites: [
      p("newsreader", 400, ["corps", "legende"], 5, "serif de presse : la culture sous la géométrie"),
      p("ibm-plex-sans-condensed", 400, ["sous-titre"], 3, "condensée : surtitre industriel"),
      p("lora", 400, ["corps"], 3, "serif douce : plus tendre"),
    ],
  },
  {
    id: "TC-19", nom: "Instrument", titre: { id: "instrument-serif", graisse: 400, capitales: false }, paire: "T-02",
    ambiances: ["neutre", "nuit"], niveau: 1, affinites: { couple: 2, mariage: 2, ville: 2, voyage: 1 },
    petites: [
      p("instrument-sans", 400, ["corps", "legende"], 5, "la sans de la même famille : le couple dessiné pour aller ensemble"),
      p("space-grotesk", 400, ["sous-titre"], 3, "grotesque underground : le surtitre décalé"),
      p("ysabeau", 400, ["corps"], 3, "humaniste : plus chaude"),
    ],
  },
];

const COMBO_PAR_ID: ReadonlyMap<string, ComboTypo> = new Map(COMBOS_TYPO.map((x) => [x.id, x]));
export const comboParId = (id: string): ComboTypo | null => COMBO_PAR_ID.get(id) ?? null;

/* ─────────────────────────── le choix ─────────────────────────── */

/** Les poids du choix, nommés (à confirmer par Mathias sur planche). */
export const REGLAGES_ACCORDS_TYPO = {
  /** Affinité du combo avec le type (0 à 3) : le critère premier. */
  POIDS_TYPE: 10,
  /** Ambiance du combo = ambiance de l'album. Moitié si l'album est neutre et le combo ne l'est pas. */
  POIDS_AMBIANCE: 4,
  /** Par cran d'écart entre le niveau du combo et le niveau voulu. */
  MALUS_NIVEAU: 3,
  /** Son goût connu : capitales display larges à empattements, gestes forts (lecture de l'atelier, à confirmer). */
  BONUS_GOUT: 1,
  /** Une alternative dont la catégorie de titre est déjà proposée perd ceci : les quatre propositions doivent être DIFFÉRENTES. */
  MALUS_MEME_CATEGORIE: 6,
  /** Seuils de l'ambiance devinée des couleurs : clarté moyenne (0 à 100). */
  CLARTE_NUIT: 32,
  CLARTE_SOLEIL: 55,
  /** Les tags qui disent l'ambiance (minuscules, sans accents). */
  TAGS_NUIT: ["nuit", "soiree", "bar", "concert", "boite", "club", "nocturne"],
  TAGS_SOLEIL: ["plage", "mer", "soleil", "ete", "piscine", "mediterranee", "surf", "sable"],
} as const;

export type Album = {
  type: TypeAlbum;
  /** Dite par l'atelier ou le client : prime sur tout. */
  ambiance?: Ambiance;
  /** Les couleurs dominantes (`#rrggbb`), si on les a. */
  couleurs?: readonly string[];
  /** Les tags de la lecture, si on en a. */
  tags?: readonly string[];
  /** 1 sobre, 2 décalé (par défaut), 3 très stylé. */
  niveau?: NiveauGraphique;
};

export type PoliceChoisie = { id: string; graisse: number; note: number; raison: string };
export type PropositionTypo = {
  combo: string;
  nom: string;
  titre: { id: string; graisse: number; capitales: boolean };
  sousTitre: PoliceChoisie;
  corps: PoliceChoisie;
  legende: PoliceChoisie;
  score: number;
  raison: string;
};
export type ChoixTypo = { ambiance: Ambiance; ambianceSource: "dite" | "tags" | "couleurs" | "defaut"; niveau: NiveauGraphique; choisi: PropositionTypo; alternatives: PropositionTypo[] };

const sansAccent = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** La clarté L* (0 à 100) d'un `#rrggbb`, ou null. */
function clarte(hex: string): number | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const lin = (v: number): number => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const y = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}
/** Chaude = rouge, orange, jaune dominants. */
function chaude(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, b = n & 255;
  return r > b + 20;
}

/** L'ambiance : dite, sinon les tags, sinon les couleurs (clarté moyenne, chaleur), sinon neutre. */
export function ambianceDe(album: Album): { ambiance: Ambiance; source: ChoixTypo["ambianceSource"] } {
  if (album.ambiance) return { ambiance: album.ambiance, source: "dite" };
  const R = REGLAGES_ACCORDS_TYPO;
  const tags = (album.tags ?? []).map(sansAccent);
  const nuit = tags.filter((t) => (R.TAGS_NUIT as readonly string[]).includes(t)).length;
  const soleil = tags.filter((t) => (R.TAGS_SOLEIL as readonly string[]).includes(t)).length;
  if (nuit !== soleil) return { ambiance: nuit > soleil ? "nuit" : "ensoleille", source: "tags" };
  const hexes = (album.couleurs ?? []).filter((h) => clarte(h) !== null);
  if (hexes.length) {
    const l = hexes.reduce((s, h) => s + (clarte(h) ?? 0), 0) / hexes.length;
    const chaudes = hexes.filter(chaude).length;
    if (l <= R.CLARTE_NUIT) return { ambiance: "nuit", source: "couleurs" };
    if (l >= R.CLARTE_SOLEIL && chaudes * 2 >= hexes.length) return { ambiance: "ensoleille", source: "couleurs" };
    return { ambiance: "neutre", source: "couleurs" };
  }
  return { ambiance: "neutre", source: "defaut" };
}

/** Les six profils du compositeur, rangés dans un type d'album (le pont le jour du branchement). */
export function typeDuProfil(profil: string): TypeAlbum {
  switch (profil) {
    case "couple": return "couple";
    case "long_voyage_famille": return "famille";
    case "annee_de_vie": return "annee";
    case "vacances_festives_jeunes": return "fete";
    case "evenement_un_jour": return "mariage";
    default: return "voyage";
  }
}

/** Le goût connu de Mathias : un titre en capitales à empattements, ou un geste fort (niveau 3). */
const auGout = (k: ComboTypo): boolean => (k.titre.capitales && !!classementDe(k.titre.id, k.titre.graisse)?.empattements) || k.niveau === 3;

/** La meilleure petite police pour un rôle : note la plus haute, puis l'ordre du combo. `familles` restreint (la légende). */
function meilleure(k: ComboTypo, role: RoleTypo, familles?: ReadonlySet<string>): PoliceChoisie {
  const cand = k.petites.filter((x) => x.roles.includes(role) && (!familles || familles.has(x.id)));
  const liste = cand.length ? cand : k.petites.filter((x) => x.roles.includes(role));
  const b = [...liste].sort((a, z) => z.note - a.note)[0] ?? k.petites[0];
  return { id: b.id, graisse: b.graisse, note: b.note, raison: b.raison };
}

const MOT_AMBIANCE: Readonly<Record<Ambiance, string>> = { ensoleille: "ensoleillé", nuit: "nuit", neutre: "neutre" };
const MOT_NIVEAU: Readonly<Record<NiveauGraphique, string>> = { 1: "sobre", 2: "décalé", 3: "très stylé" };

/** Le combo résolu en polices : un sous-titre, un corps, une légende tirée de l'une de ces deux familles (trois familles au plus). */
export function resoudreCombo(k: ComboTypo): Omit<PropositionTypo, "score" | "raison"> {
  const sousTitre = meilleure(k, "sous-titre");
  const corps = meilleure(k, "corps");
  const legende = meilleure(k, "legende", new Set([sousTitre.id, corps.id]));
  return { combo: k.id, nom: k.nom, titre: { ...k.titre }, sousTitre, corps, legende };
}

function noter(k: ComboTypo, type: TypeAlbum, ambiance: Ambiance, niveau: NiveauGraphique): number {
  const R = REGLAGES_ACCORDS_TYPO;
  const aff = k.affinites[type] ?? 0;
  const amb = k.ambiances.includes(ambiance) ? 1 : ambiance === "neutre" ? 0.5 : 0;
  return aff * R.POIDS_TYPE + amb * R.POIDS_AMBIANCE - Math.abs(k.niveau - niveau) * R.MALUS_NIVEAU + (auGout(k) ? R.BONUS_GOUT : 0);
}

const categorieTitre = (k: ComboTypo): CategorieTypo => classementDe(k.titre.id, k.titre.graisse)?.categories[0] ?? "editorial";

/**
 * LE CHOIX : le meilleur combo pour l'album et trois autres propositions. Déterministe (égalité = ordre de `COMBOS_TYPO`). Les
 * alternatives sont choisies une à une : un combo dont la catégorie de titre est déjà proposée perd `MALUS_MEME_CATEGORIE`, pour que
 * « voir d'autres propositions » montre d'autres gestes, pas trois fois le même. Un combo sans affinité avec le type n'est proposé
 * qu'à défaut.
 */
export function choisirCombo(album: Album): ChoixTypo {
  const R = REGLAGES_ACCORDS_TYPO;
  const { ambiance, source } = ambianceDe(album);
  const niveau: NiveauGraphique = album.niveau ?? 2;
  const notes = COMBOS_TYPO.map((k, i) => ({ k, i, s: noter(k, album.type, ambiance, niveau) }));
  const ordre = (a: { s: number; i: number }, b: { s: number; i: number }): number => b.s - a.s || a.i - b.i;
  const retenus: { k: ComboTypo; s: number }[] = [];
  const categories = new Set<CategorieTypo>();
  const restants = [...notes];
  while (retenus.length < 4 && restants.length) {
    const ajustes = restants.map((x) => ({ ...x, s: x.s - (categories.has(categorieTitre(x.k)) ? R.MALUS_MEME_CATEGORIE : 0) })).sort(ordre);
    const premier = ajustes[0];
    retenus.push({ k: premier.k, s: Math.round(premier.s * 100) / 100 });
    categories.add(categorieTitre(premier.k));
    restants.splice(restants.findIndex((x) => x.k.id === premier.k.id), 1);
  }
  const propositions: PropositionTypo[] = retenus.map(({ k, s }) => {
    const aff = k.affinites[album.type] ?? 0;
    const raison = `${k.nom} : ${aff ? `fait pour « ${album.type} » (${aff}/3)` : `hors de « ${album.type} », proposé pour varier`}, ambiance ${MOT_AMBIANCE[ambiance]}${k.ambiances.includes(ambiance) ? " tenue" : " non tenue"}, niveau ${MOT_NIVEAU[k.niveau]}${k.niveau === niveau ? " comme voulu" : ` (voulu : ${MOT_NIVEAU[niveau]})`}`;
    return { ...resoudreCombo(k), score: s, raison };
  });
  return { ambiance, ambianceSource: source, niveau, choisi: propositions[0], alternatives: propositions.slice(1) };
}

/** Le nom lisible d'une facette (`Bodoni Moda 400`). */
export const nomFacette = (id: string, graisse: number): string => `${policeParId(id)?.famille ?? id}${graisse !== 400 ? ` ${graisse}` : ""}`;
