/**
 * La page de dépôt en ANGLAIS (11/12/2026, demande de Mathias pour la soirée Agicap de Lisbonne :
 * « juste pour les personnes, pas le responsable : changer la langue en haut, ou on capte par
 * rapport au téléphone »). Module PUR : aucun accès base, réseau ou environnement.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * LA RÈGLE
 *
 * - La langue de la page du participant (`/depot/[token]`, et `/l/<clé>` qui y mène) : le choix
 *   fait sur CE téléphone (cookie `bj_depot_langue`, posé par le bouton FR / EN), sinon la langue
 *   du téléphone (`Accept-Language`) : français s'il la met en tête, anglais pour toute autre.
 *   Aucun en-tête : français (la page d'avant, au mot près).
 * - ⚠️ Le français ne passe JAMAIS par ici : chaque écran garde ses fonctions et ses textes
 *   d'avant, mot pour mot (le harnais compare plusieurs d'entre eux). Ce module ne donne que
 *   l'anglais, et `traduireEn` ne fait que REMPLACER une phrase française connue (celles du
 *   moteur et des routes, qui restent en français) ; une phrase inconnue reste telle quelle.
 * - Le registre (tu / vous) n'existe pas en anglais : « you » partout.
 * - Rien ne change côté serveur : aucune route, aucune table, aucun mail. L'espace du
 *   responsable et l'atelier restent en français.
 *
 * L'ACCORD (texte légal) : la TRADUCTION de la version affichée, pas une nouvelle version. Le
 * participant qui coche l'anglais accepte la version « 2026-10-20 » (même sens, mêmes droits),
 * et c'est elle qui part avec ses photos : ni `versionAcceptee`, ni l'album, ni « accordAJour »
 * ne bougent. ⚠️ Texte à faire valider par Mathias avant la mise en ligne (règle des textes
 * légaux du socle) ; une version sans traduction n'affiche JAMAIS d'anglais inventé : `null`, et
 * la page garde le texte français.
 * ══════════════════════════════════════════════════════════════════════════
 */

import type { BilanLot } from "./depotParticipant";
import type { ChampManquant } from "./phrasesDepot";
import { SEUIL_RESTE_UTILE } from "./phrasesDepot";

export type Langue = "fr" | "en";

/** Le choix fait sur ce téléphone (le bouton FR / EN) : un an, sur `/` (la page passe par `/l/<clé>` puis `/depot`). */
export const COOKIE_LANGUE_DEPOT = "bj_depot_langue";
export const DUREE_COOKIE_LANGUE_S = 365 * 24 * 3600;

export function lireLangue(v: unknown): Langue | null {
  return v === "fr" || v === "en" ? v : null;
}

/**
 * La langue que le téléphone met en tête (`Accept-Language`, « pt-PT,pt;q=0.9,en;q=0.8 ») :
 * français s'il la préfère, anglais pour toute autre. Vide ou illisible : français.
 */
export function langueDuNavigateur(entete: string | null | undefined): Langue {
  if (typeof entete !== "string" || !entete.trim()) return "fr";
  const tags = entete
    .split(",")
    .slice(0, 20)
    .map((morceau, i) => {
      const [tag, ...params] = morceau.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const poids = q ? Number(q.slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), poids: Number.isFinite(poids) ? poids : 0, i };
    })
    .filter((t) => t.tag && t.tag !== "*" && t.poids > 0)
    .sort((a, b) => b.poids - a.poids || a.i - b.i);
  if (!tags.length) return "fr";
  return tags[0].tag === "fr" || tags[0].tag.startsWith("fr-") ? "fr" : "en";
}

/** Le cookie d'abord (le choix de la personne), puis le téléphone. */
export function langueDepot(cookie: string | null | undefined, entete: string | null | undefined): Langue {
  return lireLangue(cookie) ?? langueDuNavigateur(entete);
}

/* ───────────────────────────── les dates ───────────────────────────── */

const JOUR_EN = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", day: "numeric", month: "long" });
const JOUR_LONG_EN = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" });
const HEURE_EN = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", hour: "numeric", minute: "2-digit" });

/** « December 20 » (heure de Paris, comme `formaterJour`). Vide si illisible. */
export function formaterJourEn(date: string | Date | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? "" : JOUR_EN.format(d);
}

/** « Friday, November 6 at 8 AM (Paris time) ». Vide si illisible. */
export function quandOuvreEn(ouvertureLe: string | null | undefined): string {
  if (!ouvertureLe) return "";
  const d = new Date(ouvertureLe);
  if (Number.isNaN(d.getTime())) return "";
  const heure = HEURE_EN.format(d).replace(":00", "").replace(/ /g, " ");
  return `${JOUR_LONG_EN.format(d)} at ${heure} (Paris time)`;
}

/* ───────────────────────────── les états de la page ───────────────────────────── */

export function phrasesPasEncoreOuvertEn(ouvertureLe: string | null | undefined): { titre: string; quand: string; garder: string; mis: string } {
  const q = quandOuvreEn(ouvertureLe);
  return { titre: "Not open yet", quand: q ? `It opens on ${q}.` : "It opens soon.", garder: "Keep this link.", mis: q };
}

export const PHRASES_PLAFOND_NON_REGLE_EN: [string, string] = [
  "Uploads aren't open yet: the number of photos per person hasn't been set.",
  "Keep this link: it will work as soon as it's done.",
];

export function lienMortEn(): { titre: string; suite: string; phrase: string } {
  const titre = "This link no longer works";
  const suite = "Ask the organizer for the new link.";
  return { titre, suite, phrase: `${titre}. ${suite}` };
}

/* ───────────────────────────── l'accord (texte LÉGAL, à valider) ───────────────────────────── */

const ACCORD_17_10_EN =
  "I agree that Bellajour may use these photos to create the “{evenement}” magazine for {organisation}, and I confirm that I have the right to share them, including for the people who appear in them.";

/** La TRADUCTION de chaque version de `TEXTES_ACCORD` (accord.ts) ; une version absente n'a pas d'anglais. */
export const TEXTES_ACCORD_EN: ReadonlyMap<string, string> = new Map([
  ["2026-10-17", ACCORD_17_10_EN],
  ["2026-10-20", `${ACCORD_17_10_EN} {album}`],
]);

export const PHRASES_ALBUM_EN = {
  lien: "People using “{lien}” will also see the photos I upload here.",
  general: "People uploading through this link will also see the photos I upload here.",
} as const;

export function phraseAlbumEn(lien: string | null): string {
  const nom = lien?.replace(/\s+/g, " ").trim() ?? "";
  return nom ? PHRASES_ALBUM_EN.lien.replace("{lien}", nom) : PHRASES_ALBUM_EN.general;
}

/** Le texte anglais d'une version, coupé comme `decouperAccord` (la phrase de l'album encadrée) ; `null` sans traduction. */
export function accordEn(version: string, noms: { evenement: string; organisation: string; lien: string | null }): { principal: string; album: string | null } | null {
  const modele = TEXTES_ACCORD_EN.get(version);
  if (modele === undefined) return null;
  const principal = modele.replace(" {album}", "").replace("{evenement}", noms.evenement).replace("{organisation}", noms.organisation);
  return { principal, album: modele.includes("{album}") ? phraseAlbumEn(noms.lien) : null };
}

/* ───────────────────────────── la carte d'arrivée ───────────────────────────── */

const photosEn = (n: number) => `${n} photo${n > 1 ? "s" : ""}`;

/** « you can send 36 more » ; vide si on ne la connaît pas (patron de `phrasePlace`). */
export function phrasePlaceEn(place: number | null | undefined): string {
  if (place === undefined) return "";
  if (place === null) return "no limit";
  if (place <= 0) return "you've sent all the planned photos";
  return `you can send ${place} more`;
}

export function phraseCoupeesEn(n: number): string | null {
  const k = Math.max(0, Math.floor(n));
  if (!k) return null;
  return k > 1 ? `${k} photos didn't arrive` : "1 photo didn't arrive";
}

export function ligneResteEn(coupees: number, place: number | null | undefined): string {
  return phraseCoupeesEn(coupees) ?? phrasePlaceEn(place);
}

export const BOUTON_REPRENDRE_EN = "Resume";
export const LIBELLE_PAS_MOI_EN = "Not you?";

export function phraseDejaSurLienEn(surCeLien: number, lien: string | null): string {
  const n = Math.max(0, Math.floor(surCeLien));
  if (!n) return "";
  return `${photosEn(n)} already ${lien ? `in “${lien}”` : "in the album"}.`;
}

/** Même règle que `limiteDeCarte`, en anglais. */
export function limiteDeCarteEn(o: { coupees: number; reconnu: boolean; place: number | null | undefined; plafond: number | null; sansPlafond: boolean }): string {
  if (o.coupees > 0) return "";
  if (o.reconnu && o.place !== undefined) return o.sansPlafond && typeof o.place === "number" && o.place >= SEUIL_RESTE_UTILE ? "no limit" : phrasePlaceEn(o.place);
  return o.sansPlafond ? "no limit" : o.plafond ? `${o.plafond} max` : "";
}

/** Même règle que `droitDeLaPersonne`, en anglais. */
export function droitDeLaPersonneEn(o: { coupees: number; reconnu: boolean; place: number | null | undefined; plafond: number | null; sansPlafond: boolean }): { avant: string; gras: string; apres: string } | null {
  if (o.coupees > 0) return null;
  if (o.reconnu && o.place !== undefined) {
    if (o.place === null || (o.sansPlafond && o.place >= SEUIL_RESTE_UTILE)) return { avant: "", gras: "No limit", apres: " on photos" };
    if (o.place <= 0) return null;
    return { avant: "", gras: photosEn(o.place), apres: " left to send" };
  }
  if (o.sansPlafond) return { avant: "", gras: "No limit", apres: " on photos" };
  if (o.plafond) return { avant: "Up to ", gras: photosEn(o.plafond), apres: " per person" };
  return null;
}

export function piedDeCarteEn(limite: string, cloture: string): string {
  return [limite, cloture ? `until ${cloture}` : ""].filter(Boolean).join(" · ");
}

export function messageManquantEn(champ: ChampManquant): string {
  switch (champ) {
    case "email":
      return "Email required.";
    case "prenom":
      return "First name required.";
    case "nom":
      return "Last name required.";
    case "accord":
      return "Please tick the box.";
  }
}

export function phraseSilenceEn(s: string): string {
  const constat = s === "recharge" ? "Page reloaded, nothing was sent." : "No photos received.";
  return `${constat} Choose fewer photos at a time. (code: ${s})`;
}

/* ───────────────────────────── l'album ───────────────────────────── */

export function phraseRetourEn(surCeLien: number, place: number | null | undefined, lien: string | null): string {
  const n = Math.max(0, Math.floor(surCeLien));
  const deja = n ? `${photosEn(n)} already ${lien ? `in “${lien}”` : "in the album"}.` : "";
  const reste =
    place === undefined ? "" : place === null ? "You can send as many as you like." : place <= 0 ? "You've sent all the planned photos." : `You can send ${place}${n ? " more" : ""}.`;
  return [deja, reste].filter(Boolean).join(" ");
}

export function phraseAutresAppareilsEn(n: number | null | undefined): string {
  const k = typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  if (!k) return "";
  return k > 1 ? `${k} other photos in your name, sent from another device, are in All photos.` : "1 other photo in your name, sent from another device, is in All photos.";
}

/** Les phrases d'un envoi du participant (patron de `phrasesDuLot`, sans le cas du responsable). */
export function phrasesDuLotEn(b: BilanLot): string[] {
  const out: string[] = [];
  const etaient = (n: number, ou: string) => (n > 1 ? `${n} photos were already ${ou}: they won't be sent again.` : `1 photo was already ${ou}: it won't be sent again.`);
  for (const r of b.restaurees) {
    const sujet = r.n > 1 ? `${r.n} photos you had deleted are back` : "1 photo you had deleted is back";
    const ou = r.ici ? "in the album" : r.lien ? `in the “${r.lien}” album` : "in the album you sent it to";
    out.push(`${sujet} ${ou}.`);
  }
  if (b.dejaAlbum) out.push(etaient(b.dejaAlbum, "in the album"));
  for (const l of b.dejaLiens) out.push(etaient(l.n, `sent through ${l.lien ? `“${l.lien}”` : "another link"}`));
  if (b.dejaEdition) out.push(etaient(b.dejaEdition, "in the collection"));
  if (b.dejaConnues) out.push(etaient(b.dejaConnues, "sent"));
  if (b.retirees) out.push(b.retirees > 1 ? `${b.retirees} photos had been removed by the organizer: they won't be sent again.` : "1 photo had been removed by the organizer: it won't be sent again.");
  if (b.supprimees) out.push(b.supprimees > 1 ? `${b.supprimees} photos had been deleted from the album: they won't be sent again.` : "1 photo had been deleted from the album: it won't be sent again.");
  if (b.deuxFois) out.push(b.deuxFois > 1 ? `${b.deuxFois} photos chosen twice are only sent once.` : "1 photo chosen twice is only sent once.");
  return out;
}

/* ───────────────────────────── les phrases du moteur et des routes ───────────────────────────── */

/**
 * Les phrases françaises que le moteur d'envoi (`moteur.ts`) et les routes du dépôt rendent, et leur
 * anglais. Les deux registres, quand ils diffèrent. Le moteur et les routes NE CHANGENT PAS : la page
 * traduit ce qu'elle va afficher.
 */
const PHRASES_EN: ReadonlyMap<string, string> = new Map([
  /* moteur.ts */
  ["Fichier illisible, non envoyé.", "Unreadable file, not sent."],
  ["Envoi bloqué. Essayez en 4G.", "Upload blocked. Try on mobile data."],
  ["Dépôt pas encore ouvert.", "Uploads aren't open yet."],
  ["Dépôt fermé.", "Uploads are closed."],
  ["Refusée.", "Not accepted."],
  ["Cochez l'accord.", "Please tick the box."],
  ["Coche l'accord.", "Please tick the box."],
  ["Format ou taille refusés.", "Format or size not accepted."],
  ["Envoi impossible.", "Upload failed."],
  ["Trop lourde (50 Mo max).", "Too large (50 MB max)."],
  ["Photo non reçue.", "Photo not received."],
  ["Ce lien n'est plus actif.", "This link is no longer active."],
  /* la page (Depot.tsx garde ces phrases en français dans son état) */
  ["Trop d'essais. Réessayez dans une minute.", "Too many attempts. Try again in a minute."],
  ["Trop d'essais. Réessaie dans une minute.", "Too many attempts. Try again in a minute."],
  /* les routes du dépôt (presign, participant, verifier) */
  ["Le dépôt est fermé : l'atelier compose avec les photos reçues.", "Uploads are closed: the studio is putting the magazine together."],
  ["Vous avez atteint le nombre de photos prévu par personne.", "You've reached the number of photos per person."],
  ["Tu as atteint le nombre de photos prévu par personne.", "You've reached the number of photos per person."],
  ["L'édition a reçu toutes les photos prévues. L'atelier peut relever ce plafond.", "All the planned photos have been received."],
  ["Le dépôt n'est pas encore ouvert : le nombre de photos par personne n'a pas été réglé par l'atelier.", PHRASES_PLAFOND_NON_REGLE_EN[0]],
  ["Cochez l'accord pour envoyer vos photos.", "Please tick the box to send your photos."],
  ["Coche l'accord pour envoyer tes photos.", "Please tick the box to send your photos."],
  ["Cette photo n'a pas pu revenir : réessayez.", "This photo couldn't be restored: please try again."],
  ["Cette photo n'a pas pu revenir : réessaie.", "This photo couldn't be restored: please try again."],
  ["Lien introuvable.", "Link not found."],
  ["Ce lien n'existe plus.", "This link no longer exists."],
  ["Vérifiez votre adresse : elle ne semble pas complète.", "Check your email: it doesn't look complete."],
  ["Vérifie ton adresse : elle ne semble pas complète.", "Check your email: it doesn't look complete."],
  ["Écrivez votre prénom et votre nom.", "Enter your first and last name."],
  ["Écris ton prénom et ton nom.", "Enter your first and last name."],
  ["Ce lien ne fonctionne plus. Demandez le nouveau lien à l'organisateur.", lienMortEn().phrase],
  ["Ce lien ne fonctionne plus. Demande le nouveau lien à l'organisateur.", lienMortEn().phrase],
]);

/** Une phrase française connue en anglais ; « Pas encore ouvert : … » aussi. Inconnue : telle quelle. */
export function traduireEn(phrase: string): string {
  const connue = PHRASES_EN.get(phrase);
  if (connue !== undefined) return connue;
  if (phrase.startsWith("Pas encore ouvert")) return "Not open yet. Keep this link.";
  return phrase;
}

/** Les fichiers écartés au choix (patron de `phrasesIgnores`, depot.ts). */
export function phrasesIgnoresEn(ignores: number, videos: number, premiereVideo: string | null): string[] {
  const total = Math.max(0, Math.floor(ignores));
  const v = Math.min(total, Math.max(0, Math.floor(videos)));
  const autres = total - v;
  const phrases: string[] = [];
  if (v === 1) phrases.push(premiereVideo ? `“${premiereVideo}” is a video: only photos are sent.` : "1 video skipped: only photos are sent.");
  else if (v > 1) phrases.push(`${v} videos skipped: only photos are sent.`);
  if (autres) phrases.push(`${autres} file${autres > 1 ? "s" : ""} skipped: not photos.`);
  return phrases;
}
