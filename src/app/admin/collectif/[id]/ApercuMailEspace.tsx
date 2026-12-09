"use client";

/* L'aperçu du mail « Votre espace est prêt » (09/12), tel qu'il partirait : le HTML vient du GET
   de la route `mail-espace` (même `mailEspacePret`, même origine des liens que l'envoi), l'objet et
   l'adresse de ses en-têtes. Partagé par l'écran « L'édition est créée » et l'onglet « Réglages et
   liens » de la fiche. LECTURE SEULE : la route ne répond qu'à l'atelier connecté, rien n'est écrit
   ni envoyé, et le cadre est isolé (`sandbox` sans scripts ni fenêtres, `<base target="_blank">`) :
   un clic sur « Ouvrir mon espace » dans l'aperçu ne mène nulle part, il n'ouvre pas l'espace du
   client à sa place. L'envoi reste celui de `useEnvoiEspace`, en deux temps. */

import { useEffect, useState } from "react";

type Lu = { html: string; sujet: string | null; a: string | null } | { erreur: string };

function enTete(rep: Response, nom: string): string | null {
  const v = rep.headers.get(nom);
  if (!v) return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return null;
  }
}

/** Le HTML du mail, ses liens rendus inertes dans le cadre (une `<base>` qui vise une fenêtre que le bac à sable interdit). */
function inerte(html: string): string {
  return html.replace(/<head>/i, '<head>\n<base target="_blank" />');
}

export default function ApercuMailEspace({ id, entete = true }: { id: string; entete?: boolean }) {
  const [lu, setLu] = useState<Lu | null>(null);
  const [hauteur, setHauteur] = useState(640);

  useEffect(() => {
    let vivant = true;
    fetch(`/api/admin/collectif/editions/${id}/mail-espace`, { cache: "no-store" })
      .then(async (rep) => {
        if (!rep.ok) throw new Error(String(rep.status));
        const html = await rep.text();
        if (vivant) setLu({ html, sujet: enTete(rep, "x-mail-sujet"), a: enTete(rep, "x-mail-a") });
      })
      .catch((e: unknown) => {
        if (vivant) setLu({ erreur: e instanceof Error && e.message === "401" ? "Session expirée : reconnectez-vous pour voir le mail." : "Aperçu indisponible pour l'instant." });
      });
    return () => {
      vivant = false;
    };
  }, [id]);

  if (!lu) return <p className="eca-note">{"Chargement de l'aperçu…"}</p>;
  if ("erreur" in lu)
    return (
      <p className="eca-message eca-message--erreur" role="alert">
        {lu.erreur}
      </p>
    );

  const cadre = (
    <iframe
      className="eca-mail-cadre"
      srcDoc={inerte(lu.html)}
      sandbox="allow-same-origin"
      title="Aperçu du mail « Votre espace est prêt »"
      style={{ height: hauteur }}
      onLoad={(ev) => {
        const doc = ev.currentTarget.contentDocument;
        if (doc?.documentElement) setHauteur(doc.documentElement.scrollHeight);
      }}
    />
  );
  /* Sans en-tête, le cadre seul : l'écran « L'édition est créée » a déjà sa boîte, son « À » et son « Objet » (lus par le serveur). */
  if (!entete) return cadre;
  return (
    <div className="eca-mail eca-mail--fiche" aria-label="Aperçu du mail">
      <span className="eca-mail-entete">
        <span>
          À : <b>{lu.a ?? "aucune adresse dans les réglages"}</b>
        </span>
        <span>
          Objet : <b>{lu.sujet ?? "?"}</b>
        </span>
      </span>
      {cadre}
    </div>
  );
}
