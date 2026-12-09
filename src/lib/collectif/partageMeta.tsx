/* Ce qu'un lien du collectif montre quand on le colle dans un message
   (WhatsApp, iMessage, mail) : le nom de l'événement, rien du produit
   particulier, aucun prix. `imagePartage` fabrique l'image, sans police
   téléchargée (la leçon du 15/09 : une police injoignable fait échouer l'image).

   ⚠️ Un lien inconnu, fermé ou archivé donne `metaNeutre` : « Bellajour », et
   AUCUNE information sur l'édition (pas d'annuaire, PRD §10). */

import { ImageResponse } from "next/og";
import type { Metadata } from "next";
import type { Registre } from "./types";

export const TAILLE_PARTAGE = { width: 1200, height: 630 } as const;

export type TeteDePartage = { evenement: string; registre: Registre };

const NEUTRE = "Bellajour";

/** Les balises d'un lien sans édition lisible : le nom de la maison, c'est tout. */
export function metaNeutre(): Metadata {
  return {
    title: NEUTRE,
    description: NEUTRE,
    robots: { index: false, follow: false, nocache: true },
    openGraph: { title: NEUTRE, description: NEUTRE, url: "/", siteName: NEUTRE, type: "website", locale: "fr_FR" },
    twitter: { card: "summary_large_image", title: NEUTRE, description: NEUTRE },
  };
}

/** Les balises d'un lien lisible. `deposer` : le lien des participants ; sinon l'espace du responsable. */
export function metaDeLEdition(t: TeteDePartage, deposer: boolean): Metadata {
  const titre = `${t.evenement} · Bellajour`;
  const tu = t.registre === "ecole_tu";
  const description = deposer
    ? tu
      ? "Dépose tes photos pour le magazine."
      : "Déposez vos photos pour le magazine."
    : tu
      ? "Ton espace pour le magazine."
      : "Votre espace pour le magazine.";
  return {
    title: titre,
    description,
    robots: { index: false, follow: false, nocache: true },
    /* `url: "/"` : l'origine seule (metadataBase), jamais le token ni `?p=`. */
    openGraph: { title: titre, description, url: "/", siteName: NEUTRE, type: "website", locale: "fr_FR" },
    twitter: { card: "summary_large_image", title: titre, description },
  };
}

/** Taille de police selon la longueur, pour que le nom tienne en deux lignes au plus. */
function tailleDuNom(nom: string): number {
  const n = nom.length;
  if (n <= 14) return 150;
  if (n <= 28) return 110;
  if (n <= 52) return 80;
  return 60;
}

/* 09/12 (Mathias) : l'image en charte V2, comme le mail « Votre espace est prêt » : fond papier, logo encre,
   l'étiquette « Édition collective », le nom de l'événement, et la pile de magazines à droite. Les deux
   images sont lues sur le vrai site (déjà servies depuis le 27/11) ; si elles ne répondent pas, l'image
   sort sans elles plutôt que d'échouer. Aucune police téléchargée (leçon du 15/09). L'ancienne version
   sombre : archive/partage-image-sombre-2026-12/. */
const SITE = "https://www.bellajour.fr";
const PAPIER = "#ffffff";
const ENCRE = "#0c0c0d";
const DOUX = "#6f6f6e";

async function enDonnees(chemin: string): Promise<string | null> {
  try {
    const r = await fetch(`${SITE}${chemin}`, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) return null;
    return `data:image/png;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/** L'image 1200×630 : le logo, « Édition collective », le nom de l'événement ; la pile de magazines à droite. */
export async function imagePartage(evenement: string | null): Promise<ImageResponse> {
  const nom = evenement ? evenement.trim().slice(0, 90) : "";
  const [logo, pile] = await Promise.all([enDonnees("/images/v2/mail/logo-encre-420.png"), enDonnees("/images/mails/charte/structures/pile.png")]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPIER, color: ENCRE, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: pile ? 640 : 1200, padding: "72px 0 72px 80px" }}>
          {logo ? <img src={logo} width={210} height={80} alt="" /> : <div style={{ display: "flex", fontSize: 40 }}>{NEUTRE}</div>}
          <div style={{ display: "flex", flexDirection: "column" }}>
            {nom ? (
              <div style={{ display: "flex", fontSize: 22, letterSpacing: "0.14em", textTransform: "uppercase", color: DOUX, marginBottom: 22 }}>Édition collective</div>
            ) : null}
            <div style={{ display: "flex", fontSize: nom ? Math.round(tailleDuNom(nom) * 0.62) : 80, lineHeight: 1.05, fontWeight: 600, letterSpacing: "-0.02em", maxHeight: 300, overflow: "hidden" }}>
              {nom || NEUTRE}
            </div>
          </div>
        </div>
        {pile ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 560 }}>
            <img src={pile} width={520} height={373} alt="" />
          </div>
        ) : null}
      </div>
    ),
    { ...TAILLE_PARTAGE }
  );
}
