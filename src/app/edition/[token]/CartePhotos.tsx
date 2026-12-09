"use client";

/* L'encart « Les photos » du tableau de bord (PRD §14.2, maquette Espace).
   Il change dès qu'il se passe quelque chose :
   - aucune photo, aucun lien : la ZONE DE DÉPÔT est déjà ouverte, et en bas
     « Inviter des proches à ajouter leurs photos » ;
   - un lien créé, rien reçu : la carte du lien (QR, Copier, WhatsApp, Mail) ;
   - des photos reçues : le total, les dossiers (un par lien, « Mes photos »…),
     une mosaïque, et les gestes.
   Le lien d'équipe voit les compteurs, sans aucun geste.

   TÉLÉPHONE (planches du 04/12/2026, « 1 · Tableau de bord ») : la carte a une seconde mise en page (`.ec-tdb-tel`), l'ordinateur garde la sienne
   (`.ec-tdb-ordi`, `display: contents` au-dessus de 860 px, masquée dessous). Avec des photos : « N photos · P participants » et un « ··· » qui porte
   « Terminer la collecte » (la même fenêtre), la mosaïque qui est un lien vers Photos (le bouton « Voir les photos » n'existe plus au téléphone),
   « Déposer » et « Inviter ». Sans photo : le QR code du lien le plus récent, « Partager » et « Déposer » ; sans lien, UN geste « Créer le QR code ». */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ligneOubli, pastilleCollecteTerminee } from "@/lib/collectif/finCollecte";
import { corpsSondagePhotos, lireEtatSondage, SONDAGE_TABLEAU_MS } from "@/lib/collectif/arrivees";
import { useSondage } from "../_composants/useSondage";
import FenetreLien, { CarteLien, donneesDePartage, useTelephonePartageur } from "../_composants/LienContribution";
import { useFenetreEnvoi } from "../_composants/depot/DepotContexte";
import ZoneDepot from "../_composants/depot/ZoneDepot";
import Fenetre from "../_composants/Fenetre";
import { FenetreTerminerCollecte } from "../_composants/FinCollecte";
import { partagerSurLeTelephone } from "@/lib/collectif/photosSimples";
import { BoutonMail, BoutonPartager, CadreQr, useQrDuLien } from "../_composants/QrInviter";
import { ModifierLeMessage, useInvitation } from "../_composants/Invitation";
import type { DossierPhotos, LienContribution } from "./donnees";
import { ICONES, Trace } from "./photos/Grille";
import { MenuLien, useMenuLien } from "./photos/MenuLien";
/* Le grand QR du téléphone (`FeuilleQr`, ouvert par la pilule « QR code » de `BoutonsPartage`) est une feuille `ec-s-*` : sa feuille de style n'était chargée que par Photos. */
import "./photos/simple.css";

type Props = {
  token: string;
  ecrire: boolean;
  ouverte: boolean;
  photos: number;
  participants: number;
  /** « Ma sélection » (T-182). */
  selection: number;
  /** Le responsable peut terminer la collecte (D25) ; jamais l'équipe. */
  terminer: boolean;
  /** La clôture (ISO), pour dire « Collecte terminée le 21 octobre à 11 h 24 » ; `null` sans date. */
  termineLe: string | null;
  /** « Un oubli ? Écrivez à l'atelier » : le responsable seulement, tant que l'atelier peut rouvrir. */
  oubli: boolean;
  dossiers: DossierPhotos[];
  mosaique: string[];
  liens: LienContribution[];
  max: number;
  organisation: string;
  evenement: string;
  cloture: string;
  statut: string;
  lienPhotos: string;
  tu: boolean;
  /** T-159 : « Les photos de cette édition ont été supprimées le … » (30 jours après la livraison) ; sinon `null`. */
  effacees: string | null;
};

/* Les pastilles de dossiers : au-delà, une pastille « +N » mène à la page Photos. */
const PASTILLES_MAX = 5;
/* La mosaïque : une grande photo et quatre petites. */
const MOSAIQUE_MAX = 5;

export default function CartePhotos(p: Props) {
  const [fenetre, setFenetre] = useState(false);
  const [deposer, setDeposer] = useState(false);
  const [inviter, setInviter] = useState(false);
  const menuPlus = useMenuLien();
  const envoi = useFenetreEnvoi();
  /* Le message d'invitation EN MÉMOIRE (06/12, D37) : modifié dans « Réglages », le partage suivant part avec lui. */
  const invitation = useInvitation().texte;
  const contexte = { organisation: p.organisation, evenement: p.evenement, cloture: p.cloture, tu: p.tu, invitation };
  const dernier = p.liens[p.liens.length - 1] ?? null;
  const router = useRouter();
  const peutPartager = useTelephonePartageur();
  /* « Inviter » (09/12, retour de Mathias : moins de gestes) : au téléphone qui sait partager, la feuille de partage s'ouvre D'UN TOUCHER sur le lien le plus récent,
     avec son message. Plusieurs liens : le plus récent d'abord ; un autre lien, ou le QR, passe par la pilule « QR code » (la fenêtre : « Tous les liens »).
     Sans lien, ou sans partage natif, ou si la feuille échoue : la fenêtre « Inviter ». L'appel part TOUJOURS du toucher (Safari refuse `navigator.share` hors d'un geste). */
  async function inviterDirect() {
    if (!dernier || !peutPartager) {
      setInviter(true);
      return;
    }
    const issue = await partagerSurLeTelephone(navigator, true, donneesDePartage(dernier, contexte));
    if (issue === "repli") setInviter(true);
  }
  /* Le QR du lien le plus récent, ou le seul geste qui en crée un (téléphone). La page se relit une fois le lien écrit. */
  const qr = useQrDuLien({
    token: p.token,
    max: p.max,
    evenement: p.evenement,
    existant: dernier ? { libelle: dernier.libelle, url: dernier.url, plafond: dernier.plafond, recues: dernier.recues } : null,
    onCree: () => router.refresh(),
  });
  /* Les photos qui arrivent pendant que le tableau est ouvert (T-181) : une lecture LÉGÈRE
     chaque minute, onglet visible ; si le nombre a bougé, la page se relit. Le NOMBRE et les
     participants se lisent dans la réponse du sondage elle-même et s'affichent aussitôt : la
     relecture de la page (`router.refresh()`) apporte les dossiers et la mosaïque, mais elle ne
     repeint pas toujours (14/10) ; sans elle, l'encart d'une édition qui part de zéro ne
     passait JAMAIS de « Lien envoyé, en attente » aux photos (21/10, test de Mathias). */
  const [enDirect, setEnDirect] = useState<{ photos: number; personnes: number | null } | null>(null);
  /* La page rendue par le serveur est en retard sur ce que le sondage a vu. */
  const enRetard = enDirect !== null && enDirect.photos !== p.photos;
  const photos = enRetard ? enDirect.photos : p.photos;
  const participants = enRetard ? (enDirect.personnes ?? p.participants) : p.participants;
  const etat = photos > 0 ? "photos" : deposer || !dernier ? "vide" : "lien";
  useSondage(
    async () => {
      const rep = await fetch("/api/collectif/photos/etat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpsSondagePhotos(p.token, null, photos)) });
      if (!rep.ok) return;
      const j = lireEtatSondage(await rep.json().catch(() => null));
      if (!j || j.photos === photos) return;
      setEnDirect({ photos: j.photos, personnes: j.personnes ?? enDirect?.personnes ?? null });
      router.refresh();
    },
    SONDAGE_TABLEAU_MS,
    p.ouverte
  );
  const nouvelles = enRetard ? Math.max(0, enDirect.photos - p.photos) : 0;

  /* « Toutes les photos sont là ? » (D25, planche 4) : le responsable termine la collecte
     lui-même, en deux temps (la fenêtre et l'appel sont ceux de la page Photos :
     `FinCollecte.tsx`). La réponse s'affiche aussitôt (la relecture de la page ne repeint pas
     toujours) : `fait` ferme l'encart sans attendre, et la ligne d'état dit quand. */
  const [fin, setFin] = useState<"repos" | "confirmer" | "fait">("repos");
  const [termineLocal, setTermineLocal] = useState<string | null>(null);
  const ouverte = p.ouverte && fin !== "fait";
  const termineLe = termineLocal ?? p.termineLe;
  /* Collecte terminée : l'en-tête de page dit déjà « l'atelier compose ». La carte garde la date
     (à droite, courte) et, en dessous, une ligne discrète : liens fermés, et l'oubli pour le responsable. */
  const etatCourt = !ouverte ? pastilleCollecteTerminee(termineLe) : p.statut;
  const ligneFin = !ouverte ? (
    <p className="ec-note ec-ph-fin">
      Liens fermés.
      {(p.oubli || fin === "fait") && p.terminer ? ` ${ligneOubli(p.tu)}` : ""}
    </p>
  ) : null;

  const v = (vous: string, toi: string) => (p.tu ? toi : vous);
  /* Le bandeau « N nouvelles photos » : le même sur les deux mises en page. */
  const annonce = nouvelles ? (
    <div className="ec-ph-annonce" role="status">
      <span className="ec-ph-annonce-point" aria-hidden="true" />
      <span>
        <strong>
          {nouvelles} nouvelle{nouvelles > 1 ? "s" : ""} photo{nouvelles > 1 ? "s" : ""}
        </strong>
        , à l&apos;instant
      </span>
      <Link href={p.lienPhotos} prefetch={false} className="ec-bouton ec-bouton--petit">
        Les voir
      </Link>
    </div>
  ) : null;
  /* Les pastilles de dossiers : en grille sur l'ordinateur, sur UNE ligne qui défile au téléphone. */
  const pastilles = (classe: string) =>
    p.dossiers.length ? (
      <ul className={classe} aria-label="Les dossiers de photos">
        {p.dossiers.slice(0, PASTILLES_MAX).map((d) => (
          <li key={d.cle}>
            <Link className="ec-ph-pastille" href={`${p.lienPhotos}?dossier=${encodeURIComponent(d.cle)}`} prefetch={false} title={`${d.libelle} · ${d.detail}`}>
              <span className="ec-ph-pastille-nom">{d.libelle}</span>
              <span className="ec-ph-pastille-n">{d.n.toLocaleString("fr-FR")}</span>
            </Link>
          </li>
        ))}
        {p.dossiers.length > PASTILLES_MAX ? (
          <li>
            <Link className="ec-ph-pastille ec-ph-pastille--plus" href={p.lienPhotos} prefetch={false} title={`${p.dossiers.length - PASTILLES_MAX} autres dossiers`}>
              +{p.dossiers.length - PASTILLES_MAX}
            </Link>
          </li>
        ) : null}
      </ul>
    ) : null;
  /* Au téléphone, une mise en page à part : avec des photos, ou sans photo pour qui peut inviter. Sinon (équipe, collecte terminée sans photo), la carte d'avant sert aux deux. */
  const telPhotos = etat === "photos";
  const telInvite = etat !== "photos" && p.ecrire && ouverte;
  const aTel = telPhotos || telInvite;
  /* « ··· » : « Terminer la collecte », par les mêmes conditions que le bouton de l'ordinateur. */
  const actionsPlus = p.terminer && ouverte ? [{ cle: "terminer", libelle: "Terminer la collecte", icone: ICONES.drapeau, faire: () => setFin("confirmer") }] : [];
  const peutDeposer = p.ecrire && ouverte && Boolean(envoi.ouvrir);

  return (
    <section className="ec-carte ec-tdb-carte" aria-labelledby="ec-carte-photos">
      <div className={aTel ? "ec-tdb-ordi" : "ec-tdb-garde"}>
      <div className="ec-tdb-carte-tete">
        {etat === "photos" ? (
          <span className="ec-ph-total" id="ec-carte-photos">
            <span className="ec-tdb-rang">2 · </span>
            <strong>
              {photos.toLocaleString("fr-FR")} photo{photos > 1 ? "s" : ""}
            </strong>
            {participants ? ` · ${participants} participant${participants > 1 ? "s" : ""}` : ""}
          </span>
        ) : (
          <span className="ec-tdb-etiquette" id="ec-carte-photos"><span className="ec-tdb-rang">2 · </span>Les photos</span>
        )}
        <span className="ec-note">{etatCourt}</span>
      </div>

      {etat === "photos" ? (
        <>
          {annonce}
          {p.effacees ? (
            /* T-159 : l'édition effacée le DIT ; ni pastilles, ni mosaïque sans image. */
            <p className="ec-texte ec-tdb-effacees">{p.effacees}.</p>
          ) : (
            <>
              {p.mosaique.length ? (
                <div className="ec-ph-mosaique" data-n={Math.min(p.mosaique.length, MOSAIQUE_MAX)} aria-hidden="true">
                  {p.mosaique.slice(0, MOSAIQUE_MAX).map((u, i) => (
                    <img key={i} src={u} alt="" loading="lazy" decoding="async" />
                  ))}
                </div>
              ) : null}
              {pastilles("ec-ph-pastilles")}
            </>
          )}
          {ligneFin}
          {p.terminer && ouverte ? (
            <div className="ec-tdb-fin">
              <span className="ec-tdb-fin-texte">
                <strong className="ec-tdb-fin-titre">Toutes les photos sont là ?</strong>
                <span className="ec-note">
                  L&apos;atelier peut commencer.
                </span>
              </span>
              <button type="button" className="ec-bouton ec-bouton--petit" onClick={() => setFin("confirmer")}>
                Terminer la collecte
              </button>
            </div>
          ) : null}
          <div className="ec-tdb-gestes">
            <Link href={p.lienPhotos} prefetch={false} className="ec-bouton">
              Voir les photos
            </Link>
            {p.ecrire && ouverte ? (
              <>
                {envoi.ouvrir ? (
                  <button type="button" className="ec-bouton ec-bouton--clair" onClick={() => envoi.ouvrir?.()}>
                    Déposer
                  </button>
                ) : null}
                <Link href={`${p.lienPhotos}?dossier=liens`} prefetch={false} className="ec-bouton ec-bouton--clair">
                  Inviter quelqu&apos;un
                </Link>
              </>
            ) : null}
          </div>
        </>
      ) : !p.ecrire || !ouverte ? (
        <div className="ec-tdb-vide">
          <p className="ec-texte">{ouverte ? "Aucune photo pour l'instant." : "Aucune photo n'a été reçue."}</p>
          {ligneFin}
        </div>
      ) : etat === "lien" && dernier ? (
        <>
          <h2 className="ec-tdb-titre">En attente des photos</h2>
          <div className="ec-tdb-centre">
            <CarteLien lien={dernier} contexte={contexte} />
          </div>
          {p.liens.length > 1 ? (
            <Link href={`${p.lienPhotos}?dossier=liens`} prefetch={false} className="ec-tdb-liens-n">
              {p.liens.length} liens
            </Link>
          ) : null}
          <div className="ec-tdb-gestes ec-tdb-gestes--deux">
            <button type="button" className="ec-bouton" onClick={() => setFenetre(true)}>
              Envoyer un autre lien
            </button>
            <button type="button" className="ec-bouton ec-bouton--clair" onClick={() => setDeposer(true)}>
              Déposer moi-même
            </button>
          </div>
        </>
      ) : (
        <>
          <ZoneDepot tu={p.tu} />
          <button type="button" className="ec-tdb-inviter" onClick={() => setFenetre(true)}>
            <span className="ec-tdb-inviter-icone" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="8" r="3.5" />
                <path d="M3 20a6 6 0 0 1 12 0M19 8v6M16 11h6" />
              </svg>
            </span>
            <span className="ec-tdb-inviter-texte">
              <strong>Inviter les participants</strong>
              <span className="ec-note">Un lien par groupe</span>
            </span>
            <span className="ec-tdb-fleche" aria-hidden="true">
              →
            </span>
          </button>
        </>
      )}

      </div>

      {telPhotos ? (
        <div className="ec-tdb-tel">
          <div className="ec-tdb-tel-tete">
            {/* Le même lien que la mosaïque : le chevron dit qu'on peut toucher. */}
            <Link href={p.lienPhotos} prefetch={false} className="ec-tdb-tel-compte" aria-label={`Voir les ${photos.toLocaleString("fr-FR")} photos`}>
              <span className="ec-tdb-tel-ligne">
                <strong className="ec-tdb-tel-titre">
                  {photos.toLocaleString("fr-FR")} photo{photos > 1 ? "s" : ""}
                </strong>
                <span className="ec-tdb-tel-chevron" aria-hidden="true">
                  ›
                </span>
              </span>
              {participants ? (
                <span className="ec-note">
                  {participants} participant{participants > 1 ? "s" : ""}
                </span>
              ) : null}
            </Link>
            <div className="ec-tdb-tel-outils">
            {p.ecrire && ouverte ? (
              <button type="button" className="ec-tdb-plus" aria-label="QR code" onClick={() => setInviter(true)}>
                <Trace d={ICONES.qr} taille={22} epais={1.8} />
              </button>
            ) : null}
            {actionsPlus.length ? (
              <>
                <button
                  type="button"
                  className="ec-tdb-plus"
                  aria-label="Plus d'options"
                  aria-haspopup="menu"
                  aria-expanded={menuPlus.menu !== null}
                  onClick={(e) => menuPlus.basculer("carte", e.currentTarget, actionsPlus.length)}
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="5" cy="12" r="1.9" />
                    <circle cx="12" cy="12" r="1.9" />
                    <circle cx="19" cy="12" r="1.9" />
                  </svg>
                </button>
                {menuPlus.menu ? <MenuLien nom="" etiquette="Plus d'options" iconeADroite ouvert={menuPlus.menu} actions={actionsPlus} declencheur={menuPlus.declencheur} onFermer={menuPlus.fermer} /> : null}
              </>
            ) : null}
            </div>
          </div>
          {annonce}
          {p.effacees ? (
            <p className="ec-texte ec-tdb-effacees">{p.effacees}.</p>
          ) : (
            <>
              {p.mosaique.length ? (
                <Link href={p.lienPhotos} prefetch={false} className="ec-ph-mosaique ec-ph-mosaique--lien" data-n={Math.min(p.mosaique.length, MOSAIQUE_MAX)} aria-label="Voir les photos">
                  {p.mosaique.slice(0, MOSAIQUE_MAX).map((u, i) => (
                    <img key={i} src={u} alt="" loading="lazy" decoding="async" />
                  ))}
                  {/* « +N » sur la dernière vignette : ce que la mosaïque ne montre pas. */}
                  {photos > Math.min(p.mosaique.length, MOSAIQUE_MAX) ? (
                    <span className="ec-ph-mosaique-plus" aria-hidden="true">
                      +{(photos - Math.min(p.mosaique.length, MOSAIQUE_MAX)).toLocaleString("fr-FR")}
                    </span>
                  ) : null}
                </Link>
              ) : (
                <Link href={p.lienPhotos} prefetch={false} className="ec-bouton ec-bouton--clair">
                  Voir les photos
                </Link>
              )}
            </>
          )}
          {!ouverte ? <p className="ec-note">{etatCourt}</p> : null}
          {ligneFin}
          {p.ecrire && ouverte ? (
            <div className="ec-tdb-tel-gestes">
              {peutDeposer ? (
                <button type="button" className="ec-bouton" onClick={() => envoi.ouvrir?.()}>
                  Déposer
                </button>
              ) : null}
              <button type="button" className="ec-bouton ec-bouton--clair" onClick={() => void inviterDirect()}>
                Inviter
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {telInvite ? (
        <div className="ec-tdb-tel ec-tdb-tel--invite">
          <h2 className="ec-tdb-tel-titre ec-tdb-tel-titre--invite">{v("Invitez vos participants", "Invite tes participants")}</h2>
          <CadreQr qr={qr} />
          <div className="ec-tdb-tel-gestes">
            {qr.lien ? <BoutonPartager lien={qr.lien} contexte={contexte} /> : null}
            {peutDeposer ? (
              <button type="button" className="ec-bouton ec-bouton--clair" onClick={() => envoi.ouvrir?.()}>
                Déposer
              </button>
            ) : null}
          </div>
          {p.liens.length ? (
            <Link href={`${p.lienPhotos}?dossier=liens`} prefetch={false} className="ec-tdb-liens-n">
              {p.liens.length} lien{p.liens.length > 1 ? "s" : ""}
            </Link>
          ) : null}
        </div>
      ) : null}

      {inviter ? (
        <Fenetre titre="Inviter" onFermer={() => setInviter(false)}>
          <div className="ec-tdb-inviter-fenetre">
            <CadreQr qr={qr} />
            {qr.lien ? <strong className="ec-tdb-inviter-nom">{qr.lien.libelle}</strong> : null}
            {qr.lien ? (
              <div className="ec-tdb-tel-gestes">
                <BoutonPartager lien={qr.lien} contexte={contexte} />
                <BoutonMail lien={qr.lien} contexte={contexte} />
              </div>
            ) : null}
            {qr.lien ? (
              <div className="ec-tdb-tel-gestes">
                <button type="button" className="ec-bouton ec-bouton--clair" onClick={() => { setInviter(false); setFenetre(true); }}>
                  Nouveau lien
                </button>
              </div>
            ) : null}
            <Link href={`${p.lienPhotos}?dossier=liens`} prefetch={false} className="ec-tdb-liens-n">
              Tous les liens
            </Link>
            <ModifierLeMessage />
          </div>
        </Fenetre>
      ) : null}

      {fenetre ? <FenetreLien token={p.token} max={p.max} contexte={contexte} onFermer={() => setFenetre(false)} /> : null}
      {fin === "confirmer" ? (
        <FenetreTerminerCollecte
          token={p.token}
          tu={p.tu}
          photos={photos}
          selection={p.selection}
          onFermer={() => setFin("repos")}
          onFait={(le) => {
            setTermineLocal(le);
            setFin("fait");
            router.refresh();
          }}
        />
      ) : null}
    </section>
  );
}
