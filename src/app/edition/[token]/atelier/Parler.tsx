"use client";

/* « Parler à l'atelier » (PRD §7, révision §14.5, maquette RendezVous).

   UN fil réunit tout : les messages, les demandes de modification (un
   message du client qui EST une demande devient une carte,
   `lireMessageDemande`) et les propositions complémentaires de l'atelier
   (des documents, avec Accepter / En reparler). La zone d'écriture reste en
   bas ; son « + » joint un fichier ou CITE un document de l'édition, qui
   s'affiche en étiquette au-dessus du message. Une bande fine au-dessus du fil porte le
   rendez-vous et « Vos demandes » (rendue seulement s'il y a quelque chose).

   Le rendez-vous (D23, T-148) : quand l'agenda de l'interlocuteur est relié,
   les créneaux libres s'affichent DANS l'espace (Reservation.tsx), le
   rendez-vous pris aussi (à droite et en carte dans le fil), et le client le
   déplace ou l'annule d'ici. Sinon, le lien de rendez-vous de la fiche.

   « L'atelier vous répond ici » : pas de mail en phase 2 (PRD §0.5). Le lien
   d'équipe lit le fil, sans zone d'écriture. Le fil se relit toutes les
   3,5 s, onglet visible (useMessagerie) ; « marquer lu » se fait par un
   effet, jamais au rendu. */

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { libelleCreneau, RDV_A_VENIR_MAX, REGLES_RDV } from "@/lib/collectif/creneaux";
import { formaterHeureParis, formaterJourParis } from "@/lib/collectif/dates";
import { demandesDuFil, lireMessageDemande } from "@/lib/collectif/livraison";
import { extraitDe, filDeConversation, lirePieceJointe, type Message } from "@/lib/collectif/messages";
import { pointeurFin } from "@/lib/pointeur";
import { EnTeteEcran } from "../../_composants/Ecran";
import Fenetre from "../../_composants/Fenetre";
import { useVisionneuse, type FichierVu } from "../../_composants/Visionneuse";
import { useMessagerie, type Joint } from "../../_composants/useMessagerie";
import { EVENEMENT_MESSAGES_LUS } from "../Coquille";
import type { DocumentDossier, Reservation as ReservationVue, VueRendezVous } from "../donnees";
import DemandeModification from "./DemandeModification";
import CarteProposition from "./Propositions";
import Reservation, { type Fait } from "./Reservation";
import "./atelier.css";

type DocumentCite = { id: string; libelle: string; libelleType: string };
/** Un envoi du client à citer (retours du 14/10, point 11). */
type EnvoiCite = { id: string; libelle: string; nom: string | null; recuLe: string };

type Props = {
  token: string;
  /** Le nom de l'événement, sous « L'atelier » dans l'en-tête du téléphone. */
  evenement: string;
  initiaux: Message[];
  documents: DocumentCite[];
  envois: EnvoiCite[];
  propositions: DocumentDossier[];
  /** Le responsable : écrire, demander, répondre aux propositions. */
  ecrire: boolean;
  /** Avant la validation du bon à tirer seulement. */
  demandePossible: boolean;
  rdvUrl: string | null;
  reservation: ReservationVue;
  tu: boolean;
  /** Le document à citer d'emblée (« Répondre » depuis Documents, T-152). */
  citeInitial?: string | null;
  /** Ordinateur : les documents, à droite du fil (rendus par le serveur). Caché au téléphone, où « Documents » reste une page. */
  cote?: React.ReactNode;
};

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

async function appeler(url: string, corps: Record<string, unknown> | FormData) {
  const rep = await fetch(url, {
    method: "POST",
    headers: corps instanceof FormData ? undefined : { "content-type": "application/json" },
    body: corps instanceof FormData ? corps : JSON.stringify(corps),
  });
  const json = (await rep.json().catch(() => ({}))) as { messages?: Message[]; message?: Message | string };
  return { rep, json };
}

function IconeDocument() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
    </svg>
  );
}

export default function Parler(p: Props) {
  const v = (vous: string, toi: string) => (p.tu ? toi : vous);
  const [demande, setDemande] = useState(false);
  const [rdvs, setRdvs] = useState<VueRendezVous[]>(p.reservation.rendezVous);
  const [choisir, setChoisir] = useState<{ deplace: VueRendezVous | null } | null>(null);
  const [annulerId, setAnnulerId] = useState<string | null>(null);
  const [etatRdv, setEtatRdv] = useState<{ texte: string; erreur: boolean } | null>(null);
  const [maintenant] = useState(() => Date.now());
  const fil = useRef<HTMLDivElement>(null);
  const ecran = useRef<HTMLElement>(null);
  const bande = useRef<HTMLDivElement>(null);
  const ecrireRef = useRef<EcrireApi>(null);
  /* Téléphone : la bande du haut se replie quand elle prendrait plus d'un tiers de l'écran. */
  const [bandeTrop, setBandeTrop] = useState(false);
  const [bandeOuverte, setBandeOuverte] = useState(false);
  const vision = useVisionneuse();
  /* Le message auquel on répond (T-152) : choisi sur une bulle, montré dans la zone d'écriture. */
  const [reponse, setReponse] = useState<Message | null>(null);
  const { messages, envoyer, envoi, erreur, ajouter } = useMessagerie({
    initiaux: p.initiaux,
    lecteur: "client",
    charger: async (depuis) => {
      try {
        const { rep, json } = await appeler("/api/collectif/messages", { token: p.token, depuis });
        return rep.ok ? json.messages ?? [] : null;
      } catch {
        return null;
      }
    },
    envoyer: async (t, joint) => {
      try {
        let corps: Record<string, unknown> | FormData = {
          token: p.token,
          texte: t,
          documentId: joint?.documentId ?? null,
          contenuId: joint?.contenuId ?? null,
          reponseA: joint?.reponseA ?? null,
        };
        if (joint?.fichier) {
          const f = new FormData();
          f.set("token", p.token);
          f.set("texte", t);
          if (joint.documentId) f.set("documentId", joint.documentId);
          if (joint.contenuId) f.set("contenuId", joint.contenuId);
          if (joint.reponseA) f.set("reponseA", joint.reponseA);
          f.set("fichier", joint.fichier);
          corps = f;
        }
        const { rep, json } = await appeler("/api/collectif/messages/envoyer", corps);
        if (rep.ok && json.message && typeof json.message === "object") return json.message;
        return typeof json.message === "string" ? json.message : `Message non envoyé (erreur ${rep.status}).`;
      } catch {
        return "Pas de réseau. Message non envoyé.";
      }
    },
    marquerLus: p.ecrire
      ? async () => {
          try {
            await appeler("/api/collectif/messages/lus", { token: p.token });
            /* La pastille du menu s'éteint sans recharger la page. */
            window.dispatchEvent(new Event(EVENEMENT_MESSAGES_LUS));
          } catch {
            /* un accusé de lecture manqué se rattrape à la visite suivante */
          }
        }
      : undefined,
  });

  const elements = useMemo(() => filDeConversation(messages, p.propositions, formaterJourParis, rdvs), [messages, p.propositions, rdvs]);
  const agenda = p.reservation.mode === "agenda";
  const aVenir = rdvs.filter((r) => r.statut === "pris" && Date.parse(r.fin) > maintenant).sort((a, b) => a.debut.localeCompare(b.debut));
  const peutReserver = p.ecrire && agenda && aVenir.length < RDV_A_VENIR_MAX;

  function fait(f: Fait) {
    const avec = choisir?.deplace?.avec ?? p.reservation.avec ?? "l'atelier";
    const vue: VueRendezVous = { id: f.rdv.id, debut: f.rdv.debut, fin: f.rdv.fin, motif: f.rdv.motif, statut: f.rdv.statut, quand: f.rdv.creeLe, avec };
    setRdvs((l) => (l.some((r) => r.id === vue.id) ? l.map((r) => (r.id === vue.id ? vue : r)) : [...l, vue]));
    setEtatRdv({
      texte: `${choisir?.deplace ? "Rendez-vous déplacé" : "Rendez-vous confirmé"} : ${libelleCreneau(vue.debut)}.${f.mail === "envoye" ? v(" Un mail de confirmation vous est envoyé.", " Un mail de confirmation t'est envoyé.") : ""}`,
      erreur: false,
    });
    setChoisir(null);
  }

  async function annulerRdv(r: VueRendezVous) {
    setEtatRdv(null);
    try {
      const rep = await fetch("/api/collectif/rendez-vous", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: p.token, action: "annuler", rdvId: r.id }),
      });
      const json = (await rep.json().catch(() => ({}))) as { message?: string; mail?: string };
      if (!rep.ok) return setEtatRdv({ texte: json.message ?? `Non annulé (erreur ${rep.status}).`, erreur: true });
      setRdvs((l) => l.map((x) => (x.id === r.id ? { ...x, statut: "annule" } : x)));
      setEtatRdv({ texte: `Rendez-vous du ${libelleCreneau(r.debut)} annulé.`, erreur: false });
      setAnnulerId(null);
    } catch {
      setEtatRdv({ texte: "Pas de réseau. Rien n'a changé.", erreur: true });
    }
  }
  const demandes = useMemo(() => demandesDuFil(messages), [messages]);

  /* Téléphone : la hauteur utile suit le clavier (`visualViewport`), la zone d'écriture reste visible et le fil
     reste calé sur le dernier message. `--app-height` est gelé à la largeur : seul ce repère voit le clavier. */
  useEffect(() => {
    const vv = window.visualViewport;
    const e = ecran.current;
    if (!vv || !e) return;
    const caler = () => {
      e.style.setProperty("--ec-vis-h", `${Math.round(vv.height)}px`);
      const f = fil.current;
      if (f) f.scrollTop = f.scrollHeight;
    };
    vv.addEventListener("resize", caler);
    return () => {
      vv.removeEventListener("resize", caler);
      e.style.removeProperty("--ec-vis-h");
    };
  }, []);

  /* La bande est-elle plus haute qu'un tiers de l'écran ? (téléphone seulement) */
  useEffect(() => {
    const b = bande.current;
    const e = ecran.current;
    if (!b || !e) return;
    const mobile = window.matchMedia("(max-width: 860px)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBandeTrop(mobile && b.scrollHeight > e.clientHeight / 3);
  }, [aVenir.length, demandes.length, p.propositions.length, etatRdv, annulerId, agenda, p.rdvUrl]);

  /* Le fil s'ouvre sur le plus récent, et y revient à chaque nouveau message. */
  useEffect(() => {
    const f = fil.current;
    if (f) f.scrollTop = f.scrollHeight;
  }, [elements.length]);

  return (
    <section className="ec-ecran ec-parler" ref={ecran}>
      <EnTeteEcran titre="Parler à l'atelier" />
      {vision.rendu}

      <div className="ec-parler-entete">
        <span className="ec-parler-b" aria-hidden="true">
          <img src="/apple-touch-icon.png" alt="" width="40" height="40" />
        </span>
        <span className="ec-parler-entete-textes">
          <strong>L&apos;atelier</strong>
          <span className="ec-note">{p.evenement}</span>
        </span>
      </div>

      <div className="ec-parler-duo">
      <div className="ec-parler-corps">
        {aVenir.length > 0 || agenda || p.rdvUrl || etatRdv || demandes.length > 0 || p.propositions.length > 0 ? (
        <aside className="ec-parler-bande" data-trop={bandeTrop ? "oui" : undefined} data-ouverte={bandeOuverte ? "oui" : undefined} aria-label={v("Vos rendez-vous et vos demandes", "Tes rendez-vous et tes demandes")}>
          {bandeTrop ? (
            <button type="button" className="ec-parler-bande-bascule" aria-expanded={bandeOuverte} onClick={() => setBandeOuverte((x) => !x)}>
              <span>{aVenir.length ? (aVenir.length > 1 ? "Prochains rendez-vous" : "Prochain rendez-vous") : demandes.length + p.propositions.length > 0 ? v("Vos demandes", "Tes demandes") : "Rendez-vous"}</span>
              <span className="ec-parler-bande-chevron" aria-hidden="true">
                ›
              </span>
            </button>
          ) : null}
          <div className="ec-parler-bande-contenu" ref={bande}>
          {/* Sans rendez-vous, sans agenda ni lien : rien d'utile, le volet n'existe pas. */}
          {aVenir.length > 0 || agenda || p.rdvUrl ? (
          <section className="ec-parler-bloc">
            <span className="ec-parler-etiquette">{aVenir.length ? (aVenir.length > 1 ? "Prochains rendez-vous" : "Prochain rendez-vous") : "Rendez-vous"}</span>
            {aVenir.map((r) => (
              <div key={r.id} className="ec-parler-rdv">
                <strong className="ec-parler-cote-titre">{majuscule(libelleCreneau(r.debut))}</strong>
                <span className="ec-note">
                  {REGLES_RDV.dureeMinutes} minutes avec {r.avec}
                  {p.reservation.meet ? " · en visio" : ""}
                  {r.motif ? ` · ${r.motif}` : ""}
                </span>
                {p.reservation.meet ? (
                  <a className="ec-bouton ec-bouton--petit" href={p.reservation.meet} target="_blank" rel="noopener noreferrer">
                    Rejoindre la visio
                  </a>
                ) : null}
                {p.ecrire && agenda ? (
                  annulerId === r.id ? (
                    <span className="ec-parler-rdv-gestes">
                      <span className="ec-note">Annuler ce rendez-vous ?</span>
                      <button type="button" className="ec-lien-discret" onClick={() => annulerRdv(r)}>
                        Oui, annuler
                      </button>
                      <button type="button" className="ec-lien-discret" onClick={() => setAnnulerId(null)}>
                        Non
                      </button>
                    </span>
                  ) : (
                    <span className="ec-parler-rdv-gestes">
                      <button type="button" className="ec-lien-discret" onClick={() => setChoisir({ deplace: r })}>
                        Déplacer
                      </button>
                      <button type="button" className="ec-lien-discret" onClick={() => setAnnulerId(r.id)}>
                        Annuler
                      </button>
                    </span>
                  )
                ) : null}
              </div>
            ))}
            {aVenir.length === 0 ? (
              <>
                <strong className="ec-parler-cote-titre">Un appel avec {p.reservation.avec ?? "l'atelier"}</strong>
                {agenda ? (
                  <span className="ec-note">
                    {REGLES_RDV.dureeMinutes} minutes{p.reservation.meet ? " en visio" : ""}, du lundi au vendredi, de 10 h à 18 h.
                  </span>
                ) : (
                  <span className="ec-note">{v("Pour relire ensemble ou parler d'une demande. Vous choisissez le créneau sur la page de l'atelier.", "Pour relire ensemble ou parler d'une demande. Tu choisis le créneau sur la page de l'atelier.")}</span>
                )}
              </>
            ) : null}
            {peutReserver ? (
              <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" onClick={() => setChoisir({ deplace: null })}>
                {aVenir.length ? "Prendre un autre rendez-vous" : "Choisir un créneau"}
              </button>
            ) : !agenda && p.rdvUrl ? (
              <a className="ec-bouton ec-bouton--clair ec-bouton--petit" href={p.rdvUrl} target="_blank" rel="noopener noreferrer">
                Prendre rendez-vous
              </a>
            ) : null}
            {etatRdv ? (
              <p className={etatRdv.erreur ? "ec-note ec-note--erreur" : "ec-note ec-parler-accent"} role={etatRdv.erreur ? "alert" : "status"}>
                {etatRdv.texte}
              </p>
            ) : null}
          </section>
          ) : null}
          {demandes.length > 0 || p.propositions.length > 0 ? (
          <section className="ec-parler-bloc ec-parler-bloc--filet">
            <span className="ec-parler-etiquette">{v("Vos demandes", "Tes demandes")}</span>
            {demandes.length + p.propositions.length > 2 ? (
              <details className="ec-parler-plie">
                <summary>{demandes.length + p.propositions.length} {v("demandes", "demandes")}</summary>
              <ul className="ec-parler-demandes">
                {demandes.map((d) => (
                  <li key={d.quand}>
                    <span>{d.motif}</span>
                    <span className="ec-note">envoyée le {formaterJourParis(d.quand)}</span>
                  </li>
                ))}
                {p.propositions.map((d) => (
                  <li key={d.id}>
                    <span>{d.libelle}</span>
                    {d.statut ? <span className="ec-note">{d.statut}</span> : <span className="ec-parler-accent">Proposition à lire</span>}
                  </li>
                ))}
              </ul>
              </details>
            ) : (
              <ul className="ec-parler-demandes">
                {demandes.map((d) => (
                  <li key={d.quand}>
                    <span>{d.motif}</span>
                    <span className="ec-note">envoyée le {formaterJourParis(d.quand)}</span>
                  </li>
                ))}
                {p.propositions.map((d) => (
                  <li key={d.id}>
                    <span>{d.libelle}</span>
                    {d.statut ? <span className="ec-note">{d.statut}</span> : <span className="ec-parler-accent">Proposition à lire</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          ) : null}
          </div>
        </aside>
        ) : null}
        <div className="ec-parler-colonne">
          <div className="ec-parler-fil ec-defile" ref={fil} aria-live="polite">
            {elements.length === 0 ? (
              <>
                <p className={p.ecrire ? "ec-note ec-parler-vide ec-parler-vide--bureau" : "ec-note ec-parler-vide"}>
                  {p.ecrire ? v("Aucun message pour l'instant. Une question ? Écrivez-nous ci-dessous.", "Aucun message pour l'instant. Une question ? Écris-nous ci-dessous.") : "Aucun message pour l'instant."}
                </p>
                {p.ecrire ? (
                  <div className="ec-parler-amorce">
                    <span className="ec-parler-amorce-titre">Une question ?</span>
                    {peutReserver ? (
                      <button type="button" className="ec-parler-geste" onClick={() => setChoisir({ deplace: null })}>
                        Prendre rendez-vous
                      </button>
                    ) : !agenda && p.rdvUrl ? (
                      <a className="ec-parler-geste" href={p.rdvUrl} target="_blank" rel="noopener noreferrer">
                        Prendre rendez-vous
                      </a>
                    ) : null}
                    {p.demandePossible ? (
                      <button type="button" className="ec-parler-geste" onClick={() => setDemande(true)}>
                        Demander une modification
                      </button>
                    ) : null}
                    <button type="button" className="ec-parler-geste" onClick={() => ecrireRef.current?.joindre()}>
                      Joindre un fichier
                    </button>
                  </div>
                ) : null}
              </>
            ) : (
              elements.map((el) =>
                el.genre === "jour" ? (
                  <span key={el.cle} className="ec-parler-jour">
                    {el.jour}
                  </span>
                ) : el.genre === "proposition" ? (
                  <CarteProposition key={el.cle} token={p.token} d={el.proposition} ecrire={p.ecrire} tu={p.tu} onMessage={(m) => ajouter([m])} />
                ) : el.genre === "rendezvous" ? (
                  <CarteRendezVous key={el.cle} r={el.rendezVous} />
                ) : (
                  <Bulle key={el.cle} tu={p.tu} m={el.message} ouvrir={vision.ouvrir} repondre={p.ecrire ? () => setReponse(el.message) : undefined} />
                )
              )
            )}
          </div>
          <p className="ec-note ec-parler-pied">{v("L'atelier vous répond ici.", "L'atelier te répond ici.")}</p>
          {p.ecrire ? (
            <Ecrire
              api={ecrireRef}
              documents={p.documents}
              envois={p.envois}
              envoi={envoi}
              erreur={erreur}
              tu={p.tu}
              onEnvoyer={envoyer}
              reponse={reponse}
              sansReponse={() => setReponse(null)}
              citeInitial={p.citeInitial ?? null}
              onDemande={p.demandePossible ? () => setDemande(true) : null}
              onRdv={peutReserver ? () => setChoisir({ deplace: null }) : null}
              rdvUrl={!agenda ? p.rdvUrl : null}
            />
          ) : (
            <p className="ec-note ec-parler-lecture">Ce lien permet de tout lire, sans écrire.</p>
          )}
        </div>

      </div>
      {p.cote ? (
        <aside className="ec-parler-cote ec-defile" aria-label={v("Vos documents", "Tes documents")}>
          {p.cote}
        </aside>
      ) : null}
      </div>

      {choisir ? (
        <Reservation
          token={p.token}
          deplace={choisir.deplace}
          avec={p.reservation.avec}
          meet={p.reservation.meet}
          tu={p.tu}
          onFermer={() => setChoisir(null)}
          onFait={fait}
        />
      ) : null}

      {demande ? (
        <Fenetre
          titre="Demander une modification"
          sous={v(
            "Si elle change le devis, l'atelier vous propose un court appel puis une proposition complémentaire, à accepter ici.",
            "Si elle change le devis, l'atelier te propose un court appel puis une proposition complémentaire, à accepter ici."
          )}
          onFermer={() => setDemande(false)}
        >
          <DemandeModification
            token={p.token}
            tu={p.tu}
            onEnvoyee={(m) => {
              if (m) ajouter([m]);
              setDemande(false);
            }}
          />
        </Fenetre>
      ) : null}
    </section>
  );
}

/* Un rendez-vous, en carte dans le fil, à l'instant où il a été pris. */
function CarteRendezVous({ r }: { r: VueRendezVous }) {
  return (
    <div className={r.statut === "annule" ? "ec-parler-carte ec-parler-carte--annule" : "ec-parler-carte"}>
      <span className="ec-parler-etiquette ec-parler-accent">{r.statut === "annule" ? "Rendez-vous annulé" : "Rendez-vous pris"}</span>
      <span>
        <strong>{majuscule(libelleCreneau(r.debut))}</strong> · avec {r.avec}
      </span>
      {r.motif ? <span className="ec-note">{r.motif}</span> : null}
      <span className="ec-parler-qui">Pris à {formaterHeureParis(r.quand)}</span>
    </div>
  );
}

/* Un message : une bulle ; une demande du client : une carte. Le document
   cité s'affiche en étiquette AU-DESSUS du texte, la pièce jointe dessous. */
/** « L'atelier · Mathias » ou « Vous » : qui a écrit un message. */
function auteurDe(m: { auteur: "client" | "atelier"; qui: string | null }, tu: boolean): string {
  return m.auteur === "atelier" ? `L'atelier${m.qui ? ` · ${m.qui}` : ""}` : m.qui ?? (tu ? "Toi" : "Vous");
}

/** Revenir au message cité : il défile jusqu'au centre et s'éclaire un instant. */
function allerAuMessage(id: string) {
  const cible = document.getElementById(`ec-msg-${id}`);
  if (!cible) return;
  cible.scrollIntoView({ behavior: "smooth", block: "center" });
  cible.classList.remove("ec-parler-bulle--eclair");
  void cible.offsetWidth;
  cible.classList.add("ec-parler-bulle--eclair");
}

function Bulle({ m, tu, ouvrir, repondre }: { m: Message; tu: boolean; ouvrir: (f: FichierVu) => void; repondre?: () => void }) {
  const moi = m.auteur === "client";
  const qui = auteurDe(m, tu);
  const heure = formaterHeureParis(m.created_at);
  const demande = moi ? lireMessageDemande(m.texte) : null;
  if (demande) {
    return (
      <div className="ec-parler-carte ec-parler-carte--moi">
        <span className="ec-parler-etiquette ec-parler-accent">Demande de modification</span>
        <span>
          <strong>{demande.motif}</strong>
          {demande.precision ? ` · ${demande.precision}` : ""}
        </span>
        <span className="ec-parler-qui">
          {qui} · {heure}
        </span>
      </div>
    );
  }
  const texteSeul = !(m.piece && m.texte === `Fichier joint : ${m.piece.nom}`);
  return (
    <div id={`ec-msg-${m.id}`} className={moi ? "ec-parler-bulle ec-parler-bulle--moi" : "ec-parler-bulle"}>
      {m.reponseA ? (
        <button type="button" className="ec-parler-citation" onClick={() => m.reponseA && allerAuMessage(m.reponseA.id)}>
          <span className="ec-parler-citation-qui">{auteurDe(m.reponseA, tu)}</span>
          <span className="ec-parler-citation-texte">{m.reponseA.extrait}</span>
        </button>
      ) : null}
      {m.document ? (
        m.document.voir ? (
          <button type="button" className="ec-parler-cite" onClick={() => m.document?.voir && ouvrir({ titre: m.document.libelle, voir: m.document.voir, telecharger: m.document.url })}>
            <IconeDocument />
            {m.document.libelle}
          </button>
        ) : (
          <span className="ec-parler-cite">
            <IconeDocument />
            {m.document.libelle}
          </span>
        )
      ) : null}
      {m.contenu ? (
        m.contenu.voir ? (
          <button type="button" className="ec-parler-cite" onClick={() => m.contenu?.voir && ouvrir({ titre: m.contenu.libelle, sous: tu ? "Ton envoi" : "Votre envoi", voir: m.contenu.voir, telecharger: m.contenu.url })}>
            <IconeDocument />
            {tu ? "Ton envoi" : "Votre envoi"} · {m.contenu.libelle}
          </button>
        ) : (
          <span className="ec-parler-cite">
            <IconeDocument />
            {tu ? "Ton envoi" : "Votre envoi"} · {m.contenu.libelle}
          </span>
        )
      ) : null}
      {texteSeul ? <span className="ec-parler-texte">{m.texte}</span> : null}
      {m.piece ? (
        m.piece.voir ? (
          <button type="button" className="ec-parler-cite ec-parler-cite--piece" onClick={() => m.piece?.voir && ouvrir({ titre: m.piece.nom, sous: "Fichier joint", voir: m.piece.voir, telecharger: m.piece.url, nom: m.piece.nom })}>
            <IconeDocument />
            {m.piece.nom}
          </button>
        ) : (
          <span className="ec-parler-cite ec-parler-cite--piece">
            <IconeDocument />
            {m.piece.nom}
          </span>
        )
      ) : null}
      <span className="ec-parler-qui">
        {qui} · {heure}
        {repondre ? (
          <button type="button" className="ec-parler-repondre" onClick={repondre} aria-label={`Répondre au message de ${qui}`}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10a6 6 0 0 1 6 6v5" />
            </svg>
            Répondre
          </button>
        ) : null}
      </span>
    </div>
  );
}

/* La zone d'écriture : le texte, le « + » (joindre un fichier, citer un
   document), Envoyer. Ce qui est joint ou cité s'affiche en étiquette au-dessus. */
type EcrireApi = { joindre: () => void };

function Ecrire(e: {
  /** Le geste « Joindre un fichier », ouvert depuis l'amorce du fil vide. */
  api?: Ref<EcrireApi>;
  documents: DocumentCite[];
  envois: EnvoiCite[];
  envoi: boolean;
  erreur: string | null;
  tu: boolean;
  onEnvoyer: (texte: string, joint?: Joint) => Promise<boolean>;
  /** Le message auquel on répond, et le geste qui l'oublie. */
  reponse: Message | null;
  sansReponse: () => void;
  citeInitial: string | null;
  /** « Demander une modification » : seulement quand elle est possible aujourd'hui. */
  onDemande: (() => void) | null;
  /** « Prendre rendez-vous » : le créneau dans l'espace (agenda relié)… */
  onRdv: (() => void) | null;
  /** …ou, sans agenda relié, le lien de rendez-vous de la fiche. */
  rdvUrl: string | null;
}) {
  const v = (vous: string, toi: string) => (e.tu ? toi : vous);
  const [texte, setTexte] = useState("");
  const [menu, setMenu] = useState(false);
  const [cite, setCite] = useState<DocumentCite | null>(() => e.documents.find((d) => d.id === e.citeInitial) ?? null);
  const zone = useRef<HTMLTextAreaElement>(null);
  /* Réseau lent : le message tapé avant l'hydratation est repris au montage, sinon React le vide. */
  useEffect(() => {
    const saisi = zone.current?.value ?? "";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saisi) setTexte(saisi);
  }, []);
  /* Choisir « Répondre » ou arriver avec un document à citer : on écrit tout de suite. */
  const reponseId = e.reponse?.id ?? null;
  useEffect(() => {
    if (reponseId || e.citeInitial) zone.current?.focus();
  }, [reponseId, e.citeInitial]);
  const [envoiCite, setEnvoiCite] = useState<EnvoiCite | null>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  const champFichier = useRef<HTMLInputElement>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const pret = Boolean(texte.trim() || fichier);
  useImperativeHandle(e.api, () => ({ joindre: () => champFichier.current?.click() }), []);

  async function soumettre(ev: React.FormEvent) {
    ev.preventDefault();
    if (!pret || e.envoi) return;
    if (await e.onEnvoyer(texte, { documentId: cite?.id ?? null, fichier, contenuId: envoiCite?.id ?? null, reponseA: e.reponse?.id ?? null })) {
      setTexte("");
      e.sansReponse();
      setCite(null);
      setEnvoiCite(null);
      setFichier(null);
    }
  }

  function choisirFichier(f: File | undefined) {
    if (!f) return;
    const lu = lirePieceJointe(f.name, f.size);
    if (!lu.ok) {
      setRefus(lu.message);
      return;
    }
    setRefus(null);
    setFichier(f);
  }

  return (
    <form className="ec-parler-ecrire" onSubmit={soumettre} onKeyDown={(ev) => {
        if (ev.key === "Escape" && menu) {
          setMenu(false);
          zone.current?.focus();
        }
        /* Le menu au clavier (après « / ») : flèches haut et bas entre ses choix, Entrée choisit (le bouton). */
        if (menu && (ev.key === "ArrowDown" || ev.key === "ArrowUp")) {
          const choix = [...ev.currentTarget.querySelectorAll<HTMLElement>(".ec-parler-menu [role=menuitem]")];
          if (choix.length) {
            ev.preventDefault();
            const i = choix.indexOf(document.activeElement as HTMLElement);
            choix[(i + (ev.key === "ArrowDown" ? 1 : -1) + choix.length) % choix.length]?.focus();
          }
        }
      }}
    >
      {e.reponse ? (
        <div className="ec-parler-reponse">
          <span className="ec-parler-citation-qui">Réponse à {auteurDe(e.reponse, e.tu)}</span>
          <span className="ec-parler-citation-texte">{extraitDe(e.reponse.texte)}</span>
          <button type="button" aria-label="Ne plus répondre à ce message" onClick={e.sansReponse}>
            ✕
          </button>
        </div>
      ) : null}
      {cite || fichier || envoiCite ? (
        <div className="ec-parler-joints">
          {envoiCite ? (
            <span className="ec-parler-joint">
              <IconeDocument />
              {e.tu ? "Ton envoi" : "Votre envoi"} · {envoiCite.nom ? `${envoiCite.libelle} · ${envoiCite.nom}` : envoiCite.libelle}
              <button type="button" aria-label="Ne plus citer cet envoi" onClick={() => setEnvoiCite(null)}>
                ✕
              </button>
            </span>
          ) : null}
          {cite ? (
            <span className="ec-parler-joint">
              <IconeDocument />
              {cite.libelle}
              <button type="button" aria-label="Ne plus citer ce document" onClick={() => setCite(null)}>
                ✕
              </button>
            </span>
          ) : null}
          {fichier ? (
            <span className="ec-parler-joint">
              <IconeDocument />
              {fichier.name}
              <button type="button" aria-label="Retirer le fichier" onClick={() => setFichier(null)}>
                ✕
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
      {menu ? (
        <div className="ec-parler-menu" role="menu">
          {e.onDemande ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenu(false);
                e.onDemande?.();
              }}
            >
              Demander une modification
            </button>
          ) : null}
          {e.onRdv ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenu(false);
                e.onRdv?.();
              }}
            >
              Prendre rendez-vous
            </button>
          ) : e.rdvUrl ? (
            <a role="menuitem" href={e.rdvUrl} target="_blank" rel="noopener noreferrer" onClick={() => setMenu(false)}>
              Prendre rendez-vous
            </a>
          ) : null}
          {e.onDemande || e.onRdv || e.rdvUrl ? <span className="ec-parler-menu-filet" aria-hidden="true" /> : null}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenu(false);
              champFichier.current?.click();
            }}
          >
            Joindre un fichier depuis l&apos;ordinateur
          </button>
          <span className="ec-parler-etiquette ec-parler-menu-titre">Citer un document de l&apos;atelier</span>
          {e.documents.length === 0 ? (
            <span className="ec-note ec-parler-menu-vide">L&apos;atelier n&apos;a encore déposé aucun document.</span>
          ) : (
            e.documents.map((d) => (
              <button
                key={d.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setCite(d);
                  setMenu(false);
                }}
              >
                <IconeDocument />
                <span className="ec-parler-menu-nom">
                  <span>{d.libelle}</span>
                  <span className="ec-note">{d.libelleType}</span>
                </span>
              </button>
            ))
          )}
          <span className="ec-parler-etiquette ec-parler-menu-titre">Citer un de {v("vos", "tes")} envois</span>
          {e.envois.length === 0 ? (
            <span className="ec-note ec-parler-menu-vide">Rien d&apos;envoyé encore : le logo, le programme… se déposent depuis le tableau de bord.</span>
          ) : (
            e.envois.map((d) => (
              <button
                key={d.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setEnvoiCite(d);
                  setMenu(false);
                }}
              >
                <IconeDocument />
                <span className="ec-parler-menu-nom">
                  <span>{d.nom ? `${d.libelle} · ${d.nom}` : d.libelle}</span>
                  <span className="ec-note">{d.nom ? `envoyé le ${d.recuLe}` : `${v("vos", "tes")} réponses, le ${d.recuLe}`}</span>
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
      <div className="ec-parler-ligne">
        <textarea
          ref={zone}
          className="ec-champ ec-parler-zone"
          rows={1}
          value={texte}
          maxLength={4000}
          onChange={(ev) => {
            /* « / » dans un message vide (09/12, Mathias) : le raccourci du « + », pour joindre ou citer un document sans chercher le bouton.
               La barre n'est pas écrite ; le menu s'ouvre, son premier choix prend le focus (flèches, Entrée), Échap le referme. */
            if (ev.target.value === "/" && texte === "") {
              setMenu(true);
              requestAnimationFrame(() => (document.querySelector(".ec-parler-menu [role=menuitem]") as HTMLElement | null)?.focus());
              return;
            }
            setTexte(ev.target.value);
          }}
          placeholder="Écrire à l'atelier · / pour un document"
          aria-label={v("Votre message", "Ton message")}
          onKeyDown={(ev) => {
            /* Entrée envoie, Maj + Entrée va à la ligne (Mathias, 14/10), mais
               seulement avec une souris : au doigt il n'y a pas de Maj, Entrée
               va à la ligne et le bouton envoie. Pas pendant une saisie en
               cours de composition (accents, IME). */
            if (ev.key === "Enter" && !ev.shiftKey && !ev.nativeEvent.isComposing && pointeurFin()) {
              ev.preventDefault();
              void soumettre(ev);
            }
          }}
        />
        <button ref={plus} type="button" className="ec-bouton ec-bouton--clair ec-parler-plus" aria-haspopup="menu" aria-label="Joindre, citer ou demander" aria-expanded={menu} onClick={() => setMenu((x) => !x)}>
          +
        </button>
        <button type="submit" className="ec-bouton ec-parler-envoyer" disabled={e.envoi || !pret} aria-label="Envoyer">
          <span className="ec-parler-envoyer-texte">{e.envoi ? "Envoi…" : "Envoyer"}</span>
          <svg className="ec-parler-envoyer-fleche" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5" />
            <path d="m5 12 7-7 7 7" />
          </svg>
        </button>
      </div>
      <input
        ref={champFichier}
        type="file"
        hidden
        onChange={(ev) => {
          choisirFichier(ev.target.files?.[0]);
          ev.target.value = "";
        }}
      />
      {refus || e.erreur ? (
        <p className="ec-note ec-note--erreur" role="alert">
          {refus ?? e.erreur}
        </p>
      ) : null}
      <span className="ec-note ec-parler-aide pour-souris">Entrée pour envoyer</span>
    </form>
  );
}
