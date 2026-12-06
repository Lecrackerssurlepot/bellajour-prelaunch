"use client";

/* « Vos goûts » (lot 2, 01/12/2026 ; huit questions du 04/12, D36 ; écran refait le 04/12 d'après la planche
   « 3 · Style » du fondateur) : l'écran que la page Style montre quand l'atelier a OUVERT le Style de cette
   édition (`styleOuvertPour`). UN SEUL titre par écran.
   - Les questions : une ligne « Vos goûts · 4 sur 8 » + « Passer », la jauge, la question en grand, puis une carte
     par réponse (le dessin de la double page, son nom dessous). Sur téléphone le « Style » de l'en-tête n'est plus
     montré (gouts.css) ; sur ordinateur il reste.
   - Le récapitulatif : « Vos goûts », une pastille d'état, huit TUILES (le dessin de la réponse, « Ton », « Festif »). Toucher une tuile ROUVRE
     sa question (la réponse actuelle marquée) ; on choisit, on revient aux tuiles. Plus de changement silencieux.
     « Tout refaire » est rangé dans « ··· », avec sa confirmation.
   Une proposition PUBLIÉE change la page (02/12) : trois vues (VuesProposition.tsx), dont « Vos goûts » en
   LECTURE, un rappel (une ligne de résumé, puis la liste).
   Tous les mots viennent de `TEXTES_GOUTS` et `QUESTIONS_GOUTS` (gouts.ts) ; les règles (l'ordre,
   l'avancement, ce qu'un geste change) aussi : cet écran n'en réécrit aucune.

   Écriture OPTIMISTE : le geste s'applique ici tout de suite (`appliquerGout`, la même
   règle que le serveur), part dans une file (un seul envoi à la fois : des touchers rapides
   arrivent dans l'ordre), puis la réponse du serveur fait foi. Un refus ramène à
   l'état CONFIRMÉ et le dit en une ligne. Lecture seule (lien d'équipe, appareil inconnu) :
   le récapitulatif se lit, aucun geste n'existe. */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  appliquerGout,
  avancementGouts,
  libelleReponse,
  lireGouts,
  QUESTIONS_GOUTS,
  questionEnCours,
  resumeGouts,
  rienDit,
  TEXTES_GOUTS,
  TOTAL_QUESTIONS,
  type CleQuestion,
  type GesteGout,
  type Gouts,
  type IndexReponse,
} from "@/lib/collectif/gouts";
import { EnTeteEcran } from "../../_composants/Ecran";
import { BASE_PAS_A_JOUR } from "@/lib/collectif/textesBase";
import { DessinReponse, type Photos } from "./GoutsPages";
import VuesProposition, { lireVue, type MagazinePublie } from "./VuesProposition";
import "./gouts.css";

const ERREUR_MIGRATION = "migration_style_absente";
/** Deux touchers de duel à moins de 350 ms ne font qu'un : la question suivante apparaît sous le doigt. */
const ANTI_DOUBLON_MS = 350;

type Props = {
  token: string;
  gouts: Gouts;
  modifiable: boolean;
  photos: Photos;
  /** Une proposition de style est publiée : les goûts sont figés, « L'atelier s'en est servi. » (lot 2, tranche 3). */
  fige?: boolean;
  /** Les magazines dont la proposition est publiée : la page passe alors en trois vues (La proposition, Le déroulé, Vos goûts). */
  propositionPubliee?: readonly MagazinePublie[] | null;
  /** La vue demandée par l'adresse (`?vue=`) et le magazine (`?m=`) ; une valeur inconnue = la proposition, le premier magazine. */
  vueInitiale?: string;
  rangInitial?: number;
  /** Le nom de l'événement : le titre d'exemple des dessins (« Le titre » à défaut). */
  evenement?: string;
  /** « L'atelier prépare votre proposition » : dans la vue Proposition seulement (plus dans le récapitulatif, la pastille d'état suffit). */
  propositionAttente?: React.ReactNode;
};

function Progression({ faits }: { faits: number }) {
  return (
    <div className="ec-gt-prog" role="progressbar" aria-label={TEXTES_GOUTS.titre} aria-valuemin={0} aria-valuemax={TOTAL_QUESTIONS} aria-valuenow={faits} aria-valuetext={`${faits} sur ${TOTAL_QUESTIONS}`}>
      {Array.from({ length: TOTAL_QUESTIONS }, (_, i) => (
        <i key={i} className={i < faits ? "ec-gt-prog-on" : undefined} />
      ))}
    </div>
  );
}

/** Les huit tuiles : le dessin de la réponse choisie, la catégorie en petit, la réponse en plus marqué. Une question passée : un aplat neutre et « Sans avis ».
 *  `ouvrir` absent (lecture, figé) : des tuiles à lire, rien ne s'ouvre. `ouvrir` : rouvre la question, jamais de changement au toucher. */
function Tuiles({ gouts, photos, evenement, ouvrir }: { gouts: Gouts; photos: Photos; evenement?: string; ouvrir?: (cle: CleQuestion) => void }) {
  return (
    <ul className="ec-gt-tuiles">
      {QUESTIONS_GOUTS.map((q) => {
        const v = gouts.duels[q.cle];
        const choix = libelleReponse(q.cle, v);
        const corps = (
          <>
            <span className="ec-gt-tvis" aria-hidden="true">
              {choix === null ? <i className="ec-gt-tvide" /> : <DessinReponse cle={q.cle} option={v as number} photos={photos} titre={evenement} />}
            </span>
            <span className="ec-gt-tcat">{q.nom}</span>
            <span className={choix === null ? "ec-gt-trep ec-gt-trep--sans" : "ec-gt-trep"}>{choix ?? TEXTES_GOUTS.sansAvis}</span>
          </>
        );
        return (
          <li key={q.cle}>
            {ouvrir ? (
              <button type="button" className="ec-gt-tuile" aria-label={`${q.nom} : ${choix ?? TEXTES_GOUTS.sansAvis}, changer`} onClick={() => ouvrir(q.cle)}>
                {corps}
              </button>
            ) : (
              <div className="ec-gt-tuile" role="group" aria-label={`${q.nom} : ${choix ?? TEXTES_GOUTS.sansAvis}`}>
                {corps}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function EcranGouts({ token, gouts: initiaux, modifiable, photos, fige = false, propositionPubliee = null, vueInitiale, rangInitial, propositionAttente = null, evenement }: Props) {
  const router = useRouter();
  const [gouts, setGouts] = useState<Gouts>(() => lireGouts(initiaux));
  const [erreur, setErreur] = useState<string | null>(null);
  /* « ··· » : `null` fermé, `menu` ouvert, `confirme` la confirmation de « Tout refaire ». */
  const [menu, setMenu] = useState<null | "menu" | "confirme">(null);
  /* Une question rouverte depuis la liste. */
  const [rouvre, setRouvre] = useState<CleQuestion | null>(null);
  /* Ce que le serveur a confirmé en dernier, la file des gestes pas encore partis, et « un envoi est en cours ». */
  const confirme = useRef<Gouts>(lireGouts(initiaux));
  const file = useRef<GesteGout[]>([]);
  const enCours = useRef(false);
  const dernierDuel = useRef(0);
  const titre = useRef<HTMLHeadingElement>(null);
  const premier = useRef(true);

  const debut = modifiable ? questionEnCours(gouts) : null;
  const rouverte = modifiable && debut === null && rouvre !== null;
  const question = debut ?? (rouverte ? QUESTIONS_GOUTS.findIndex((q) => q.cle === rouvre) : null);
  const a = avancementGouts(gouts);

  /* Une nouvelle question : le focus passe à son titre (clavier, lecteur d'écran) ; pas au premier rendu. */
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    titre.current?.focus();
  }, [question]);

  function revenir(statut: number, json: { error?: string; message?: string }) {
    file.current = [];
    setGouts(confirme.current);
    setMenu(null);
    if (statut === 503 && json.error === ERREUR_MIGRATION) setErreur(BASE_PAS_A_JOUR);
    else if (statut === 409 && json.error === "style_ferme") {
      setErreur("Le style n'est plus ouvert.");
      router.refresh();
    } else if (statut === 403) setErreur("Lecture seule ici.");
    else if (statut === 409 || statut === 429) setErreur(json.message ?? "Un instant, puis recommencez.");
    else if (statut === 0) setErreur("Pas de réseau. Rien n'a changé.");
    else setErreur("Non enregistré. Rien n'a changé.");
  }

  async function vider() {
    if (enCours.current) return;
    enCours.current = true;
    try {
      while (file.current.length > 0) {
        const geste = file.current[0];
        let rep: Response;
        try {
          rep = await fetch("/api/collectif/gouts", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ token, geste }),
          });
        } catch {
          revenir(0, {});
          return;
        }
        const json = (await rep.json().catch(() => ({}))) as { ok?: boolean; gouts?: unknown; error?: string; message?: string };
        if (!rep.ok || json.ok !== true) {
          revenir(rep.status, json);
          return;
        }
        file.current.shift();
        confirme.current = lireGouts(json.gouts);
        /* Plus rien en attente : le serveur fait foi. Sinon l'état local porte déjà les gestes suivants. */
        if (file.current.length === 0) setGouts(confirme.current);
      }
    } finally {
      enCours.current = false;
    }
  }

  function dire(geste: GesteGout) {
    if (!modifiable) return;
    if (geste.type === "duel" || geste.type === "passer") {
      const t = Date.now();
      if (t - dernierDuel.current < ANTI_DOUBLON_MS) return;
      dernierDuel.current = t;
    }
    setErreur(null);
    setGouts((g) => appliquerGout(g, geste));
    file.current.push(geste);
    void vider();
  }

  /* ───── une question (la suivante, ou une réponse qu'on rouvre) ───── */
  if (question !== null && question >= 0) {
    const q = QUESTIONS_GOUTS[question];
    const actuelle = gouts.duels[q.cle];
    return (
      <section className="ec-ecran ec-gt">
        <EnTeteEcran titre="Style" />
        <div className="ec-ecran-corps">
          <div className="ec-defile ec-gt-defile">
            <div className="ec-gt-q" key={`${question}${rouverte ? "r" : ""}`}>
              <div className="ec-gt-tete ec-gt-tete--serre">
                <div className="ec-gt-haut">
                  <p className="ec-gt-pos">{TEXTES_GOUTS.position(question)}</p>
                  {rouverte ? (
                    <button type="button" className="ec-gt-lien" onClick={() => setRouvre(null)}>
                      {TEXTES_GOUTS.retour}
                    </button>
                  ) : (
                    <button type="button" className="ec-gt-lien" onClick={() => dire({ type: "passer", cle: q.cle })}>
                      {TEXTES_GOUTS.passer}
                    </button>
                  )}
                </div>
                <Progression faits={rouverte ? TOTAL_QUESTIONS : a.faits} />
              </div>

              <h2 className="ec-gt-titre" ref={titre} tabIndex={-1}>
                {q.question}
              </h2>
              <div className={q.reponses.length > 2 ? "ec-gt-duel ec-gt-duel--trois" : "ec-gt-duel"}>
                {q.reponses.map((libelle, v) => {
                  const pris = rouverte && actuelle === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      className={pris ? "ec-gt-choix ec-gt-choix--pris" : "ec-gt-choix"}
                      aria-pressed={rouverte ? pris : undefined}
                      onClick={() => {
                        dire({ type: "duel", cle: q.cle, valeur: v as IndexReponse });
                        setRouvre(null);
                      }}
                    >
                      <DessinReponse cle={q.cle} option={v} photos={photos} titre={evenement} />
                      <span className="ec-gt-etiq">{libelle}</span>
                    </button>
                  );
                })}
              </div>

              {erreur ? (
                <p className="ec-note ec-note--erreur ec-gt-erreur" role="alert">
                  {erreur}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ───── une proposition est publiée : trois vues, « Vos goûts » en lecture ───── */
  if (propositionPubliee && propositionPubliee.length > 0) {
    const resume = resumeGouts(gouts);
    const rang = propositionPubliee.some((m) => m.rang === rangInitial) ? (rangInitial as number) : propositionPubliee[0].rang;
    return (
      <section className="ec-ecran ec-gt">
        <EnTeteEcran titre="Style" />
        <div className="ec-ecran-corps">
          <div className="ec-defile ec-gt-defile">
            <div className="ec-gt-q" key="vues">
              <VuesProposition
                magazines={propositionPubliee}
                rangInitial={rang}
                vueInitiale={lireVue(vueInitiale)}
                attente={propositionAttente}
                panneauGouts={
                  <section className="ec-pr ec-pr-lecture" aria-label={TEXTES_GOUTS.titre}>
                    <div className="ec-gt-tete">
                      <h2 className="ec-gt-titre">{TEXTES_GOUTS.titre}</h2>
                      <p className="ec-gt-etat ec-gt-etat--fige">{TEXTES_GOUTS.recapFige}</p>
                    </div>
                    {rienDit(gouts) ? (
                      <p className="ec-gt-chapo">Rien n&apos;est encore dit.</p>
                    ) : (
                      <>
                        {resume ? <p className="ec-pr-resume">{resume}</p> : null}
                        <Tuiles gouts={gouts} photos={photos} evenement={evenement} />
                      </>
                    )}
                  </section>
                }
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ───── le récapitulatif (huit faites, ou lecture seule) ───── */
  const vide = !modifiable && rienDit(gouts);
  const pastille = fige ? { texte: TEXTES_GOUTS.recapFige, fige: true } : a.complet ? { texte: TEXTES_GOUTS.envoyes, fige: false } : null;
  return (
    <section className="ec-ecran ec-gt">
      <EnTeteEcran titre="Style" />
      <div className="ec-ecran-corps">
        <div className="ec-defile ec-gt-defile">
          <div className="ec-gt-q" key="recap">
            <div className="ec-gt-recaphaut" onKeyDown={(e) => (e.key === "Escape" ? setMenu(null) : undefined)}>
              <h2 className="ec-gt-titre" ref={titre} tabIndex={-1}>
                {TEXTES_GOUTS.titre}
              </h2>
              {modifiable ? (
                <>
                  <button type="button" className="ec-gt-plus" aria-label={TEXTES_GOUTS.plus} aria-expanded={menu !== null} onClick={() => setMenu(menu === null ? "menu" : null)}>
                    ···
                  </button>
                  {menu === "menu" ? (
                    <div className="ec-gt-menu">
                      <button type="button" className="ec-gt-lien" onClick={() => setMenu("confirme")}>
                        {TEXTES_GOUTS.toutRefaire}
                      </button>
                    </div>
                  ) : null}
                  {menu === "confirme" ? (
                    <div className="ec-gt-menu" role="group" aria-label={TEXTES_GOUTS.toutRefaire}>
                      <span className="ec-gt-pos">{TEXTES_GOUTS.toutRefaire} ?</span>
                      <button
                        type="button"
                        className="ec-bouton ec-bouton--petit"
                        onClick={() => {
                          setMenu(null);
                          setRouvre(null);
                          dire({ type: "recommencer" });
                        }}
                      >
                        Oui
                      </button>
                      <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" onClick={() => setMenu(null)}>
                        Non
                      </button>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
            {pastille ? <p className={pastille.fige ? "ec-gt-etat ec-gt-etat--fige" : "ec-gt-etat"}>{pastille.texte}</p> : null}

            {vide ? <p className="ec-gt-chapo">Rien n&apos;est encore dit.</p> : <Tuiles gouts={gouts} photos={photos} evenement={evenement} ouvrir={modifiable && !fige ? setRouvre : undefined} />}

            {erreur ? (
              <p className="ec-note ec-note--erreur ec-gt-erreur" role="alert">
                {erreur}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
