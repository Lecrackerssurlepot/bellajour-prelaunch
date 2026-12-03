/**
 * CE QUE LE CLIENT A DIT (03/12/2026, CG-37 à CG-41, réglage `dossierClient` de `ReglagesV2`) : le questionnaire de /composer
 * (occasion, histoire, titre) lu par le compositeur. Avant ce module, l'éditeur chargeait le dossier jusqu'à l'écran mais rien ne le
 * copiait dans la fiche : N-54 (`themeDeLOccasion`) lisait du vide et l'histoire n'était qu'affichée.
 *
 *  - CG-37 : le dossier remplit la fiche (occasion, titre, histoire) ; ce que l'atelier a saisi prime. L'occasion est une liste de cases
 *    (« Un road trip · Un voyage · Voyage en amoureux ») : chaque case se lit à part.
 *  - CG-38 : le COUPLE. Le client a le dernier mot : s'il a écrit « en amoureux », « à deux », « lune de miel »…, l'hypothèse vient de lui
 *    et prime sur le profil que la machine déduirait du thème ; sinon la machine peut encore la deviner (jamais plus de deux personnes
 *    ensemble sur l'ensemble des photos, deux personnes sur `COUPLE_PHOTOS_A_DEUX_MIN` photos au moins).
 *  - CG-39 : ce que le couple implique pour la sélection : deux personnes attendues (les autres visages sont des passants, DA-11).
 *  - CG-40 : la dernière page montre les deux ensemble ; un selfie à deux vaut une photo de personnes.
 *  - CG-41 : les ACTIVITÉS écrites (randonnée, baignade, balade) deviennent des indices : une photo dont la lecture montre le lieu de
 *    l'activité (le motif, le sujet ou le lieu lu, jamais un mot inventé) sort en dernier quand la taille manque.
 * Chaque décision a sa phrase de « pourquoi » qui cite les mots du client. Rien ne s'imprime de ces mots (le titre excepté, déjà V2-TXT-03).
 * Module pur : ni horloge, ni réseau.
 */

import { themeDeLOccasion } from "./fiche";
import type { Fiche, IAPhoto, PhotoCompo, Theme } from "./types";
import { REGLAGES_V2 } from "./reglagesCompositeur";

/** Le dossier tel que l'éditeur le charge (`Projet.dossier`), ou tel qu'un banc le donne. */
export type DossierClient = { occasion?: string | null; histoire?: string | null; titre?: string | null };

const net = (x: string | null | undefined, max: number): string => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, max) : "");
/** Comparaison sans accents ni casse ; les apostrophes typographiques valent l'apostrophe droite. */
const cle = (x: string): string => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’`]/g, "'");

/**
 * CG-37 : la fiche remplie par le dossier. Une valeur saisie par l'atelier n'est jamais remplacée ; une valeur vide n'est pas écrite
 * (une fiche sans dossier reste la même objet, à l'identique).
 */
export function ficheAvecDossier(fiche: Fiche, d: DossierClient | null | undefined): Fiche {
  if (!d) return fiche;
  const occasion = net(d.occasion, 200), titre = net(d.titre, 80), histoire = net(d.histoire, 4000);
  const ajout: Partial<Fiche> = {
    ...(occasion && !fiche.occasion ? { occasion } : {}),
    ...(titre && !fiche.titreClient ? { titreClient: titre } : {}),
    ...(histoire && !fiche.histoire ? { histoire } : {}),
  };
  return Object.keys(ajout).length ? { ...fiche, ...ajout } : fiche;
}

/** CG-37 : les CASES de l'occasion (le questionnaire les joint par « · ») ; une phrase libre est une seule case. */
export const casesDeLOccasion = (occasion: string | null | undefined): string[] =>
  net(occasion, 400).split(/\s*[·•|]\s*|\n+/).map((c) => c.trim()).filter(Boolean);

/** CG-38 : les mots du couple, dans l'ordre où on les cherche (le plus précis d'abord). Chacun dit ce que le client a écrit. */
export const MOTS_COUPLE: readonly { re: RegExp; mot: string }[] = [
  { re: /\blune de miel\b/, mot: "lune de miel" },
  { re: /\bvoyage de noces?\b/, mot: "voyage de noces" },
  { re: /\ben amoureux\b/, mot: "en amoureux" },
  { re: /\bamoureux\b|\bamoureuse\b/, mot: "amoureux" },
  { re: /\ben couple\b/, mot: "en couple" },
  { re: /\bcouple\b/, mot: "couple" },
  { re: /\ba deux\b|\btous les deux\b|\btoutes les deux\b|\brien que nous deux\b|\bjuste nous deux\b/, mot: "à deux" },
  { re: /\bromantique\b/, mot: "romantique" },
  { re: /\bsaint[- ]valentin\b/, mot: "Saint-Valentin" },
];

/** CG-41 : les activités qu'on sait lire, les mots du client qui les disent, et ce que la lecture des photos en montre (motif, sujet ou
 *  lieu lu, sans accents). Un indice, jamais un lieu inventé : seule une photo qui MONTRE l'un de ces mots est reliée à l'activité. */
export const ACTIVITES: readonly { id: "randonnee" | "baignade" | "balade"; nom: string; client: RegExp; montre: RegExp }[] = [
  { id: "randonnee", nom: "randonnée", client: /\brandonn(?:ee|ees|er|ons|eur|euse)s?\b|\brandos?\b|\btrek(?:king)?s?\b|\bmarches? en montagne\b/,
    montre: /\blevada|\bsentier|\bmontagne|\bsommet|\bvallee|\bforet|\bbelvedere|\bfalaise|\bcote escarpee|\bcol\b|\bcrete|\bpresqu'ile|\bpic\b|\bcascade/ },
  { id: "baignade", nom: "baignade", client: /\bbaignades?\b|\bse baigner\b|\bbaigne|\bnag(?:er|e|eons)\b|\bplongee|\bsnorkel/,
    montre: /\bpiscines? naturelles?|\bplage|\bcrique|\bbaignade|\bmer\b|\bbord de mer|\blagon|\bpiscine/ },
  { id: "balade", nom: "balade", client: /\bbalades?\b|\bbalader\b|\bpromenades?\b|\bflaner|\bflaneries?\b/,
    montre: /\bjardin|\bvillage|\bfront de mer|\bruelle|\bpromenade|\bport\b|\bquai|\bparc\b|\bvieille ville|\bcentre historique/ },
];
export type Activite = (typeof ACTIVITES)[number]["id"];

export type LectureDossier = {
  cases: string[];
  /** Le thème que dit l'occasion (N-54), et la case qui le dit. */
  theme: { theme: Theme; case: string } | null;
  /** CG-38 : le couple écrit par le client, et où. */
  couple: { mot: string; ou: "occasion" | "histoire" } | null;
  /** CG-41 : les activités écrites, chacune avec le mot du client. */
  activites: { id: Activite; nom: string; mot: string }[];
};

/** CG-37, CG-38, CG-41 : ce que le dossier dit, lu case par case. Pur et déterministe. */
export function lireDossierClient(f: Pick<Fiche, "occasion" | "histoire">): LectureDossier {
  const cases = casesDeLOccasion(f.occasion);
  let theme: LectureDossier["theme"] = null;
  for (const c of cases) { const t = themeDeLOccasion(c); if (t) { theme = { theme: t, case: c }; break; } }
  const histoire = net(f.histoire, 4000);
  let couple: LectureDossier["couple"] = null;
  for (const [ou, texte] of [["occasion", cases.join(" · ")], ["histoire", histoire]] as const) {
    if (couple || !texte) continue;
    const k = cle(texte);
    for (const m of MOTS_COUPLE) if (m.re.test(k)) { couple = { mot: m.mot, ou }; break; }
  }
  const tout = cle(`${cases.join(" · ")} ${histoire}`);
  const activites: LectureDossier["activites"] = [];
  for (const a of ACTIVITES) { const m = a.client.exec(tout); if (m) activites.push({ id: a.id, nom: a.nom, mot: m[0] }); }
  return { cases, theme, couple, activites };
}

/** CG-41 : l'activité qu'une photo MONTRE, d'après sa lecture (motif, sujet, lieu lu), parmi celles que le client a écrites. */
export function activiteMontree(ia: Pick<IAPhoto, "motif" | "sujet" | "lieuLu"> | null | undefined, ecrites: readonly Activite[]): Activite | null {
  if (!ia || !ecrites.length) return null;
  const k = cle(`${ia.motif ?? ""} | ${ia.sujet ?? ""} | ${ia.lieuLu ?? ""}`);
  for (const a of ACTIVITES) if (ecrites.includes(a.id) && a.montre.test(k)) return a.id;
  return null;
}

/** Le nombre de personnes d'une photo pour deviner un couple : les visages mesurés, ou le nombre lu (jamais des passants, DA-11). */
const personnesDe = (p: Pick<PhotoCompo, "visages" | "ia">): number => {
  const lu = typeof p.ia?.personnesNombre === "number" ? p.ia.personnesNombre : p.ia?.personnes === "groupe" ? 3 : p.ia?.personnes ? Number(p.ia.personnes) : 0;
  const passants = !p.visages.length && p.ia?.plan === "large" && p.ia.sujet !== "personnes";
  return Math.max(p.visages.length, passants ? 0 : lu);
};

/** CG-38 : la machine devine un couple quand AUCUNE photo ne montre plus de deux personnes (passants exclus) et qu'au moins
 *  `COUPLE_PHOTOS_A_DEUX_MIN` en montrent deux. Rend le compte, ou null. */
export function coupleDevine(photos: readonly Pick<PhotoCompo, "visages" | "ia">[]): { aDeux: number } | null {
  let aDeux = 0;
  for (const p of photos) { const n = personnesDe(p); if (n > 2) return null; if (n === 2) aDeux++; }
  return aDeux >= REGLAGES_V2.COUPLE_PHOTOS_A_DEUX_MIN ? { aDeux } : null;
}

/** CG-40 : un selfie à deux (la lecture dit selfie, deux personnes vues ou deux visages mesurés). */
export const selfieADeux = (ia: Pick<IAPhoto, "selfie" | "personnes" | "personnesNombre"> | null | undefined, visages: number): boolean =>
  !!ia?.selfie && (visages === 2 || ia.personnesNombre === 2 || ia.personnes === "2");

/* ─────────────────────────── les phrases du « pourquoi » ─────────────────────────── */

export const pourquoiTheme = (t: { theme: Theme; case: string }): string => `thème ${t.theme.replace("_", " ")} : vous avez écrit « ${t.case} »`;
export const pourquoiCouple = (c: { mot: string; ou: "occasion" | "histoire" }): string => `couple : vous avez écrit « ${c.mot} »${c.ou === "histoire" ? " dans votre histoire" : ""}`;
export const pourquoiCoupleDevine = (aDeux: number): string => `couple : deviné, jamais plus de deux personnes ensemble sur les photos, deux sur ${aDeux} d'entre elles`;
export const pourquoiActivite = (a: { nom: string; mot: string }, n: number): string => `${a.nom} : vous avez écrit « ${a.mot} » ; ${n} photo${n > 1 ? "s" : ""} la montre${n > 1 ? "nt" : ""}`;
