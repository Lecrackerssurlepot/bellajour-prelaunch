/* La page qu'ouvrent les participants (le lien ou le QR code), en petit, à côté du
   message d'invitation (T-190, planche 11 du 19/10 au soir, validée par Mathias) :
   « Où va ce message ? » — sous le nom de l'événement, entouré d'un pointillé.

   Le patron est `src/app/depot/[token]/Depot.tsx` : la marque, « <organisation>
   vous invite » (« t'invite » en tu), le nom de l'événement, le message S'IL EST ÉCRIT
   (vide, la vraie page n'affiche rien : `invitationEcrite`), puis ce que la page demande
   vraiment : l'e-mail, le prénom, le nom, la case de l'accord (son texte légal n'est pas
   recopié ici), et le bouton. Il suit la frappe : ce sont les valeurs du formulaire, rien
   n'est lu en base. Un aperçu, pas la page : rien n'y est cliquable. Les couleurs sont des
   jetons (`--eca-tel-*`, formulaire.css).

   06/12 (D37) : le même texte part avec chaque lien partagé. Sous le téléphone, le
   message TEL QU'IL PART (`messagePartage`, partage.ts : l'événement et un groupe
   d'exemple, le message, une ligne vide, un lien d'exemple). Corrigé le même jour : l'aperçu
   annonçait « Votre prénom et votre nom (facultatif) » et la phrase par défaut, alors que la
   page demande l'e-mail, le prénom, le nom et l'accord, et n'affiche rien sans message. */

import { messagePartage, NOMS_POUR_COMMENCER } from "@/lib/collectif/partage";

type Props = { organisation: string; evenement: string; message: string; registre: string };

/** Un lien d'exemple : la forme courte réelle (`/l/<clé>`), jamais un vrai lien. */
const LIEN_EXEMPLE = "https://www.bellajour.fr/l/…";

export default function ApercuDepot({ organisation, evenement, message, registre }: Props) {
  const tu = registre === "ecole_tu";
  const org = organisation.trim();
  const titre = evenement.trim();
  const texte = message.trim();
  const partage = messagePartage({
    groupe: NOMS_POUR_COMMENCER[1],
    organisation: org,
    evenement: titre || "Nom de l'événement",
    url: LIEN_EXEMPLE,
    plafond: null,
    cloture: "",
    tu,
    invitation: texte,
  }).texte;
  return (
    <div className="eca-fm-apercus">
      <div className="eca-fm-tel" role="img" aria-label="Aperçu de la page des participants">
        <div className="eca-fm-tel-ecran" aria-hidden="true">
          <span className="eca-fm-tel-marque">
            Bellajour<small>Édition collective</small>
          </span>
          <span className={org ? "eca-fm-tel-sur" : "eca-fm-tel-sur eca-fm-tel--attente"}>
            {`${org || "L'organisation"} ${tu ? "t’invite" : "vous invite"}`}
          </span>
          <span className={titre ? "eca-fm-tel-titre" : "eca-fm-tel-titre eca-fm-tel--attente"}>{titre || "Nom de l'événement"}</span>
          {texte ? <span className="eca-fm-tel-msg">{texte}</span> : null}
          <span className="eca-fm-tel-lbl">{tu ? "Ton email" : "Votre email"}</span>
          <span className="eca-fm-tel-champ" />
          <span className="eca-fm-tel-lbl">{tu ? "Ton prénom" : "Votre prénom"}</span>
          <span className="eca-fm-tel-champ" />
          <span className="eca-fm-tel-lbl">{tu ? "Ton nom" : "Votre nom"}</span>
          <span className="eca-fm-tel-champ" />
          <span className="eca-fm-tel-accord">
            <span className="eca-fm-tel-case" />
            <span className="eca-fm-tel-ligne" />
          </span>
          <span className="eca-fm-tel-bouton" />
        </div>
      </div>
      <div className="eca-fm-partage" role="group" aria-label="Le message qui part avec un lien">
        <span className="eca-fm-partage-titre">Part avec le lien</span>
        <p className="eca-fm-partage-texte">{partage}</p>
      </div>
    </div>
  );
}
