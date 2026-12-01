"use client";

/* « Vos goûts » (lot 2, 01/12/2026) : l'écran que la page Style montre quand l'atelier
   a OUVERT le Style de cette édition (`styleOuvertPour`). Porté de la maquette validée du
   24/11 (`gouts()`), sans réinventer : une question à la fois, huit en tout.

   - six duels (deux pages côte à côte, on touche la préférée, « Passer » discret) ;
   - le mur de douze pages (on aime autant qu'on veut, « Continuer ») ;
   - la place du texte (trois choix) ;
   - puis le récapitulatif : « Vos réglages » (un toucher change un duel), « Le texte »,
     « Votre mur », « Recommencer » (une confirmation légère).
   Une proposition PUBLIÉE change la page (02/12) : trois vues (VuesProposition.tsx), dont « Vos goûts » en
   LECTURE, un rappel (une ligne de résumé, puis les réglages, le texte, le mur). Plus de repli sous la proposition.
   Tous les mots viennent de `TEXTES_GOUTS` (gouts.ts) ; les règles (l'ordre, l'avancement,
   ce qu'un geste change) aussi : cet écran n'en réécrit aucune.

   Écriture OPTIMISTE : le geste s'applique ici tout de suite (`appliquerGout`, la même
   règle que le serveur), part dans une file (un seul envoi à la fois : trois cœurs touchés
   d'affilée arrivent dans l'ordre), puis la réponse du serveur fait foi. Un refus ramène à
   l'état CONFIRMÉ et le dit en une ligne. Lecture seule (lien d'équipe, appareil inconnu) :
   le récapitulatif se lit, aucun geste n'existe. */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  appliquerGout,
  avancementGouts,
  CHOIX_TEXTE,
  CLES_DUELS,
  DUELS,
  lireGouts,
  MUR,
  questionEnCours,
  rienDit,
  TEXTES_GOUTS,
  TOTAL_QUESTIONS,
  type ClePageMur,
  type GesteGout,
  type Gouts,
} from "@/lib/collectif/gouts";
import { EnTeteEcran } from "../../_composants/Ecran";
import { BASE_PAS_A_JOUR } from "@/lib/collectif/textesBase";
import { PageDuMur, PagesDuel, type Photos } from "./GoutsPages";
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

const nomPage = (cle: ClePageMur): string => {
  const p = MUR.find((x) => x.cle === cle);
  if (!p) return cle;
  if (p.sorte === "duel") {
    const d = DUELS.find((x) => x.cle === p.duel);
    return d ? `${d.nom} : ${d.options[p.option].libelle}` : cle;
  }
  return /^\d/.test(p.page) ? `Pages ${p.page}` : p.page;
};

const Coeur = ({ plein }: { plein: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill={plein ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20.4l-1.2-1.1C6 15.1 3 12.3 3 8.9 3 6.3 5 4.4 7.5 4.4c1.7 0 3.3.8 4.5 2.1 1.2-1.3 2.8-2.1 4.5-2.1C19 4.4 21 6.3 21 8.9c0 3.4-3 6.2-7.8 10.4L12 20.4z" />
  </svg>
);

function Progression({ faits }: { faits: number }) {
  return (
    <div className="ec-gt-prog" role="progressbar" aria-label={TEXTES_GOUTS.titre} aria-valuemin={0} aria-valuemax={TOTAL_QUESTIONS} aria-valuenow={faits} aria-valuetext={`${faits} sur ${TOTAL_QUESTIONS}`}>
      {Array.from({ length: TOTAL_QUESTIONS }, (_, i) => (
        <i key={i} className={i < faits ? "ec-gt-prog-on" : undefined} />
      ))}
    </div>
  );
}

/** Le mur de douze pages. `onAimer` absent : il se lit, rien ne se touche. */
function MurDePages({ gouts, photos, onAimer }: { gouts: Gouts; photos: Photos; onAimer?: (cle: ClePageMur, aime: boolean) => void }) {
  return (
    <ul className="ec-gt-mur">
      {MUR.map((p) => {
        const aime = gouts.mur.includes(p.cle);
        const dessin = (
          <>
            <PageDuMur cle={p.cle} duel={p.sorte === "duel" ? p.duel : null} photos={photos} />
            <span className="ec-gt-coeur" aria-hidden="true">
              <Coeur plein={aime} />
            </span>
          </>
        );
        return (
          <li key={p.cle} className="ec-gt-mur-li">
            {onAimer ? (
              <button type="button" className="ec-gt-aime" aria-pressed={aime} aria-label={nomPage(p.cle)} onClick={() => onAimer(p.cle, !aime)}>
                {dessin}
              </button>
            ) : (
              <div className="ec-gt-aime ec-gt-aime--lu" data-aime={aime ? "oui" : "non"} role="img" aria-label={`${nomPage(p.cle)}${aime ? " : aimée" : ""}`}>
                {dessin}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** La ligne de résumé, en mots : « Dense · peu de texte · aplats de couleur ». Les « sans avis » n'y figurent pas. */
function resumeGouts(g: Gouts): string {
  const mots = DUELS.flatMap((d) => {
    const v = g.duels[d.cle];
    return v === 0 || v === 1 ? [d.court[v]] : [];
  });
  const ligne = mots.join(" · ");
  return ligne.charAt(0).toUpperCase() + ligne.slice(1);
}

/** Les trois rubriques du récapitulatif : « Vos réglages », « Le texte », « Votre mur ». `dire` absent : tout se lit, rien ne se touche. */
function CorpsRecap({ gouts, photos, dire, aimer }: { gouts: Gouts; photos: Photos; dire?: (g: GesteGout) => void; aimer?: (cle: ClePageMur, aime: boolean) => void }) {
  return (
    <>
      <p className="ec-gt-eti ec-gt-rub">{TEXTES_GOUTS.vosReglages}</p>
      <div className="ec-gt-regl">
        {DUELS.map((d) => {
          const v = gouts.duels[d.cle];
          const sans = v !== 0 && v !== 1;
          const dessin = (
            <>
              <PagesDuel cle={d.cle} option={v === 1 ? 1 : 0} photos={photos} />
              <span className="ec-gt-etiq">{sans ? TEXTES_GOUTS.sansAvis : d.options[v].libelle}</span>
            </>
          );
          const libelle = `${d.nom} : ${sans ? TEXTES_GOUTS.sansAvis : d.options[v].libelle}`;
          return dire ? (
            <button
              key={d.cle}
              type="button"
              className={sans ? "ec-gt-choix ec-gt-choix--sans" : "ec-gt-choix"}
              aria-label={libelle}
              onClick={() => dire({ type: "duel", cle: d.cle, valeur: v === 0 ? 1 : 0 })}
            >
              {dessin}
            </button>
          ) : (
            <div key={d.cle} className={sans ? "ec-gt-choix ec-gt-choix--sans ec-gt-choix--lu" : "ec-gt-choix ec-gt-choix--lu"} role="group" aria-label={libelle}>
              {dessin}
            </div>
          );
        })}
      </div>

      <p className="ec-gt-eti ec-gt-rub">{TEXTES_GOUTS.leTexte}</p>
      <div className="ec-gt-puces">
        {CHOIX_TEXTE.map((c) =>
          dire ? (
            <button key={c.cle} type="button" className="ec-gt-puce" aria-pressed={gouts.texte === c.cle} onClick={() => dire({ type: "texte", texte: c.cle })}>
              {c.court}
            </button>
          ) : (
            <span key={c.cle} className="ec-gt-puce" data-on={gouts.texte === c.cle ? "oui" : "non"}>
              {c.court}
            </span>
          ),
        )}
      </div>

      <p className="ec-gt-eti ec-gt-rub">{TEXTES_GOUTS.votreMur}</p>
      <MurDePages gouts={gouts} photos={photos} onAimer={aimer} />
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

  const aimer = (cle: ClePageMur, aime: boolean) => dire({ type: "aimer", page: cle, aime });

  /* ───── les huit questions ───── */
  if (question !== null) {
    const d = question < CLES_DUELS.length ? DUELS[question] : null;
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

              {d ? (
                <>
                  <h2 className="ec-gt-titre" ref={titre} tabIndex={-1}>
                    {d.question}
                  </h2>
                  <div className="ec-gt-duel">
                    {([0, 1] as const).map((v) => (
                      <button key={v} type="button" className="ec-gt-choix" onClick={() => dire({ type: "duel", cle: d.cle, valeur: v })}>
                        <PagesDuel cle={d.cle} option={v} photos={photos} />
                        <span className="ec-gt-etiq">{d.options[v].libelle}</span>
                      </button>
                    ))}
                  </div>
                  <div className="ec-gt-pied">
                    <span className="ec-gt-eti">{TEXTES_GOUTS.piedDuel}</span>
                    <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" onClick={() => dire({ type: "passer", cle: d.cle })}>
                      {TEXTES_GOUTS.passer}
                    </button>
                  </div>
                </>
              ) : question === CLES_DUELS.length ? (
                <>
                  <h2 className="ec-gt-titre" ref={titre} tabIndex={-1}>
                    {TEXTES_GOUTS.murQuestion}
                  </h2>
                  <MurDePages gouts={gouts} photos={photos} onAimer={aimer} />
                  <div className="ec-gt-pied">
                    <span className="ec-gt-eti">{TEXTES_GOUTS.murPied}</span>
                    <button type="button" className="ec-bouton ec-bouton--petit" onClick={() => dire({ type: "continuer_mur" })}>
                      {TEXTES_GOUTS.continuer}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="ec-gt-titre" ref={titre} tabIndex={-1}>
                    {TEXTES_GOUTS.texteQuestion}
                  </h2>
                  <div className="ec-gt-trois">
                    {CHOIX_TEXTE.map((c) => (
                      <button key={c.cle} type="button" aria-pressed={gouts.texte === c.cle} onClick={() => dire({ type: "texte", texte: c.cle })}>
                        {c.libelle}
                      </button>
                    ))}
                  </div>
                </>
              )}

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
                <CorpsRecap gouts={gouts} photos={photos} dire={modifiable ? dire : undefined} aimer={modifiable ? aimer : undefined} />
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
