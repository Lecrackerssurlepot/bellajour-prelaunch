/**
 * Les FREINS des routes du participant (audit du 20/10, S3 et C1). Module PUR :
 * aucun accès base, aucun réseau, aucune variable d'environnement. La mémoire
 * du frein (une `Map` par instance Vercel) est `creerFrein` (compte/garde.ts).
 *
 * ══════════════════════════════════════════════════════════════════════════
 * TOUT UN ÉVÉNEMENT DERRIÈRE UNE MÊME ADRESSE
 *
 * Le jour de l'événement, les participants scannent le même QR dans la même
 * minute, depuis le Wi-Fi du lieu ou une 4G partagée : UNE adresse IP pour
 * tous. Compter par adresse seule (l'ancien `creerPlafond(20)`) bloquait le
 * vingt et unième ; les seuils du 20/10 (300, 600, 200) étaient pensés pour
 * 80 personnes (Audencia) et auraient refusé un événement de 300 à 500
 * personnes (04/12 : 500 personnes × 2 présentations = 1 000 dans la minute
 * du scan contre 300 ; 500 téléphones qui relisent l'album toutes les 45 s
 * = 667 par minute EN CONTINU contre 600). D'où :
 * - une clé = l'adresse IP du CLIENT (`ipDuClient` : Cloudflare s'il est là,
 *   sinon celle que Vercel voit) ET le lien de dépôt (son token) ;
 * - des seuils PAR MINUTE calculés pour `PERSONNES_PAR_ADRESSE` personnes
 *   (`chargeParMinute`, les hypothèses sont dans `GESTES_PAR_PERSONNE`), que
 *   le harnais recalcule : on change l'effectif, les seuils suivent ;
 * - pour `presenter` (la seule route qui interroge une adresse e-mail), un
 *   second seuil PAR HEURE : une salle se présente UNE fois (la rafale passe),
 *   un script qui essaie des adresses le fait en continu (il bute sur l'heure).
 *   Avant : 300 par minute, soit 18 000 par heure tenable sans fin. Maintenant :
 *   2 400 dans la minute du scan, mais 6 000 par heure, trois fois MOINS qu'avant
 *   pour qui insiste ;
 * - un second frein, LARGE, par l'adresse qui se connecte à Vercel
 *   (`ipDeConnexion`, qui ne se forge pas) : `cf-connecting-ip` s'écrit par un
 *   script qui vise Vercel directement, et changer d'adresse à chaque demande
 *   ne doit pas ouvrir un annuaire sans frein. Lui aussi a son seuil par heure
 *   pour `presenter` (12 000, contre 72 000 tenables avant).
 * Seul `presenter` compte dans `depot/participant` (ni `qui`, ni `oublier` :
 * ils ne disent rien d'une autre adresse).
 *
 * ⚠️ En production le site passe par Cloudflare en proxy (vérifié le 04/12 :
 * `server: cloudflare`) : l'adresse du client est `cf-connecting-ip`, et
 * l'adresse « qui se connecte à Vercel » est celle d'un serveur de Cloudflare,
 * partagée par tous les téléphones du lieu (et d'autres visiteurs). Le frein
 * large doit donc laisser passer, lui aussi, tout un événement.
 *
 * ⚠️ CE N'EST PAS UNE PROTECTION. Une `Map` par instance : deux instances Vercel
 * comptent chacune de leur côté (le seuil réel est donc AU MOINS celui écrit
 * ici, jamais moins : aucun refus indu ne vient de là), un redémarrage remet
 * tout à zéro. Il freine un script naïf qui essaie des adresses, il n'arrête
 * pas une attaque. La vraie borne de l'oracle est ailleurs : une adresse tapée
 * ne rend que le PRÉNOM et un nombre de photos (S1), et presign ne lit plus
 * aucune adresse (S2).
 * ══════════════════════════════════════════════════════════════════════════
 */

/** L'effectif pour lequel les freins sont calculés : un événement entier derrière une seule adresse. */
export const PERSONNES_PAR_ADRESSE = 500;

/**
 * Ce qu'UNE personne demande au plus dans sa minute la plus chargée (lu dans la page, 04/12) :
 * - `presenter` : l'adresse seule, puis prénom et nom (2) ; une adresse corrigée ou une pause au
 *   milieu de la frappe en rejoue une ou deux (`Depot.tsx`, 700 ms de silence) : 4 ;
 * - `album` : les deux onglets à l'ouverture (2), la relecture de 45 s (`SONDAGE_ALBUM_MS` : 1,33
 *   par minute), une relecture des deux onglets en fin d'envoi (2) : 5,33, arrondi à 6 ;
 * - `supprimer` : deux retraits dans la même minute.
 */
export const GESTES_PAR_PERSONNE = { presenter: 4, album: 6, supprimer: 2 } as const;

/** La marge posée sur la charge calculée (20 %). */
export const MARGE_FREIN = 1.2;

/** La charge d'une minute pour `personnes` derrière une même adresse, marge comprise. */
export function chargeParMinute(geste: keyof typeof GESTES_PAR_PERSONNE, personnes: number = PERSONNES_PAR_ADRESSE): number {
  return Math.ceil(personnes * GESTES_PAR_PERSONNE[geste] * MARGE_FREIN);
}

/** Demandes par MINUTE, par adresse du client ET par lien de dépôt. */
export const FREINS_DEPOT = {
  /** `depot/participant`, action `presenter` : 500 × 4 × 1,2. */
  presenter: chargeParMinute("presenter"),
  /** `depot/album` : 500 × 6 × 1,2. */
  album: chargeParMinute("album"),
  /** `depot/supprimer` : 500 × 2 × 1,2. */
  supprimer: chargeParMinute("supprimer"),
} as const;

/** La fenêtre du seuil long de `presenter`. */
export const FENETRE_HEURE_MS = 3_600_000;

/**
 * `presenter`, par HEURE, par adresse du client et par lien : une salle de 500 se présente une fois
 * (2 000 présentations au plus, `GESTES_PAR_PERSONNE.presenter`), le seuil en laisse trois fois autant
 * (retardataires, second téléphone, adresse retapée). Un script qui tenait 300 par minute sans fin
 * (18 000 par heure) n'en tient plus que 6 000.
 */
export const FREIN_PRESENTER_HEURE = PERSONNES_PAR_ADRESSE * GESTES_PAR_PERSONNE.presenter * 3;

/**
 * Demandes par MINUTE et par adresse qui se connecte à Vercel, tous liens confondus (le second
 * frein) : deux fois le plus haut des seuils par lien (deux liens d'un même lieu, ou les
 * téléphones du lieu regroupés sur un même serveur de Cloudflare).
 */
export const FREIN_LARGE = 2 * Math.max(FREINS_DEPOT.presenter, FREINS_DEPOT.album, FREINS_DEPOT.supprimer);

/** `presenter`, par HEURE et par adresse qui se connecte à Vercel : deux fois le seuil par lien (72 000 tenables avant). */
export const FREIN_LARGE_PRESENTER_HEURE = 2 * FREIN_PRESENTER_HEURE;

/**
 * La clé du frein : l'adresse du client et le lien. Le token n'est gardé que
 * par ses 12 derniers caractères (base64url : 72 bits tirés au sort, assez
 * pour séparer deux liens, rien qui ouvre quoi que ce soit si la mémoire se
 * lisait).
 */
export function cleFreinDepot(ip: string, token: unknown): string {
  const t = typeof token === "string" ? token.slice(-12) : "";
  return `${ip}|${t}`;
}
