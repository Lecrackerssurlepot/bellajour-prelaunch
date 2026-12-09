/**
 * Les mails de l'Édition collective (T-146), et LA mise en page de tous, y
 * compris les trois mails de rendez-vous (`mailsRdv.ts` importe `pageMail`).
 * Module PUR : aucun accès base, aucun réseau, aucune variable d'environnement.
 *
 * Relus par Mathias le 20/10 : tous « d'accord », avec deux retouches faites
 * ce jour-là. (1) Une seule maison : même en-tête, même bouton (bleu alors,
 * charte V2 depuis le 09/12, voir `pageMail`), même signature, « Bonjour <prénom> » partout où le nom est connu, l'objet coupé
 * par « · ». (2) « Votre espace est prêt » ne porte plus que SON lien.
 * Planche 6 du 21/10 (validée) : ce mail est ALLÉGÉ, un titre, deux lignes,
 * un bouton, une ligne pour la suite, la signature ; plus de blocs ni de
 * notes (l'ancien texte : archive/partage-liens-mail-2026-10/). « Le lien des
 * participants a changé » ne change pas pour l'instant. Rien ne part tant que
 * `COLLECTIF_MAILS` n'est pas ouvert (`mails.ts`) : ce sont de vrais mails à
 * de vrais clients, et l'ouvrir attend Mathias. Le texte vit ICI (et pas dans
 * un modèle Brevo) pour se relire, se tester au harnais et s'afficher en
 * aperçu dans l'atelier.
 *
 * ⚠️ Chaque endroit de l'espace qu'un mail nomme (« Ouvrir mon espace », la
 * page Photos, l'onglet « Les liens », « Partager ») est relu dans les écrans
 * par le harnais : renommer l'un sans le mail, c'est envoyer le client
 * chercher un bouton qui n'existe plus.
 *
 * Masculin générique, vous ou tu selon le registre de l'édition, aucun tiret
 * cadratin (consigne de Mathias). Un lien vers l'espace du responsable porte
 * son token : il ne part qu'à SON adresse.
 */

import { formaterJourParis } from "./dates";
import type { TokensEdition } from "./droits";
import { liensEdition } from "./liens";
import MAIL_JSON from "../../../brand/build/mail.json";

export type Mail = { sujet: string; html: string; texte: string };

/* ───────────── LA mise en page, charte V2 (09/12) ─────────────
   Les mails des particuliers sont passés à la charte V2 le 02/12 ; ceux des éditions gardaient
   l'ancien habit (bandeau bleu clair « Édition collective », bouton bleu, fond Porcelaine). Depuis
   le 09/12, `pageMail` rend la MÊME coquille que `scripts/mails-charte.mjs` (brand/charte/
   N-declinaisons.md, « Le gabarit commun ») : bandeau nuit et logo papier, corps papier et encre,
   Georgia et Helvetica, LE bouton encre en pilule (avec sa forme VML pour Outlook), la signature
   « L'atelier Bellajour » en Georgia, le pied « Bellajour · Maison d'édition du souvenir ». Les
   valeurs viennent de `brand/build/mail.json`, comme la coquille des particuliers ; le harnais
   (verif-collectif.ts) compare les deux, morceau par morceau.
   La coquille vit en .mjs (lue par des scripts Node) et ne s'importe pas dans le serveur Next :
   elle lit son JSON par `readFileSync` à côté d'`import.meta.url`. D'où ce portage, tenu égal par
   le harnais.
   Deux écarts VOULUS avec la coquille commune, les deux pour garder la règle des éditions « un
   seul `<a` par mail, son bouton » (le harnais la compte) : le logo du bandeau n'est pas un lien,
   et « @bellajour__ » du pied s'écrit sans lien, au même dessin. Aucun texte des mails n'a changé
   (le texte brut est identique, le harnais le relit ligne pour ligne). */


const JETONS: Record<string, string> = MAIL_JSON;
export const CHARTE_MAIL = {
  papier: JETONS["couleur.papier.fond"],
  encre: JETONS["couleur.papier.texte"],
  doux: JETONS["couleur.papier.texte-doux"],
  ligne: JETONS["couleur.papier.ligne"],
  nuit: JETONS["couleur.nuit.fond"],
  nuitTexte: JETONS["couleur.nuit.texte"],
  nuitDoux: JETONS["couleur.nuit.texte-doux"],
} as const;
const C = CHARTE_MAIL;
const SERIF = JETONS["police.mail.titre"].replace(/"/g, "'");
const SANS = JETONS["police.mail.texte"].replace(/"/g, "'");
const LARGEUR = parseInt(JETONS["mail.largeur"], 10);
const MARGE = parseInt(JETONS["mail.marge"], 10);
const PILULE = JETONS["mail.rayon-bouton"];
const RAYON_BLOC = JETONS["rayon.bloc"];
const APPROCHE = JETONS["police.etiquette.approche"];
/** Le logo papier des mails V2 (le même que `LOGO_MAIL` de mails-charte.mjs), affiché à 140 px sur le bandeau nuit. */
export const LOGO_MAIL_V2 = "https://www.bellajour.fr/images/v2/mail/logo-papier-420.png";
const LOGO_L = 140;
const LOGO_H = 53;
/** La seconde ligne du pied, celle des mails de l'atelier (`MENTION` de mails-atelier.mjs). */
const MENTION = "contact@bellajour.com";

/** Une peinture qui survit à l'inversion de Gmail : la couleur, puis la même en image de fond. */
const peint = (c: string) => `background-color: ${c}; background-image: linear-gradient(${c}, ${c});`;

function echapper(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Un paragraphe : son HTML (déjà échappé) et son texte brut. */
export type Ligne = { html: string; texte: string };
export const ligne = (t: string): Ligne => ({ html: echapper(t), texte: t });

/** Un bouton du mail. Il n'y en a qu'UN dessin, partout : celui de la charte V2. */
export type Bouton = { href: string; libelle: string };

const estBouton = (m: Ligne | Bouton): m is Bouton => "href" in m;

/** Une rangée du corps, aux marges du mail (`ligne` de mails-charte.mjs). */
const rangee = (contenu: string, bas = 32, align = "left") =>
  `<tr><td align="${align}" style="padding: 0 ${MARGE}px ${bas}px ${MARGE}px;">${contenu}</td></tr>`;

const etiquette = (t: string) =>
  `<div style="font-family: ${SANS}; font-size: 12px; line-height: 1.3; letter-spacing: ${APPROCHE}; text-transform: uppercase; font-weight: 500; color: ${C.doux};">${t}</div>`;

/** LE bouton (`bouton` de mails-charte.mjs) : une cellule encre bordée d'encre, rayon pilule ; la forme VML ne sert qu'à Outlook sous Windows. */
function boutonHtml(b: Bouton): string {
  const href = echapper(b.href);
  const libelle = echapper(b.libelle);
  return `<!--[if mso]>
<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:52px;v-text-anchor:middle;width:300px;" arcsize="50%" strokecolor="${C.encre}" fillcolor="${C.encre}"><w:anchorlock/><center style="color:${C.papier};font-family:Helvetica,Arial,sans-serif;font-size:15px;">${libelle}</center></v:roundrect>
<![endif]-->
<!--[if !mso]><!-- -->
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${C.encre}" style="background-color: ${C.encre}; border: 1px solid ${C.encre}; border-radius: ${PILULE};">
<a href="${href}" class="bouton-mail" style="display: inline-block; padding: 15px 32px; line-height: 20px; font-family: ${SANS}; font-size: 15px; font-weight: 500; color: ${C.papier}; text-decoration: none; border-radius: ${PILULE};">${libelle}</a>
</td></tr></table>
<!--<![endif]-->`;
}

const paragraphe = (html: string, taille = 16, couleur: string = C.encre) =>
  `<p style="margin: 0; font-family: ${SANS}; font-size: ${taille}px; line-height: 1.6; color: ${couleur};">${html}</p>`;

/** Le cadre d'un encart (`cadre` de mails-charte.mjs) : fond papier, filet, rayon de bloc. */
const cadre = (rangees: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border: 1px solid ${C.ligne}; border-radius: ${RAYON_BLOC}; border-collapse: separate;">${rangees}</table>`;

/* ───────── La structure « atelier » des mails marketing (09/12, demande de Mathias) ─────────
   « Votre espace est prêt » ouvre un moment : il prend la structure « atelier » de la fiche N
   (`corpsSelon("atelier")` de mails-charte.mjs) : la pile de magazines en tête, le texte et LE
   bouton, puis la bande nuit « Ce qui se passe ensuite » et trois étapes en photo. Les images
   sont celles des structures (public/images/mails/charte/structures/), JAMAIS des liens : la règle
   des éditions « un seul `<a` par mail » tient. Mêmes dessins que la coquille, portés ici. */
const IMG_STRUCTURES = "https://www.bellajour.fr/images/mails/charte/structures";
export type Visuel = { src: string; alt: string };
export const VISUELS_MAIL = {
  pile: { src: `${IMG_STRUCTURES}/pile.png`, alt: "Trois magazines Bellajour posés en éventail" },
  tirages: { src: `${IMG_STRUCTURES}/tirages-nuit.jpg`, alt: "Des doubles pages de magazines Bellajour" },
  etape1: { src: `${IMG_STRUCTURES}/etape-1.jpg`, alt: "Des photos sur un téléphone" },
  etape2: { src: `${IMG_STRUCTURES}/etape-2.jpg`, alt: "Une double page composée" },
  etape3: { src: `${IMG_STRUCTURES}/etape-3.jpg`, alt: "Une couverture Bellajour" },
} as const;
/** Une étape : le numéro, sa photo, son titre et sa phrase (texte brut, échappé au rendu). */
export type Etape = { n: string; img: Visuel; t: string; s: string };

const clair = (html: string) => `<div class="gm-ecran"><div class="gm-diff">${html}</div></div>`;

/** La photo d'en-tête pleine largeur, juste sous le bandeau (`photoEnTete`, sans lien). */
/* 09/12 (Mathias) : « Ouvrir mon espace » doit se voir dès l'ouverture, téléphone compris. La pile ne prend
   donc plus toute la largeur : 240 px, centrée, comme le petit visuel de la structure « simple ». */
const photoEnTete = (v: Visuel) =>
  `<!-- photo-en-tete --><tr><td align="center" style="padding: 0 0 28px 0;"><img src="${v.src}" width="240" alt="${echapper(v.alt)}" style="display: block; width: 240px; max-width: 240px; height: auto; border: 0; outline: none; text-decoration: none; margin: 0 auto;" /></td></tr>`;

/** La bande nuit « Ce qui se passe ensuite » et son image (`bandeNuit`, sans bouton). */
const bandeNuit = (lib: string, titreHtml: string, v: Visuel) =>
  `<!-- bande-nuit --><tr><td bgcolor="${C.nuit}" align="left" style="${peint(C.nuit)} padding: 48px ${MARGE}px 32px ${MARGE}px;">
${clair(`<div style="font-family: ${SANS}; font-size: 12px; line-height: 1.3; letter-spacing: ${APPROCHE}; text-transform: uppercase; font-weight: 500; color: ${C.nuitDoux};">${lib}</div>`)}<div style="height: 14px; line-height: 14px; font-size: 0;">&nbsp;</div><div class="titre-nuit" style="font-family: ${SERIF}; font-size: 40px; line-height: 1.05; color: ${C.nuitTexte};">${clair(titreHtml)}</div>
</td></tr>
<tr><td bgcolor="${C.nuit}" style="${peint(C.nuit)} padding: 0;"><img src="${v.src}" width="${LARGEUR}" alt="${echapper(v.alt)}" style="display: block; width: 100%; max-width: ${LARGEUR}px; height: auto; border: 0;" /></td></tr>
<tr><td height="48" style="height: 48px; font-size: 0; line-height: 0;">&nbsp;</td></tr>`;

/** Une étape (`etape` de mails-charte.mjs) : la photo carrée, le numéro en grand, le titre, la phrase. */
const etapeHtml = (e: Etape) => `<tr><td style="padding: 0 ${MARGE}px 28px ${MARGE}px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="180" valign="top" class="etape-photo"><img src="${e.img.src}" width="180" alt="${echapper(e.img.alt)}" class="etape-photo" style="display: block; width: 180px; height: auto; border: 0;" /></td>
<td valign="top" style="padding: 4px 0 0 20px;">
<div style="font-family: ${SERIF}; font-size: 44px; line-height: 1; color: ${C.encre};">${echapper(e.n)}</div>
<div style="padding-top: 12px; font-family: ${SANS}; font-size: 16px; font-weight: bold; color: ${C.encre};">${echapper(e.t)}</div>
<div style="padding-top: 6px; font-family: ${SANS}; font-size: 15px; line-height: 1.5; color: ${C.doux};">${echapper(e.s)}</div>
</td></tr></table></td></tr>`;

/** Le code à six chiffres du mail « Votre code », dans un encart de la charte. */
export function codeEncadre(code: string): string {
  return `<span style="display: inline-block; padding: 12px 22px; border: 1px solid ${C.ligne}; border-radius: 14px; font-family: ${SANS}; font-size: 28px; letter-spacing: 6px; color: ${C.encre};"><strong>${echapper(code)}</strong></span>`;
}

/**
 * Un bloc du mail : un titre, une phrase, et parfois un bouton. Depuis le 20/10, aucun bloc
 * n'écrit plus une adresse en clair : un lien à transmettre se trouve dans l'espace. En V2,
 * c'est un encart (étiquette, texte, bouton).
 */
type Bloc = { titre: string; phrase: string; bouton?: Bouton };

function blocHtml(b: Bloc): string {
  return rangee(
    cadre(`<tr><td style="padding: 22px 24px 0 24px;">${etiquette(echapper(b.titre))}</td></tr>
<tr><td style="padding: 10px 24px ${b.bouton ? 18 : 22}px 24px;">${paragraphe(echapper(b.phrase))}</td></tr>
${b.bouton ? `<tr><td style="padding: 4px 24px 24px 24px;">${boutonHtml(b.bouton)}</td></tr>` : ""}`),
    16
  );
}

function blocTexte(b: Bloc): string[] {
  return ["", b.titre, b.phrase, ...(b.bouton ? [`${b.bouton.libelle} : ${b.bouton.href}`] : [])];
}

/**
 * LA mise en page des mails des éditions, rendez-vous compris, en charte V2 (structure
 * « lettre » de la fiche N, sans la bande de couvertures des particuliers) : le bandeau nuit et
 * son logo, l'étiquette « Édition collective », « Bonjour… » en Georgia italique, le titre, le
 * corps (des paragraphes et des boutons, dans l'ordre), les blocs, les notes en petit, « À très
 * vite, » et la signature, le pied. Un nouveau mail des éditions passe par elle.
 */
export function pageMail(p: {
  titre: string;
  bonjour: string;
  lignes: (Ligne | Bouton)[];
  blocs?: Bloc[];
  notes?: Ligne[];
  /** La structure « atelier » (09/12) : la pile en tête, puis la bande nuit et ses étapes avant la signature. */
  atelier?: { etapes: Etape[] };
}): { html: string; texte: string } {
  const corps = p.lignes
    .map((m, i) => {
      if (estBouton(m)) return rangee(boutonHtml(m), 32);
      /* Deux paragraphes qui se suivent se serrent ; avant un bouton ou à la fin, l'espace du gabarit. */
      const suivant = p.lignes[i + 1];
      return rangee(paragraphe(m.html), suivant && !estBouton(suivant) ? 16 : 32);
    })
    .join("\n");
  const titre = echapper(p.titre);
  const rangs = [
    ...(p.atelier ? [photoEnTete(VISUELS_MAIL.pile)] : []),
    rangee(etiquette("&Eacute;dition collective"), 14),
    rangee(`<p style="margin: 0; font-family: ${SERIF}; font-style: italic; font-size: 24px; line-height: 1.3; color: ${C.encre};">${echapper(p.bonjour)}</p>`, 20),
    rangee(
      `<h1 class="titre-mail" style="margin: 0; font-family: ${SERIF}; font-size: 52px; font-weight: normal; line-height: 1.04; letter-spacing: -0.015em; color: ${C.encre};">${titre}</h1>`,
      24
    ),
    corps,
    ...(p.blocs ?? []).map(blocHtml),
    ...(p.blocs?.length ? [`<tr><td height="16" style="height: 16px; font-size: 0; line-height: 0;">&nbsp;</td></tr>`] : []),
    ...(p.notes ?? []).map((l, i, t) => rangee(paragraphe(l.html, 14, C.doux), i === t.length - 1 ? 32 : 12)),
    ...(p.atelier ? [bandeNuit("&Agrave; l&rsquo;atelier", "Ce qui se passe<br />ensuite.", VISUELS_MAIL.tirages), ...p.atelier.etapes.map(etapeHtml), `<tr><td height="12" style="height: 12px; font-size: 0; line-height: 0;">&nbsp;</td></tr>`] : []),
    rangee(paragraphe("&Agrave; tr&egrave;s vite,"), 6),
    rangee(`<p style="margin: 0; font-family: ${SERIF}; font-size: 20px; line-height: 1.3; color: ${C.encre};">L&rsquo;atelier Bellajour</p>`, 40),
  ];
  const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="fr">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light only" />
<meta name="supported-color-schemes" content="light only" />
<title>${titre}</title>
<!--[if mso]>
<noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
<style type="text/css">
table { border-collapse: collapse; border-spacing: 0; }
td { padding: 0; }
body, table, td, p, a, h1, div { font-family: Helvetica, Arial, sans-serif !important; }
h1 { font-family: Georgia, 'Times New Roman', serif !important; }
</style>
<![endif]-->
<style type="text/css">
:root { color-scheme: light only; supported-color-schemes: light only; }
body, table, td, p, a, h1 { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: ${C.papier}; }
a { text-decoration: none; }
u + .body .gm-ecran { background: #000000; mix-blend-mode: screen; }
u + .body .gm-diff { background: #000000; mix-blend-mode: difference; }
@media screen and (max-width: 620px) {
  .conteneur { width: 100% !important; max-width: 100% !important; }
  .titre-mail { font-size: 40px !important; }
  .etape-photo { width: 112px !important; }
  .titre-nuit { font-size: 34px !important; }
}
</style>
</head>
<body class="body" style="margin: 0; padding: 0; background-color: ${C.papier};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.papier}" style="background-color: ${C.papier};">

<tr><td align="center" bgcolor="${C.nuit}" style="${peint(C.nuit)} padding: 28px ${MARGE}px;">
<img src="${LOGO_MAIL_V2}" width="${LOGO_L}" height="${LOGO_H}" alt="Bellajour" style="display: block; width: ${LOGO_L}px; height: auto; border: 0; margin: 0 auto;" />
</td></tr>

<tr><td align="center" style="padding: 0;">
<table role="presentation" class="conteneur" width="${LARGEUR}" cellpadding="0" cellspacing="0" border="0" style="width: ${LARGEUR}px; max-width: ${LARGEUR}px;">

<tr><td height="${p.atelier ? 24 : 48}" style="height: ${p.atelier ? 24 : 48}px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
${rangs.join("\n")}

<tr><td style="padding: 8px ${MARGE}px 0 ${MARGE}px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" bgcolor="${C.ligne}" style="background-color: ${C.ligne}; height: 1px; line-height: 1px; font-size: 1px;">&nbsp;</td></tr></table>
</td></tr>
<tr><td align="center" style="padding: 24px ${MARGE}px 8px ${MARGE}px;">
<span style="font-family: ${SANS}; font-size: 14px; font-weight: 500; color: ${C.encre}; text-decoration: none;">@bellajour__</span>
</td></tr>
<tr><td align="center" style="padding: 0 ${MARGE}px 48px ${MARGE}px;">
<p style="margin: 0; font-family: ${SANS}; font-size: 12px; line-height: 1.7; color: ${C.doux};">Bellajour &middot; Maison d&rsquo;&eacute;dition du souvenir<br />${MENTION}</p>
</td></tr>

</table>
</td></tr></table>
</body>
</html>`;
  const texteCorps = p.lignes.flatMap((m, i) => {
    if (estBouton(m)) return ["", `${m.libelle} : ${m.href}`];
    return i > 0 && estBouton(p.lignes[i - 1]) ? ["", m.texte] : [m.texte];
  });
  const texte = [
    p.bonjour,
    "",
    ...texteCorps,
    ...(p.blocs ?? []).flatMap(blocTexte),
    ...(p.notes?.length ? ["", ...p.notes.map((l) => l.texte)] : []),
    ...(p.atelier ? ["", "Ce qui se passe ensuite", ...p.atelier.etapes.map((e) => `${e.n} · ${e.t} : ${e.s}`)] : []),
    "",
    "À très vite,",
    "L'atelier Bellajour",
  ].join("\n");
  return { html, texte };
}

/** « Bonjour Camille, » ; sans nom, « Bonjour, ». */
export function bonjour(nom: string | null): string {
  const prenom = (nom ?? "").trim().split(/\s+/)[0];
  return prenom ? `Bonjour ${prenom},` : "Bonjour,";
}

export type DonneesEspacePret = {
  tu: boolean;
  organisation: string;
  evenement: string;
  responsable: string | null;
  /**
   * Les liens de l'édition (T-187), lus par `liensEdition`. Le MAIL n'écrit que
   * le sien (son token, il ne part qu'à son adresse). L'écran « L'édition est
   * créée » montre et copie le sien et celui de l'équipe ; l'adresse de dépôt
   * (`depot`) n'est plus montrée ni envoyée (planche 5, 21/10) : l'écran ne
   * s'en sert que pour former les liens de groupe qu'il crée.
   */
  liens: { responsable: string; equipe: string; depot: string };
  /** « 28 octobre », ou null si la clôture n'est pas fixée (la ligne de résumé de l'écran). */
  cloture: string | null;
};

/**
 * Ce que le mail « Votre espace est prêt » lit d'une édition : la route ET l'écran « L'édition est
 * créée » passent par ici. Depuis la planche 6 du 21/10, le mail ne dit plus ni l'adresse courte
 * « Lien perdu ? » ni le code par appareil (l'espace l'explique quand on en a besoin) : ni
 * `retrouver` ni `avecCode` ici (« Le lien des participants a changé » garde les siens).
 */
export function donneesEspacePret(
  e: TokensEdition & { registre: string; organisation: string; evenement: string; responsable_nom: string | null; cloture_le: string | null },
  origine: string
): DonneesEspacePret {
  return {
    tu: e.registre === "ecole_tu",
    organisation: e.organisation,
    evenement: e.evenement,
    responsable: e.responsable_nom,
    liens: liensEdition(origine, e),
    cloture: e.cloture_le ? formaterJourParis(e.cloture_le) || null : null,
  };
}

/**
 * Où se trouve le lien des participants dans l'espace, et ce que l'espace en
 * fait (`Liens.tsx`, « Partager » ; la fenêtre de partage de
 * `LienContribution.tsx` : le QR code, le message de `partage.ts`, WhatsApp,
 * Mail). Ne sert plus qu'au mail « Le lien des participants a changé », qui ne
 * change pas pour l'instant (planche 6 du 21/10, « dans un second temps »).
 */
function ouTrouverLienParticipants(tu: boolean, cloture: string | null, qr: "le QR code" | "le nouveau QR code"): string {
  const pour = cloture ? `Pour que chacun dépose ses photos, jusqu'au ${cloture}.` : "Pour que chacun dépose ses photos.";
  return tu
    ? `${pour} Il est dans ton espace, page Photos, onglet « Les liens » : « Partager » y prépare le message et ${qr}, à envoyer par WhatsApp ou par mail.`
    : `${pour} Il est dans votre espace, page Photos, onglet « Les liens » : « Partager » y prépare le message et ${qr}, à envoyer par WhatsApp ou par mail.`;
}

/**
 * Le premier mail : l'espace est ouvert, voici SON lien (planche 6 du 21/10, validée par
 * Mathias, « allégé ») : un titre, « Bonjour <prénom>, », deux lignes (l'espace est ouvert ; ce
 * lien est le sien, il y fait tout), UN bouton « Ouvrir mon espace », une ligne pour la suite
 * (« Votre équipe et les participants : tout se partage depuis l'espace. »), la signature. Même
 * `pageMail` que les autres : on a retiré des blocs, rien redessiné. Plus aucun bloc « Le lien de
 * votre équipe » ni « Le lien des participants », plus de note « Lien perdu ? » ni du code par
 * appareil. Envoyé par l'atelier depuis la fiche ou l'écran « L'édition est créée ».
 */
export function mailEspacePret(d: DonneesEspacePret): Mail {
  const v = (vous: string, toi: string) => (d.tu ? toi : vous);
  const { html, texte } = pageMail({
    titre: v("Votre espace est prêt", "Ton espace est prêt"),
    bonjour: bonjour(d.responsable),
    lignes: [
      ligne(v(`L'espace de votre édition « ${d.evenement} » est ouvert.`, `L'espace de ton édition « ${d.evenement} » est ouvert.`)),
      /* 09/12 (Mathias) : le bouton monte sous la première ligne, pour se voir dès l'ouverture du mail. */
      { href: d.liens.responsable, libelle: "Ouvrir mon espace" },
      ligne(v("Photos, style, bon à tirer : tout s'y fait depuis ce lien. Gardez-le pour vous.", "Photos, style, bon à tirer : tout s'y fait depuis ce lien. Garde-le pour toi.")),
      ligne(v("Votre équipe et les participants : tout se partage depuis l'espace.", "Ton équipe et les participants : tout se partage depuis l'espace.")),
    ],
    /* 09/12 : la structure « atelier », trois étapes qui suivent le menu de l'espace (Photos, Style, Bon à tirer). */
    atelier: {
      etapes: [
        { n: "01", img: VISUELS_MAIL.etape1, t: "Les photos", s: d.cloture ? `Chacun dépose les siennes, jusqu'au ${d.cloture}.` : "Chacun dépose les siennes." },
        { n: "02", img: VISUELS_MAIL.etape2, t: "Le style", s: v("Huit questions sur vos goûts.", "Huit questions sur tes goûts.") },
        { n: "03", img: VISUELS_MAIL.etape3, t: "Le bon à tirer", s: v("Vous validez, nous imprimons.", "Tu valides, nous imprimons.") },
      ],
    },
  });
  return { sujet: `${v("Votre", "Ton")} espace Bellajour est prêt · ${d.evenement}`, html, texte };
}

/* ─────────────── « Votre lien a changé » (T-196, décision de Mathias du 20/10) ───────────────
   Quand l'ATELIER régénère le lien du responsable ou celui des participants, le
   responsable apprend que l'ancien ne marche plus et reçoit le nouveau. Le lien de
   l'équipe n'en a pas (il se transmet par le responsable) ; un lien de contribution
   supprimé par le responsable non plus (il ne veut peut-être plus que ces personnes
   l'aient) : sa page dit seulement « Ce lien ne fonctionne plus ». Texte proposé par
   Claude le 20/10, relu par Mathias le même jour ; retouche : le nouveau lien des
   participants ne s'écrit plus, le mail dit où il est dans l'espace (page Photos,
   onglet « Les liens ») et ouvre SON espace. Rien ne part tant que `COLLECTIF_MAILS`
   est fermé. */

/** Les deux liens dont la régénération prévient le responsable. */
export type LienPrevenu = "responsable" | "depot";

export function lienPrevenu(quel: string): quel is LienPrevenu {
  return quel === "responsable" || quel === "depot";
}

export type DonneesLienRegenere = {
  tu: boolean;
  quel: LienPrevenu;
  evenement: string;
  responsable: string | null;
  /**
   * Le lien qui a changé, tel qu'il est maintenant : le sien ou celui des
   * participants. Le mail ne l'écrit que pour le sien ; celui des participants
   * se trouve dans l'espace (20/10).
   */
  lien: string;
  /** SON lien (son token) : le bouton « Ouvrir mon espace ». Le mail ne part qu'à son adresse. */
  espace: string;
  /** Les liens de contribution actifs, coupés avec le lien des participants (ils portent son token). */
  contributions: number;
  /** « 28 octobre », ou null si la clôture n'est pas fixée. */
  cloture: string | null;
  /** Le code par appareil (T-154) est en service : un nouveau lien du responsable rend ses appareils inconnus. */
  avecCode: boolean;
  /** L'adresse courte pour retrouver son lien (« bellajour.fr/espace »), ou null. */
  retrouver: string | null;
};

/** Ce que le mail lit d'une édition (APRÈS la régénération : les tokens sont les nouveaux). La route ET l'aperçu passent par ici. */
export function donneesLienRegenere(
  e: TokensEdition & { registre: string; evenement: string; responsable_nom: string | null; cloture_le: string | null },
  quel: LienPrevenu,
  origine: string,
  contributions: number,
  avecCode: boolean
): DonneesLienRegenere {
  const liens = liensEdition(origine, e);
  return {
    tu: e.registre === "ecole_tu",
    quel,
    evenement: e.evenement,
    responsable: e.responsable_nom,
    lien: quel === "responsable" ? liens.responsable : liens.depot,
    espace: liens.responsable,
    contributions: Math.max(0, Math.floor(contributions)),
    cloture: e.cloture_le ? formaterJourParis(e.cloture_le) || null : null,
    avecCode,
    retrouver: origine ? `${origine.replace(/^https?:\/\//, "")}/espace` : null,
  };
}

export function mailLienRegenere(d: DonneesLienRegenere): Mail {
  const v = (vous: string, toi: string) => (d.tu ? toi : vous);
  const notes: Ligne[] = [];
  if (d.retrouver)
    notes.push(ligne(v(`Lien perdu ? Retrouvez-le à tout moment sur ${d.retrouver}.`, `Lien perdu ? Retrouve-le à tout moment sur ${d.retrouver}.`)));

  if (d.quel === "responsable") {
    notes.unshift(ligne(v("Ce lien vous est personnel : gardez ce mail, il vous servira à revenir.", "Ce lien t'est personnel : garde ce mail, il te servira à revenir.")));
    if (d.avecCode)
      notes.push(
        ligne(
          v(
            "Sur chaque téléphone ou ordinateur, l'espace s'ouvre d'abord en lecture : pour modifier, il vous envoie un code à cette adresse.",
            "Sur chaque téléphone ou ordinateur, l'espace s'ouvre d'abord en lecture : pour modifier, il t'envoie un code à cette adresse."
          )
        )
      );
    const { html, texte } = pageMail({
      titre: v("Votre lien a changé", "Ton lien a changé"),
      bonjour: bonjour(d.responsable),
      lignes: [
        ligne(
          v(
            `L'atelier a changé le lien de votre espace « ${d.evenement} » : l'ancien ne fonctionne plus. Voici le nouveau.`,
            `L'atelier a changé le lien de ton espace « ${d.evenement} » : l'ancien ne fonctionne plus. Voici le nouveau.`
          )
        ),
        { href: d.lien, libelle: "Ouvrir mon espace" },
      ],
      notes,
    });
    return { sujet: `${v("Votre nouveau lien", "Ton nouveau lien")} Bellajour · ${d.evenement}`, html, texte };
  }

  const lignes: Ligne[] = [
    ligne(
      v(
        `L'atelier a changé le lien des participants de « ${d.evenement} » : l'ancien ne fonctionne plus, ni le QR code qui y menait. Partagez le nouveau à sa place.`,
        `L'atelier a changé le lien des participants de « ${d.evenement} » : l'ancien ne fonctionne plus, ni le QR code qui y menait. Partage le nouveau à sa place.`
      )
    ),
    ligne("Les photos déjà reçues sont gardées."),
  ];
  if (d.contributions === 1)
    lignes.push(
      ligne(
        v(
          "Votre lien de contribution a changé aussi : retrouvez-le dans votre espace, page Photos, onglet « Les liens », et partagez-le de nouveau.",
          "Ton lien de contribution a changé aussi : retrouve-le dans ton espace, page Photos, onglet « Les liens », et partage-le de nouveau."
        )
      )
    );
  else if (d.contributions > 1)
    lignes.push(
      ligne(
        v(
          `Vos ${d.contributions} liens de contribution ont changé aussi : retrouvez-les dans votre espace, page Photos, onglet « Les liens », et partagez-les de nouveau.`,
          `Tes ${d.contributions} liens de contribution ont changé aussi : retrouve-les dans ton espace, page Photos, onglet « Les liens », et partage-les de nouveau.`
        )
      )
    );
  const { html, texte } = pageMail({
    titre: "Le lien des participants a changé",
    bonjour: bonjour(d.responsable),
    lignes,
    blocs: [
      {
        titre: "Le nouveau lien des participants",
        phrase: ouTrouverLienParticipants(d.tu, d.cloture, "le nouveau QR code"),
        bouton: { href: d.espace, libelle: "Ouvrir mon espace" },
      },
    ],
    notes,
  });
  return { sujet: `Nouveau lien des participants · ${d.evenement}`, html, texte };
}

export type DonneesCodeAppareil = {
  tu: boolean;
  evenement: string;
  /** Le nom du responsable (« Bonjour Camille, »), ou null : « Bonjour, ». Le code ne part qu'à son adresse. */
  responsable: string | null;
  /** Les six chiffres, en clair : ce mail est le SEUL endroit où ils s'écrivent. */
  code: string;
  /** Sa durée de validité, telle qu'elle s'écrit (« 24 heures »). */
  duree: string;
  /** L'adresse du site (bellajour.fr, ou la version d'essai) : la personne sait d'où vient la demande. */
  site: string;
};

/** Le code pour modifier (T-154) : demandé par le responsable depuis un appareil pas encore reconnu. */
export function mailCodeAppareil(d: DonneesCodeAppareil): Mail {
  const v = (vous: string, toi: string) => (d.tu ? toi : vous);
  const espace = `${d.code.slice(0, 3)} ${d.code.slice(3)}`;
  const { html, texte } = pageMail({
    titre: v("Votre code", "Ton code"),
    bonjour: bonjour(d.responsable),
    lignes: [
      ligne(v(`Pour modifier l'espace de « ${d.evenement} » depuis ce nouvel appareil, saisissez ce code :`, `Pour modifier l'espace de « ${d.evenement} » depuis ce nouvel appareil, saisis ce code :`)),
      /* Le code dans un encart de la charte (filet, papier). */
      { html: codeEncadre(espace), texte: espace },
      ligne(`Il est valable ${d.duree}, sur l'appareil qui l'a demandé.`),
    ],
    notes: [
      ligne(
        v(
          "Vous n'êtes pas à l'origine de cette demande ? Ignorez ce mail : sans ce code, personne ne peut modifier votre espace.",
          "Tu n'es pas à l'origine de cette demande ? Ignore ce mail : sans ce code, personne ne peut modifier ton espace."
        )
      ),
      ligne(`Demande faite depuis ${d.site.replace(/^https?:\/\//, "")}.`),
    ],
  });
  return { sujet: `${v("Votre", "Ton")} code Bellajour : ${espace}`, html, texte };
}

export type DonneesRetrouver = {
  tu: boolean;
  organisation: string;
  evenement: string;
  responsable: string | null;
  /** Le lien du responsable (son token) : il ne part qu'à son adresse, qui vient de le demander. */
  lien: string;
};

/** « Retrouver mon espace » (T-154) : le responsable a tapé son adresse, voici son lien. */
export function mailRetrouverEspace(d: DonneesRetrouver): Mail {
  const v = (vous: string, toi: string) => (d.tu ? toi : vous);
  const { html, texte } = pageMail({
    titre: v("Votre lien", "Ton lien"),
    bonjour: bonjour(d.responsable),
    lignes: [
      ligne(v(`Voici le lien de votre espace « ${d.evenement} » (${d.organisation}).`, `Voici le lien de ton espace « ${d.evenement} » (${d.organisation}).`)),
      { href: d.lien, libelle: "Ouvrir mon espace" },
    ],
    notes: [
      ligne(v("Ce lien vous est personnel : gardez ce mail, il vous servira à revenir.", "Ce lien t'est personnel : garde ce mail, il te servira à revenir.")),
      ligne(
        v(
          "Vous n'êtes pas à l'origine de cette demande ? Ignorez ce mail : il n'est parti qu'à votre adresse.",
          "Tu n'es pas à l'origine de cette demande ? Ignore ce mail : il n'est parti qu'à ton adresse."
        )
      ),
    ],
  });
  return { sujet: `${v("Votre", "Ton")} lien Bellajour · ${d.evenement}`, html, texte };
}
