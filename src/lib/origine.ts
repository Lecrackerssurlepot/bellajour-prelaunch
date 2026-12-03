/**
 * L'origine de retour d'un paiement : celle du navigateur si on la connaît,
 * le site sinon. Copie de `originDeConfiance` de `/api/atelier/checkout`
 * (un fichier de route ne peut pas exporter d'aide) : la carte cadeau la lit
 * d'ici, la route de l'atelier n'a pas été touchée.
 */
import { origineDuSite } from "@/lib/site";

/* Le vrai site seulement (ou le poste local) : voir src/lib/site.ts. */
export const SITE_URL = origineDuSite(process.env.NEXT_PUBLIC_SITE_URL);

export function originDeConfiance(brut: string | null): string {
  if (!brut) return SITE_URL;
  let u: URL;
  try {
    u = new URL(brut);
  } catch {
    return SITE_URL;
  }
  const h = u.hostname;
  const httpsOuLocal = u.protocol === "https:" || h === "localhost";
  const connu =
    httpsOuLocal &&
    (u.origin === new URL(SITE_URL).origin ||
      h === "bellajour.fr" ||
      h === "www.bellajour.fr" ||
      (h.endsWith(".vercel.app") && h.startsWith("bellajour-prelaunch")) ||
      /* 02/12 — la machine locale hors de Vercel (une recette locale tourne en
         `next start`, NODE_ENV=production). Même règle que /api/atelier/checkout. */
      (h === "localhost" && !process.env.VERCEL));
  return connu ? u.origin : SITE_URL;
}
