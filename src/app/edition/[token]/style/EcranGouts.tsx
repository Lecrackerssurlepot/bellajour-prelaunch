"use client";

/* « Vos goûts » (lot 2, 01/12/2026 ; huit questions du 04/12, D36) : l'écran que la page Style montre
   quand l'atelier a OUVERT le Style de cette édition (`styleOuvertPour`). Une question à la fois, huit
   en tout, chacune à deux ou trois réponses, « Passer » discret ; puis le récapitulatif : « Vos réglages »
   (un toucher passe à la réponse suivante), « Recommencer » (une confirmation légère).
   ⚠️ PROVISOIRE (04/12) : l'écran fait le minimum pour la nouvelle règle. Les dessins de `ton`, `mots`,
   `gens`, `chapitres` sont neutres (`PagesNeutres`, GoutsPages.tsx) et la question à trois réponses
   réutilise la mise en page `ec-gt-duel` : l'agent front les reprend. Le mur et la place du texte sont
   rangés dans archive/gouts-mur-2026-12/.
   Une proposition PUBLIÉE change la page (02/12) : trois vues (VuesProposition.tsx), dont « Vos goûts » en
   LECTURE, un rappel (une ligne de résumé, puis les réglages).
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
  indexValable,
  libelleReponse,
  lireGouts,
  QUESTIONS_GOUTS,
  questionEnCours,
  resumeGouts,
  rienDit,
  TEXTES_GOUTS,
  TOTAL_QUESTIONS,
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
  /** « L'atelier prépare votre proposition » : SOUS le récapitulatif (ou à la place de « Rien n'est encore dit »), ou dans la vue Proposition. */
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

/** Le récapitulatif : « Vos réglages », une case par question. `dire` absent : tout se lit, rien ne se touche. */
function CorpsRecap({ gouts, photos, dire }: { gouts: Gouts; photos: Photos; dire?: (g: GesteGout) => void }) {
  return (
    <>
      <p className="ec-gt-eti ec-gt-rub">{TEXTES_GOUTS.vosReglages}</p>
      <div className="ec-gt-regl">
        {QUESTIONS_GOUTS.map((q) => {
          const v = gouts.duels[q.cle];
          const choix = libelleReponse(q.cle, v);
          const sans = choix === null;
          const dessin = (
            <>
              <DessinReponse cle={q.cle} option={indexValable(q.cle, v) ? v : 0} photos={photos} />
              <span className="ec-gt-etiq">{choix ?? TEXTES_GOUTS.sansAvis}</span>
            </>
          );
          const libelle = `${q.nom} : ${choix ?? TEXTES_GOUTS.sansAvis}`;
          /* Un toucher passe à la réponse suivante (la première après « Sans avis »). */
          const suivante = ((indexValable(q.cle, v) ? v + 1 : 0) % q.reponses.length) as IndexReponse;
          return dire ? (
            <button key={q.cle} type="button" className={sans ? "ec-gt-choix ec-gt-choix--sans" : "ec-gt-choix"} aria-label={libelle} onClick={() => dire({ type: "duel", cle: q.cle, valeur: suivante })}>
              {dessin}
            </button>
          ) : (
            <div key={q.cle} className={sans ? "ec-gt-choix ec-gt-choix--sans ec-gt-choix--lu" : "ec-gt-choix ec-gt-choix--lu"} role="group" aria-label={libelle}>
              {dessin}
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function EcranGouts({ token, gouts: initiaux, modifiable, photos, fige = false, propositionPubliee = null, vueInitiale, rangInitial, propositionAttente = null }: Props) {
  const router = useRouter();
  const [gouts, setGouts] = useState<Gouts>(() => lireGouts(initiaux));
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  /* Ce que le serveur a confirmé en dernier, la file des gestes pas encore partis, et « un envoi est en cours ». */
  const confirme = useRef<Gouts>(lireGouts(initiaux));
  const file = useRef<GesteGout[]>([]);
  const enCours = useRef(false);
  const dernierDuel = useRef(0);
  const titre = useRef<HTMLHeadingElement>(null);
  const premier = useRef(true);

  const question = modifiable ? questionEnCours(gouts) : null;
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
    setConfirmer(false);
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

  /* ───── les huit questions ───── */
  if (question !== null) {
    const q = QUESTIONS_GOUTS[question];
    return (
      <section className="ec-ecran ec-gt">
        <EnTeteEcran titre="Style" />
        <div className="ec-ecran-corps">
          <div className="ec-defile ec-gt-defile">
            <div className="ec-gt-q" key={question}>
              <div className="ec-gt-tete">
                <p className="ec-gt-eti">{TEXTES_GOUTS.etiquette(question)}</p>
                <Progression faits={a.faits} />
              </div>

              <h2 className="ec-gt-titre" ref={titre} tabIndex={-1}>
                {q.question}
              </h2>
              <div className={q.reponses.length > 2 ? "ec-gt-duel ec-gt-duel--trois" : "ec-gt-duel"}>
                {q.reponses.map((libelle, v) => (
                  <button key={v} type="button" className="ec-gt-choix" onClick={() => dire({ type: "duel", cle: q.cle, valeur: v as IndexReponse })}>
                    <DessinReponse cle={q.cle} option={v} photos={photos} />
                    <span className="ec-gt-etiq">{libelle}</span>
                  </button>
                ))}
              </div>
              <div className="ec-gt-pied">
                <span className="ec-gt-eti">{TEXTES_GOUTS.piedQuestion}</span>
                <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" onClick={() => dire({ type: "passer", cle: q.cle })}>
                  {TEXTES_GOUTS.passer}
                </button>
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
                      <p className="ec-gt-chapo">{TEXTES_GOUTS.recapFige}</p>
                    </div>
                    {rienDit(gouts) ? (
                      <p className="ec-gt-chapo">Rien n&apos;est encore dit.</p>
                    ) : (
                      <>
                        {resume ? <p className="ec-pr-resume">{resume}</p> : null}
                        <CorpsRecap gouts={gouts} photos={photos} />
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
  return (
    <section className="ec-ecran ec-gt">
      <EnTeteEcran titre="Style" />
      <div className="ec-ecran-corps">
        <div className="ec-defile ec-gt-defile">
          <div className="ec-gt-q" key="recap">
            <div className="ec-gt-tete">
              <h2 className="ec-gt-titre" ref={titre} tabIndex={-1}>
                {TEXTES_GOUTS.titre}
              </h2>
              {modifiable ? <p className="ec-gt-chapo">{TEXTES_GOUTS.recapModifiable}</p> : fige ? <p className="ec-gt-chapo">{TEXTES_GOUTS.recapFige}</p> : null}
            </div>

            {vide ? (
              (propositionAttente ?? <p className="ec-gt-chapo">Rien n&apos;est encore dit.</p>)
            ) : (
              <>
                <CorpsRecap gouts={gouts} photos={photos} dire={modifiable ? dire : undefined} />
                {propositionAttente}
              </>
            )}

            {erreur ? (
              <p className="ec-note ec-note--erreur ec-gt-erreur" role="alert">
                {erreur}
              </p>
            ) : null}

            {modifiable ? (
              <div className="ec-gt-pied ec-gt-pied--fin">
                {confirmer ? (
                  <div className="ec-gt-confirme" role="group" aria-label={TEXTES_GOUTS.recommencer}>
                    <span className="ec-gt-eti">{TEXTES_GOUTS.recommencer} ?</span>
                    <button
                      type="button"
                      className="ec-bouton ec-bouton--petit"
                      onClick={() => {
                        setConfirmer(false);
                        dire({ type: "recommencer" });
                      }}
                    >
                      Oui
                    </button>
                    <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" onClick={() => setConfirmer(false)}>
                      Non
                    </button>
                  </div>
                ) : (
                  <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" onClick={() => setConfirmer(true)}>
                    {TEXTES_GOUTS.recommencer}
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
