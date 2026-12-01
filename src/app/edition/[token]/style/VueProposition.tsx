"use client";

/* La proposition de style, vue et TOUCHÉE par le client (lot 2, tranche 4, 01/12).

   - `EncartAttente` : « L'atelier prépare votre proposition », tant que rien n'est publié.
   - `VueProposition` : l'écran vivant d'UN magazine. La couverture retenue en grand, le titre qui se
     tape en place (Entrée ou sortie du champ : enregistré ; vide : le titre de l'atelier), les
     couvertures candidates, l'ambiance (nom, pastilles, échantillon de typographies EN IMAGE) et
     « Autre style », puis « Le déroulé » en piste Chapitres (les trois pistes de la maquette
     n'étaient qu'une démonstration : une seule est portée), chaque temps avec sa « Note ». « Valider »
     n'apparaît qu'une fois tous les temps vus, puis demande de confirmer. Validée, ou en lecture seule
     (lien d'équipe, appareil inconnu) : le même écran sans aucun geste.

   Les mots viennent de `TEXTES_PROPOSITION` ; les règles (ce qu'un geste change, ce qui manque pour
   valider, quand « Autre style » demande une note) de `propositionStyle.ts`, la MÊME que la route
   `POST /api/collectif/proposition-style` : cet écran n'en réécrit aucune.

   Écriture OPTIMISTE sur le patron d'EcranGouts : le geste s'applique ici tout de suite
   (`appliquerChoix`), part dans une file (un envoi à la fois, dans l'ordre, la `version` rendue par
   chaque réponse servant au suivant), puis la réponse du serveur fait foi. Un refus ramène à
   l'état CONFIRMÉ et le dit en une ligne. La note et la reprise ne sont pas optimistes : la feuille
   reste ouverte tant que l'atelier ne les a pas reçues.

   Les couleurs d'une palette viennent des DONNÉES (la palette d'un style) : style en ligne, jamais
   écrites ici. Aucune police n'est servie. */

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  TEXTES_PROPOSITION,
  appliquerChoix,
  choixEffectif,
  couleursDuTemps,
  encartClient,
  ligneDocumentProposition,
  lireChoix,
  manquesPourValider,
  repriseQuestionPour,
  type ChoixClient,
  type ContenuProposition,
  type GesteProposition,
} from "@/lib/collectif/propositionStyle";
import Fenetre from "../../_composants/Fenetre";
import { BASE_PAS_A_JOUR } from "../photos/Corbeille";
import type { AmbianceClient, MagazineProposition, PhotoClient, PropositionClient, TempsClient } from "../donneesProposition";
import "./proposition.css";

/** Le `maxlength` de la maquette (`BORNES_PROPOSITION.note` et `.titre`) : recopié pour le compteur seulement, le serveur tient la borne. */
const NOTE_MAX = 200;
const TITRE_MAX = 22;

type Json = { ok?: boolean; error?: string; message?: string; version?: number | null; choix?: unknown; validee_le?: string };
type Retour = { statut: number; json: Json };
type Erreur = { texte: string; rafraichir: boolean; reprise: boolean };
type Feuille = { genre: "note"; temps: TempsClient } | { genre: "reprise" };
type Retenu = { ambiance: string | null; couverture: string | null; titre: string };

export function EncartAttente({ nom }: { nom?: string }) {
  const e = encartClient("brouillon");
  return (
    <section className="ec-pr ec-pr--attente" aria-label={nom ? `${e.titre}, ${nom}` : e.titre}>
      {nom ? <p className="ec-gt-eti">{nom}</p> : null}
      <h2 className="ec-pr-attente-titre">{e.titre}</h2>
      <p className="ec-gt-chapo">{e.texte}</p>
    </section>
  );
}

/** Ce que le navigateur sait de la proposition, dans la forme que `appliquerChoix` lit (palettes et typographies ne servent pas aux gestes). */
function contenuDe(p: PropositionClient): ContenuProposition {
  return {
    ambiances: p.ambiances.map((a) => ({ cle: a.cle, nom: a.nom, palette: null, typo: null })),
    premiere: p.ambiances[0]?.cle ?? null,
    titre: p.titre,
    couvertures: p.couvertures.map((c) => c.id.toLowerCase()),
    deroule: p.deroule.map((t) => ({ cle: t.cle, nom: t.nom, repere: t.repere, pages: t.pages, densite: t.densite, phrase: t.phrase, photos: t.photos.map((x) => x.id.toLowerCase()) })),
  };
}

/** Le refus du serveur, en une ligne courte ; `rafraichir` : la page se relit (l'atelier a repris la proposition, ou elle a bougé). */
function lireErreur(statut: number, json: Json): Erreur {
  const faire = (texte: string, rafraichir = false, reprise = false): Erreur => ({ texte, rafraichir, reprise });
  if (statut === 0) return faire("Pas de réseau. Rien n'a changé.");
  if (statut === 503) return faire(BASE_PAS_A_JOUR);
  if (statut === 403) return faire(json.error === "atelier_pas_client" ? (json.message ?? TEXTES_PROPOSITION.refusAtelier) : "Lecture seule ici.");
  if (statut === 409) {
    if (json.error === "non_publiee") return faire(json.message ?? TEXTES_PROPOSITION.refusNonPubliee, true);
    if (json.error === "conflit") return faire(json.message ?? TEXTES_PROPOSITION.refusConflit, true);
    if (json.error === "deja_validee") return faire(json.message ?? TEXTES_PROPOSITION.refusDejaValidee, true);
    if (json.error === "tour_complet") return faire(json.message ?? "", false, true);
    return faire(json.message ?? "Un instant, puis recommencez.");
  }
  if (statut === 429) return faire("Un instant, puis recommencez.");
  if (statut === 422) return faire(json.message ?? "Non enregistré. Rien n'a changé.");
  return faire("Non enregistré. Rien n'a changé.");
}

const mouvementReduit = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Pastilles({ couleurs, nom }: { couleurs: readonly string[]; nom: string }) {
  return (
    <span className="ec-pr-palette" role="img" aria-label={`Palette ${nom}`}>
      {couleurs.map((c, i) => (
        <span key={i} style={{ background: c }} />
      ))}
    </span>
  );
}

/** La feuille de texte (une note sur un temps, ou ce qui gêne après « Autre style ») : titre, champ borné et compté, « Envoyer ». */
function FeuilleTexte({
  titre,
  sous,
  onFermer,
  onEnvoyer,
  retour,
}: {
  titre: string;
  sous: string;
  onFermer: () => void;
  /** Rend `null` si c'est parti, sinon la ligne d'erreur (la feuille reste ouverte). */
  onEnvoyer: (texte: string) => Promise<string | null>;
  /** L'élément qui a ouvert la feuille : le focus y revient à la fermeture. */
  retour: HTMLElement | null;
}) {
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const zone = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    zone.current?.focus();
    return () => {
      if (retour && retour.isConnected) retour.focus();
    };
  }, [retour]);
  const propre = texte.replace(/\s+/g, " ").trim();
  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!propre || envoi) return;
    setEnvoi(true);
    setErreur(null);
    const r = await onEnvoyer(propre);
    if (r !== null) {
      setErreur(r);
      setEnvoi(false);
    }
  }
  return (
    <Fenetre titre={titre} sous={sous} onFermer={onFermer}>
      <form className="ec-pr-feuille" onSubmit={(e) => void envoyer(e)}>
        <textarea
          ref={zone}
          className="ec-champ ec-pr-zone"
          rows={4}
          maxLength={NOTE_MAX}
          value={texte}
          placeholder={TEXTES_PROPOSITION.notePlaceholder}
          aria-label={TEXTES_PROPOSITION.noteAria}
          onChange={(e) => setTexte(e.target.value)}
        />
        <div className="ec-pr-feuille-pied">
          <span className="ec-note" aria-hidden="true">
            {texte.length}/{NOTE_MAX}
          </span>
          <button type="submit" className="ec-bouton" disabled={!propre || envoi}>
            {TEXTES_PROPOSITION.envoyer}
          </button>
        </div>
        {erreur ? (
          <p className="ec-note ec-note--erreur" role="alert">
            {erreur}
          </p>
        ) : null}
      </form>
    </Fenetre>
  );
}

export function VueProposition({ token, magazine, avecNom, modifiable }: { token: string; magazine: MagazineProposition; avecNom: boolean; modifiable: boolean }) {
  const p = magazine.proposition;
  if (!p) return null;
  return <Proposition token={token} magazine={magazine} p={p} avecNom={avecNom} modifiable={modifiable} />;
}

function Proposition({ token, magazine, p, avecNom, modifiable }: { token: string; magazine: MagazineProposition; p: PropositionClient; avecNom: boolean; modifiable: boolean }) {
  const router = useRouter();
  const uid = useId();
  const contenu = useMemo(() => contenuDe(p), [p]);
  /* Ce que l'écran montre (optimiste), ce que le serveur a confirmé en dernier, le verrou, et la file. */
  const [choix, setChoix] = useState<ChoixClient>(p.choix);
  const local = useRef<ChoixClient>(p.choix);
  const confirme = useRef<ChoixClient>(p.choix);
  const version = useRef(p.version);
  const chaine = useRef<Promise<unknown>>(Promise.resolve());
  const enVol = useRef(0);
  const epoque = useRef(0);

  const [erreur, setErreur] = useState<string | null>(null);
  const [saisie, setSaisie] = useState<string | null>(null);
  const [feuille, setFeuille] = useState<Feuille | null>(null);
  const [declencheur, setDeclencheur] = useState<HTMLElement | null>(null);
  const [accuse, setAccuse] = useState<{ ou: string; texte: string } | null>(null);
  const [vus, setVus] = useState<ReadonlySet<string>>(() => new Set());
  const [confirmer, setConfirmer] = useState(false);
  const [enValidation, setEnValidation] = useState(false);
  const [figee, setFigee] = useState<Retenu | null>(null);
  const deroule = useRef<HTMLDivElement>(null);
  const liste = useRef<HTMLOListElement>(null);
  const sentinelle = useRef<HTMLDivElement>(null);

  const validee = p.etat === "validee" || figee !== null;
  const ecriture = modifiable && !validee;
  const effectif = choixEffectif(contenu, choix);
  /* Validée : ce qui a été RETENU (figé, jamais recalculé) ; sinon le choix effectif. */
  const vue: Retenu =
    figee ??
    (p.etat === "validee"
      ? { ambiance: p.retenu?.ambiance?.cle ?? null, couverture: p.retenu?.couverture?.id.toLowerCase() ?? null, titre: p.retenu?.titre ?? p.titre }
      : { ambiance: effectif.ambiance, couverture: effectif.couverture, titre: effectif.titre });
  const ambiance: AmbianceClient | null = p.ambiances.find((a) => a.cle === vue.ambiance) ?? p.ambiances[0] ?? null;
  const couverture: PhotoClient | null = p.couvertures.find((c) => c.id.toLowerCase() === vue.couverture) ?? null;
  const couleurs = ambiance?.palette?.couleurs ?? [];
  const toutVu = p.deroule.every((t) => vus.has(t.cle));
  const ligneModule = p.document ?? (validee ? ligneDocumentProposition("validee", ambiance?.nom ?? null) : null);

  /* ───── tous les temps vus : un observateur par temps, et le bas de la liste vaut « tout vu » ───── */
  useEffect(() => {
    if (!ecriture) return;
    const tout = () => setVus(new Set(p.deroule.map((t) => t.cle)));
    if (typeof IntersectionObserver === "undefined") {
      /* Pas d'observateur : on ne bloque jamais le bouton. */
      const id = window.setTimeout(tout, 0);
      return () => window.clearTimeout(id);
    }
    let recu = false;
    const io = new IntersectionObserver(
      (entrees) => {
        recu = true;
        const ajout: string[] = [];
        for (const e of entrees) {
          if (e.target === sentinelle.current) {
            if (e.isIntersecting || e.boundingClientRect.top < 0) tout();
            continue;
          }
          const cle = (e.target as HTMLElement).dataset.temps;
          /* Vu : à l'écran, ou déjà passé (au-dessus). */
          if (cle && (e.isIntersecting || e.boundingClientRect.top < 0)) ajout.push(cle);
        }
        if (ajout.length) setVus((v) => (ajout.every((c) => v.has(c)) ? v : new Set([...v, ...ajout])));
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    liste.current?.querySelectorAll("[data-temps]").forEach((el) => io.observe(el));
    if (sentinelle.current) io.observe(sentinelle.current);
    /* Un onglet figé n'appelle jamais l'observateur : sans réponse, on ne bloque pas. */
    const filet = window.setTimeout(() => {
      if (!recu) tout();
    }, 2500);
    return () => {
      io.disconnect();
      window.clearTimeout(filet);
    };
  }, [ecriture, p.deroule]);

  /* L'accusé d'envoi s'efface seul. */
  useEffect(() => {
    if (!accuse) return;
    const id = window.setTimeout(() => setAccuse(null), 4500);
    return () => window.clearTimeout(id);
  }, [accuse]);

  /* ───── le réseau : une file, un envoi à la fois ───── */

  async function poster(geste: GesteProposition): Promise<Retour> {
    try {
      const rep = await fetch("/api/collectif/proposition-style", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, magazine: magazine.magazine_id, version: version.current, geste }),
      });
      const json = (await rep.json().catch(() => ({}))) as Json;
      return { statut: rep.status, json };
    } catch {
      return { statut: 0, json: {} };
    }
  }

  function enfiler<T>(tache: () => Promise<T>): Promise<T> {
    const suite = chaine.current.then(tache, tache);
    chaine.current = suite.then(
      () => undefined,
      () => undefined,
    );
    return suite;
  }

  const reussi = (r: Retour) => r.statut >= 200 && r.statut < 300 && r.json.ok === true;

  /** Reprend la version et le choix que le serveur rend ; l'écran ne se remet au choix confirmé que lorsque plus rien n'est en route. */
  function accepter(r: Retour) {
    if (typeof r.json.version === "number") version.current = r.json.version;
    confirme.current = lireChoix(r.json.choix, contenu);
    if (enVol.current <= 1) {
      local.current = confirme.current;
      setChoix(confirme.current);
    }
  }

  /** Retour à l'état confirmé, en une ligne (ou la feuille de reprise, si le tour est complet côté serveur). */
  function revenir(e: Erreur) {
    epoque.current += 1;
    local.current = confirme.current;
    setChoix(confirme.current);
    setConfirmer(false);
    if (e.reprise) {
      ouvrirFeuille({ genre: "reprise" });
      return;
    }
    setErreur(e.texte);
    if (e.rafraichir) router.refresh();
  }

  function dire(geste: GesteProposition) {
    if (!ecriture) return;
    const r = appliquerChoix(contenu, local.current, geste);
    if (!r.ok) {
      setErreur(r.message);
      return;
    }
    setErreur(null);
    local.current = r.choix;
    setChoix(r.choix);
    if (!r.change) return;
    const mon = epoque.current;
    enVol.current += 1;
    void enfiler(async () => {
      try {
        if (mon !== epoque.current) return;
        const rep = await poster(geste);
        if (reussi(rep)) accepter(rep);
        else revenir(lireErreur(rep.statut, rep.json));
      } finally {
        enVol.current -= 1;
      }
    });
  }

  /** Une note ou ce qui gêne : un MESSAGE à l'atelier ; rend `null` s'il est parti, sinon la ligne d'erreur (la feuille reste ouverte). */
  async function envoyerMessage(geste: GesteProposition, ou: string, texteAccuse: string): Promise<string | null> {
    enVol.current += 1;
    const rep = await enfiler(() => poster(geste)).finally(() => {
      enVol.current -= 1;
    });
    if (reussi(rep)) {
      accepter(rep);
      setFeuille(null);
      setAccuse({ ou, texte: texteAccuse });
      return null;
    }
    const e = lireErreur(rep.statut, rep.json);
    if (e.rafraichir) {
      setFeuille(null);
      setErreur(e.texte);
      router.refresh();
      return null;
    }
    return e.texte || TEXTES_PROPOSITION.refusConflit;
  }

  function ouvrirFeuille(f: Feuille) {
    const actif = globalThis.document?.activeElement;
    if (actif instanceof HTMLElement && actif !== globalThis.document.body) setDeclencheur(actif);
    setErreur(null);
    setFeuille(f);
  }

  /* ───── les gestes de l'écran ───── */

  function autreStyle() {
    if (!ecriture) return;
    if (choixEffectif(contenu, local.current).prochainAutreStyle === "note") ouvrirFeuille({ genre: "reprise" });
    else dire({ type: "ambiance_suivante" });
  }

  function validerTitre() {
    if (saisie === null) return;
    const t = saisie.replace(/\s+/g, " ").trim();
    setSaisie(null);
    if (t === effectif.titre) return;
    /* Vide : retour au titre de l'atelier (si le client n'en avait pas de propre, rien à faire). */
    if (t === "" && !local.current.titre) return;
    dire({ type: "titre", titre: t });
  }

  function demanderValider() {
    const manques = manquesPourValider(contenu, local.current);
    if (manques.length) {
      setErreur(`Il manque ${manques.join(", ")}.`);
      return;
    }
    setErreur(null);
    setConfirmer(true);
  }

  async function confirmerValider() {
    const r = appliquerChoix(contenu, local.current, { type: "valider" });
    if (!r.ok) {
      setConfirmer(false);
      setErreur(r.message);
      return;
    }
    setErreur(null);
    setEnValidation(true);
    enVol.current += 1;
    const rep = await enfiler(() => poster({ type: "valider" })).finally(() => {
      enVol.current -= 1;
    });
    setEnValidation(false);
    if (reussi(rep) && rep.json.validee_le) {
      accepter(rep);
      setFigee({ ambiance: r.choix.ambiance, couverture: r.choix.couverture, titre: r.choix.titre ?? effectif.titre });
      setConfirmer(false);
      return;
    }
    revenir(lireErreur(rep.statut, rep.json));
  }

  function descendre() {
    deroule.current?.scrollIntoView({ behavior: mouvementReduit() ? "auto" : "smooth", block: "start" });
  }

  /* ───── l'écran ───── */

  const rang = effectif.nbAmbiances > 1 ? TEXTES_PROPOSITION.rangAmbiance(effectif.rangAmbiance, effectif.nbAmbiances) : null;
  const sourceCouv = couverture ? (couverture.moyenne ?? couverture.vignette) : null;
  const candidates = validee ? [] : p.couvertures;

  return (
    <section className="ec-pr" aria-label={`${TEXTES_PROPOSITION.etiquette}${avecNom ? `, ${magazine.nom}` : ""}`}>
      <div className="ec-pr-tete">
        <p className="ec-gt-eti">
          {TEXTES_PROPOSITION.etiquette}
          {avecNom ? ` · ${magazine.nom}` : ""}
        </p>
        <span className={validee ? "ec-pr-etat ec-pr-etat--ok" : "ec-pr-etat"}>{validee ? TEXTES_PROPOSITION.documentValidee : TEXTES_PROPOSITION.documentAValider}</span>
      </div>
      {validee && ligneModule ? (
        <p className="ec-note ec-pr-module">
          {ligneModule.titre} · {ligneModule.sous}
        </p>
      ) : null}

      <div className="ec-pr-scene">
        <div className="ec-pr-couv-grande">
          {sourceCouv ? (
            <img src={sourceCouv} alt={TEXTES_PROPOSITION.retenuCouverture} decoding="async" />
          ) : (
            <span className="ec-pr-aplat" style={couleurs.length ? { background: `linear-gradient(140deg, ${couleurs.join(", ")})` } : undefined} aria-hidden="true" />
          )}
        </div>

        <div className="ec-pr-cote">
          {ecriture ? (
            <div className="ec-pr-titre-champ">
              <input
                className="ec-pr-titre-saisie"
                type="text"
                value={saisie ?? effectif.titre}
                maxLength={TITRE_MAX}
                autoComplete="off"
                enterKeyHint="done"
                aria-label={TEXTES_PROPOSITION.titreAria}
                onFocus={() => setSaisie((s) => s ?? effectif.titre)}
                onChange={(e) => setSaisie(e.target.value)}
                onBlur={validerTitre}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") {
                    setSaisie(null);
                    e.currentTarget.blur();
                  }
                }}
              />
              {saisie !== null ? (
                <span className="ec-pr-compteur" aria-hidden="true">
                  {saisie.length}/{TITRE_MAX}
                </span>
              ) : null}
            </div>
          ) : (
            <h2 className="ec-gt-titre ec-pr-titre">{vue.titre}</h2>
          )}

          {ambiance ? (
            <div className="ec-pr-ambiance">
              <div className="ec-pr-ambiance-tete">
                <strong className="ec-pr-ambiance-nom">{ambiance.nom}</strong>
                {ecriture ? (
                  <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" onClick={autreStyle}>
                    {TEXTES_PROPOSITION.autreStyle}
                    {rang ? <small className="ec-pr-rang">{rang}</small> : null}
                  </button>
                ) : null}
              </div>
              {ambiance.palette ? <Pastilles couleurs={ambiance.palette.couleurs} nom={ambiance.palette.nom} /> : null}
              {ambiance.typo ? (
                ambiance.typo.echantillon ? (
                  <img
                    className="ec-pr-echantillon"
                    src={ambiance.typo.echantillon}
                    srcSet={ambiance.typo.echantillonSrcSet ?? undefined}
                    sizes={ambiance.typo.echantillonSrcSet ? "(max-width: 860px) 90vw, 360px" : undefined}
                    alt={`Typographies ${[ambiance.typo.titres, ambiance.typo.texte].filter(Boolean).join(" et ")}`}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className="ec-pr-aa">
                    <b aria-hidden="true">Aa</b>
                    <span>{[ambiance.typo.titres, ambiance.typo.texte].filter(Boolean).join(" et ")}</span>
                  </span>
                )
              ) : null}
              {accuse?.ou === "reprise" ? (
                <p className="ec-note ec-pr-accuse" role="status">
                  {accuse.texte}
                </p>
              ) : null}
            </div>
          ) : null}

          {candidates.length > 1 ? (
            <ul className="ec-pr-couvs" aria-label={TEXTES_PROPOSITION.choisirCouverture}>
              {candidates.map((c, i) => {
                const choisie = c.id.toLowerCase() === vue.couverture;
                const image = c.vignette ? <img src={c.vignette} alt="" loading="lazy" decoding="async" /> : <span className="ec-pr-couv-vide" aria-hidden="true" />;
                return (
                  <li key={c.id}>
                    {ecriture ? (
                      <button
                        type="button"
                        className="ec-pr-couv"
                        aria-pressed={choisie}
                        aria-label={`${TEXTES_PROPOSITION.choisirCouverture} ${i + 1}`}
                        onClick={() => dire({ type: "couverture", photo: c.id.toLowerCase() })}
                      >
                        {image}
                      </button>
                    ) : (
                      <span className="ec-pr-couv ec-pr-couv--lue" data-choisie={choisie ? "oui" : "non"}>
                        {image}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {erreur ? (
            <p className="ec-note ec-note--erreur ec-pr-erreur" role="alert">
              {erreur}
            </p>
          ) : null}

          <button type="button" className="ec-pr-suite" onClick={descendre}>
            <span className="ec-gt-eti">{TEXTES_PROPOSITION.leDeroule}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      <div className="ec-pr-deroule" ref={deroule}>
        <p className="ec-gt-eti">
          {TEXTES_PROPOSITION.leDeroule} · {TEXTES_PROPOSITION.nTemps(p.deroule.length)}
          {p.pages !== null ? ` · ${p.pages} pages` : ""}
        </p>
        <ol className="ec-pr-temps" ref={liste}>
          {p.deroule.map((t, i) => {
            const points = couleursDuTemps(couleurs, i);
            const idTemps = `${uid}-t${i}`;
            return (
              <li key={t.cle} className="ec-pr-un" data-temps={t.cle} aria-labelledby={idTemps}>
                {t.photos.length ? (
                  <div className="ec-pr-photos" data-n={Math.min(t.photos.length, 3)}>
                    {t.photos.map((ph) =>
                      ph.vignette ? <img key={ph.id} src={ph.vignette} alt="" loading="lazy" decoding="async" /> : <span key={ph.id} className="ec-pr-photo-vide" aria-hidden="true" />,
                    )}
                  </div>
                ) : (
                  <div className="ec-pr-photos ec-pr-photos--aplat" aria-hidden="true">
                    <span style={points.length ? { background: `linear-gradient(135deg, ${points.join(", ")})` } : undefined} />
                  </div>
                )}
                <div className="ec-pr-un-texte">
                  <p className="ec-gt-eti">{[t.repere, TEXTES_PROPOSITION.ligneTemps(t.densite, t.pages)].filter(Boolean).join(" · ")}</p>
                  <h3 className="ec-pr-un-nom" id={idTemps}>
                    {t.nom}
                  </h3>
                  {t.phrase ? <p className="ec-pr-phrase">{t.phrase}</p> : null}
                  <div className="ec-pr-un-pied">
                    {points.length ? (
                      <span className="ec-pr-points" aria-hidden="true">
                        {points.map((c, k) => (
                          <span key={k} style={{ background: c }} />
                        ))}
                      </span>
                    ) : null}
                    {ecriture ? (
                      <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" onClick={() => ouvrirFeuille({ genre: "note", temps: t })}>
                        {TEXTES_PROPOSITION.note}
                      </button>
                    ) : null}
                    {accuse?.ou === t.cle ? (
                      <span className="ec-note ec-pr-accuse" role="status">
                        {accuse.texte}
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <div ref={sentinelle} className="ec-pr-bas" aria-hidden="true" />
      </div>

      {ecriture && toutVu ? (
        <div className="ec-pr-valider">
          {confirmer ? (
            <div className="ec-pr-confirme" role="group" aria-label={TEXTES_PROPOSITION.valider}>
              <div className="ec-pr-confirme-corps">
                {couverture?.vignette ? <img src={couverture.vignette} alt={TEXTES_PROPOSITION.retenuCouverture} /> : null}
                <dl>
                  <div>
                    <dt className="ec-gt-eti">{TEXTES_PROPOSITION.retenuTitreLigne}</dt>
                    <dd>{vue.titre}</dd>
                  </div>
                  {ambiance ? (
                    <div>
                      <dt className="ec-gt-eti">{TEXTES_PROPOSITION.retenuAmbiance}</dt>
                      <dd>{ambiance.nom}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
              <div className="ec-pr-confirme-gestes">
                <button type="button" className="ec-bouton" disabled={enValidation} onClick={() => void confirmerValider()}>
                  Confirmer
                </button>
                <button type="button" className="ec-bouton ec-bouton--clair" disabled={enValidation} onClick={() => setConfirmer(false)}>
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="ec-bouton ec-bouton--plein" onClick={demanderValider}>
              {TEXTES_PROPOSITION.valider}
            </button>
          )}
        </div>
      ) : null}

      {feuille ? (
        feuille.genre === "note" ? (
          <FeuilleTexte
            titre={TEXTES_PROPOSITION.noteTitre}
            sous={TEXTES_PROPOSITION.noteSur(feuille.temps.nom)}
            retour={declencheur}
            onFermer={() => setFeuille(null)}
            onEnvoyer={(texte) => envoyerMessage({ type: "note", temps: feuille.temps.cle, texte }, feuille.temps.cle, TEXTES_PROPOSITION.noteEnvoyee)}
          />
        ) : (
          <FeuilleTexte
            titre={TEXTES_PROPOSITION.repriseTitre}
            sous={repriseQuestionPour(effectif.nbAmbiances)}
            retour={declencheur}
            onFermer={() => setFeuille(null)}
            onEnvoyer={(texte) => envoyerMessage({ type: "autre_style", texte }, "reprise", TEXTES_PROPOSITION.noteRecue)}
          />
        )
      ) : null}
    </section>
  );
}
