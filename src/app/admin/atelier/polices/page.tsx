import { redirect } from "next/navigation";
import { quiEstConnecte } from "@/lib/admin-session";
import { collectifOuvert } from "@/lib/collectif/interrupteur";
import { lireBibliotheque } from "@/lib/polices/serveur";
import BarreAtelier, { liensParticuliers } from "../../BarreAtelier";
import Polices from "./Polices";
import "../../admin.css";
import "../atelier.css";
import "./polices.css";

/**
 * /admin/atelier/polices (09/12, atelier de style, temps 2) : la bibliothèque de
 * polices. On dépose un fichier ou on nomme une police Google Fonts, on saisit sa
 * licence (sans licence complète : essai interne seulement), on compose des combos
 * TC-xx. Tables `polices` et `combos` (migration 20261209), fichiers dans R2.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Atelier · polices", robots: { index: false, follow: false } };

export default async function PagePolices() {
  const qui = await quiEstConnecte();
  if (!qui) redirect("/admin/login");
  let b: Awaited<ReturnType<typeof lireBibliotheque>>;
  try {
    b = await lireBibliotheque();
  } catch {
    b = { ok: false, absente: false, code: "exception" };
  }
  return (
    <div className="adm-root ate-root pol-root">
      <BarreAtelier monde="particuliers" collectif={collectifOuvert()} liens={liensParticuliers(false)} />
      <Polices
        polices={b.ok ? b.polices : []}
        combos={b.ok ? b.combos : []}
        absente={!b.ok && b.absente}
        erreur={!b.ok && !b.absente}
      />
    </div>
  );
}
