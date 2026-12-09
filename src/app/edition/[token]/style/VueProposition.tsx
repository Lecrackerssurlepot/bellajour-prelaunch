"use client";

/* La proposition de style, vue et TOUCHÉE par le client (lot 2, tranche 4, 01/12).

   - `EncartAttente` : « L'atelier prépare votre proposition », tant que rien n'est publié.
   - `VueProposition` : l'écran vivant d'UN magazine, en DEUX panneaux d'onglets (la barre « La proposition ·
     Le déroulé · Vos goûts » vit dans VuesProposition.tsx, la vue courante arrive par `ContexteVues`) :
     « La proposition » (la couverture retenue en grand, le titre qui se tape en place, les couvertures
     candidates, l'ambiance et « Autre style ») et « Le déroulé » (les temps en chapitres, chacun avec sa
     « Note »). Les deux restent MONTÉS : changer d'onglet ne perd ni la file d'envoi ni un titre en cours.
     Une BARRE DU BAS collée (ce qui est retenu en une ligne, « Valider ») suit toutes les vues ; toucher
     « Valider » la déplie en confirmation. Aucune condition de lecture : le bouton est toujours là.
     Validée, ou en lecture seule (lien d'équipe, appareil inconnu) : les mêmes vues sans barre ni geste.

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
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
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
import { dessinerDeroule, gabaritDouble, type DoubleDessinee } from "@/lib/collectif/derouleDoubles";
import Fenetre from "../../_composants/Fenetre";
import LivreProposition from "./LivreProposition";
import { BASE_PAS_A_JOUR } from "@/lib/collectif/textesBase";
import type { AmbianceClient, MagazineProposition, PhotoClient, PropositionClient, TempsClient } from "../donneesProposition";
import "./proposition.css";

/** Le `maxlength` de la maquette (`BORNES_PROPOSITION.note` et `.titre`) : recopié pour le compteur seulement, le serveur tient la borne. */
const NOTE_MAX = 200;
const TITRE_MAX = 22;

type Json = { ok?: boolean; error?: string; message?: string; version?: number | null; choix?: unknown; validee_le?: string };
type Retour = { statut: number; json: Json };
type Erreur = { texte: string; rafraichir: boolean; reprise: boolean };
type Feuille = { genre: "note"; temps: TempsClient } | { genre: "reprise" };
type Retenu = { ambiance: string | null; typo: string | null; couverture: string | null; titre: string };

/** Les trois vues de la page Style quand une proposition est publiée (l'URL porte `?vue=`). */
export type VueCle = "proposition" | "deroule" | "gouts";
/** La vue courante et le magazine regardé (`rang`), posés par VuesProposition. Sans fournisseur : tout se montre. */
export const ContexteVues = createContext<{ vue: VueCle; rang: number | null }>({ vue: "proposition", rang: null });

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

/** Deux ambiances peuvent porter les mêmes lettres : la clé d'un jeu de typographies, pour ne le proposer qu'une fois. */
function cleTypo(a: AmbianceClient): string | null {
  return a.typo ? `${a.typo.titres}|${a.typo.texte}` : null;
}

/** L'échantillon des lettres d'une ambiance (une IMAGE, jamais une police servie), ou « Aa » et les deux noms. */
function Lettres({ a }: { a: AmbianceClient }) {
  if (!a.typo) return null;
  const noms = [a.typo.titres, a.typo.texte].filter(Boolean).join(" et ");
  return a.typo.echantillon ? (
    <img
      className="ec-pr-echantillon"
      src={a.typo.echantillon}
      srcSet={a.typo.echantillonSrcSet ?? undefined}
      sizes={a.typo.echantillonSrcSet ? "(max-width: 860px) 90vw, 360px" : undefined}
      alt={`Typographies ${noms}`}
      loading="eager"
      decoding="async"
    />
  ) : (
    <span className="ec-pr-aa">
      <b aria-hidden="true">Aa</b>
      <span>{noms}</span>
    </span>
  );
}

/** Une double page DESSINÉE (la trame de la maquette d'idées) : la pliure au milieu, les photos du temps dans les blocs, un bloc vide sinon. */
function Double({ d, grande }: { d: DoubleDessinee<PhotoClient>; grande?: boolean }) {
  const rects = gabaritDouble(d.blocs.length, d.seule);
  return (
    <span className={d.seule ? "ec-pr-dbl ec-pr-dbl--seule" : "ec-pr-dbl"} aria-hidden="true">
      {rects.map(([x, y, w, h], i) => {
        const ph = d.blocs[i] ?? null;
        const src = ph ? (grande ? (ph.moyenne ?? ph.vignette) : ph.vignette) : null;
        const style = { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` };
        return src ? <img key={i} src={src} alt="" loading="lazy" decoding="async" style={style} /> : <i key={i} style={style} />;
      })}
    </span>
  );
}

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

type Props = { token: string; magazine: MagazineProposition; avecNom: boolean; modifiable: boolean; /** L'atelier connecté regarde : « Aperçu atelier » tient la place de « Valider » (la route refuse ses gestes). */ apercuAtelier?: boolean };

export function VueProposition({ token, magazine, avecNom, modifiable, apercuAtelier }: Props) {
  const p = magazine.proposition;
  if (!p) return null;
  return <Proposition token={token} magazine={magazine} p={p} avecNom={avecNom} modifiable={modifiable} apercuAtelier={apercuAtelier} />;
}

function Proposition({ token, magazine, p, avecNom, modifiable, apercuAtelier }: Props & { p: PropositionClient }) {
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
  const [confirmer, setConfirmer] = useState(false);
  const [enValidation, setEnValidation] = useState(false);
  const [figee, setFigee] = useState<Retenu | null>(null);
  const { vue: vueCourante, rang: rangCourant } = useContext(ContexteVues);
  const regarde = rangCourant === null || rangCourant === magazine.rang;

  const validee = p.etat === "validee" || figee !== null;
  const ecriture = modifiable && !validee;
  const effectif = choixEffectif(contenu, choix);
  /* Validée : ce qui a été RETENU (figé, jamais recalculé) ; sinon le choix effectif. */
  const vue: Retenu =
    figee ??
    (p.etat === "validee"
      ? { ambiance: p.retenu?.ambiance?.cle ?? null, typo: p.retenu?.typo?.cle ?? p.retenu?.ambiance?.cle ?? null, couverture: p.retenu?.couverture?.id.toLowerCase() ?? null, titre: p.retenu?.titre ?? p.titre }
      : { ambiance: effectif.ambiance, typo: effectif.typo, couverture: effectif.couverture, titre: effectif.titre });
  const ambiance: AmbianceClient | null = p.ambiances.find((a) => a.cle === vue.ambiance) ?? p.ambiances[0] ?? null;
  /* Les LETTRES (09/12) : celles d'une autre ambiance si le client les a prises, sinon celles de l'ambiance. */
  const lettres: AmbianceClient | null = p.ambiances.find((a) => a.cle === vue.typo) ?? ambiance;
  const lettresAilleurs = Boolean(lettres && ambiance && lettres.cle !== ambiance.cle && cleTypo(lettres) !== cleTypo(ambiance));
  /* Les choix proposés : un jeu de lettres une seule fois, une palette par ambiance qui en a une. */
  const choixLettres = useMemo(() => {
    const vus = new Set<string>();
    return p.ambiances.filter((a) => {
      const k = cleTypo(a);
      if (!k || vus.has(k)) return false;
      vus.add(k);
      return true;
    });
  }, [p.ambiances]);
  const choixCouleurs = useMemo(() => p.ambiances.filter((a) => a.palette), [p.ambiances]);
  const deroule = useMemo(() => dessinerDeroule(p.deroule), [p.deroule]);
  const [agrandie, setAgrandie] = useState<number | null>(null);
  const couverture: PhotoClient | null = p.couvertures.find((c) => c.id.toLowerCase() === vue.couverture) ?? null;
  const couleurs = ambiance?.palette?.couleurs ?? [];
  const ligneModule = p.document ?? (validee ? ligneDocumentProposition("validee", ambiance?.nom ?? null) : null);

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
      setFigee({ ambiance: r.choix.ambiance, typo: r.choix.typo, couverture: r.choix.couverture, titre: r.choix.titre ?? effectif.titre });
      setConfirmer(false);
      return;
    }
    revenir(lireErreur(rep.statut, rep.json));
  }

  /* ───── l'écran ───── */

  const rang = effectif.nbAmbiances > 1 ? TEXTES_PROPOSITION.rangAmbiance(effectif.rangAmbiance, effectif.nbAmbiances) : null;
  const sourceCouv = couverture ? (couverture.moyenne ?? couverture.vignette) : null;
  const candidates = validee ? [] : p.couvertures;
  const barre = ecriture && regarde;
  const idPanneau = (v: VueCle) => `ec-pr-pan-${v}-${magazine.rang}`;

  return (
    <>
      <section
        className="ec-pr ec-pr-panneau"
        id={idPanneau("proposition")}
        role="tabpanel"
        aria-labelledby="ec-pr-tab-proposition"
        hidden={!(regarde && vueCourante === "proposition")}
      >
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
          <LivreProposition
            src={sourceCouv}
            alt={TEXTES_PROPOSITION.retenuCouverture}
            pages={p.pages}
            actif={regarde && vueCourante === "proposition"}
            repli={<span className="ec-pr-aplat" style={couleurs.length ? { background: `linear-gradient(140deg, ${couleurs.join(", ")})` } : undefined} aria-hidden="true" />}
          />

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

                {/* Les lettres : à choisir parmi celles proposées (09/12), sinon celles retenues. */}
                <div className="ec-pr-choix" role="group" aria-label={TEXTES_PROPOSITION.lesLettres}>
                  <p className="ec-gt-eti">{TEXTES_PROPOSITION.lesLettres}</p>
                  {ecriture && choixLettres.length > 1 ? (
                    <div className="ec-pr-options ec-pr-options--lettres">
                      {choixLettres.map((a) => (
                        <button
                          key={a.cle}
                          type="button"
                          className="ec-pr-option"
                          aria-pressed={cleTypo(a) === (lettres ? cleTypo(lettres) : null)}
                          aria-label={TEXTES_PROPOSITION.choisirLettres(a.nom)}
                          onClick={() => dire({ type: "choisir_typo", cle: a.cle })}
                        >
                          <Lettres a={a} />
                        </button>
                      ))}
                    </div>
                  ) : lettres ? (
                    <Lettres a={lettres} />
                  ) : null}
                </div>

                {/* Les couleurs : la palette de chaque ambiance ; changer de couleurs garde les lettres. */}
                <div className="ec-pr-choix" role="group" aria-label={TEXTES_PROPOSITION.lesCouleurs}>
                  <p className="ec-gt-eti">{TEXTES_PROPOSITION.lesCouleurs}</p>
                  {ecriture && choixCouleurs.length > 1 ? (
                    <div className="ec-pr-options ec-pr-options--couleurs">
                      {choixCouleurs.map((a) => (
                        <button
                          key={a.cle}
                          type="button"
                          className="ec-pr-option ec-pr-option--couleurs"
                          aria-pressed={a.cle === ambiance.cle}
                          aria-label={TEXTES_PROPOSITION.choisirCouleurs(a.nom)}
                          onClick={() => dire({ type: "choisir_ambiance", cle: a.cle })}
                        >
                          {a.palette ? <Pastilles couleurs={a.palette.couleurs} nom={a.palette.nom} /> : null}
                          <span className="ec-pr-option-nom">{a.nom}</span>
                        </button>
                      ))}
                    </div>
                  ) : ambiance.palette ? (
                    <Pastilles couleurs={ambiance.palette.couleurs} nom={ambiance.palette.nom} />
                  ) : null}
                </div>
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
          </div>
        </div>
      </section>

      <section
        className="ec-pr ec-pr-panneau ec-pr-deroule"
        id={idPanneau("deroule")}
        role="tabpanel"
        aria-labelledby="ec-pr-tab-deroule"
        hidden={!(regarde && vueCourante === "deroule")}
      >
        <p className="ec-gt-eti">
          {TEXTES_PROPOSITION.leDeroule} · {TEXTES_PROPOSITION.nTemps(p.deroule.length)}
          {p.pages !== null ? ` · ${p.pages} pages · ${deroule.doubles.length} doubles` : ""}
        </p>
        <ol className="ec-pr-temps">
          {p.deroule.map((t, i) => {
            const points = couleursDuTemps(couleurs, i);
            const idTemps = `${uid}-t${i}`;
            const dessin = deroule.temps[i];
            const montrees = dessin ? dessin.doubles.slice(0, dessin.doubles.length - dessin.enPlus) : [];
            return (
              <li key={t.cle} className="ec-pr-un" data-temps={t.cle} aria-labelledby={idTemps}>
                <div className="ec-pr-un-texte">
                  <div className="ec-pr-un-tete">
                    <span className="ec-pr-un-num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="ec-pr-un-nom" id={idTemps}>
                        {t.nom}
                      </h3>
                      <p className="ec-gt-eti">{[t.repere, TEXTES_PROPOSITION.ligneTemps(t.densite, t.pages)].filter(Boolean).join(" · ")}</p>
                    </div>
                  </div>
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
                <ul className="ec-pr-doubles">
                  {montrees.map((d) => (
                    <li key={d.numero}>
                      <button type="button" className="ec-pr-dbl-bouton" aria-label={TEXTES_PROPOSITION.voirDouble(d.numero)} onClick={() => setAgrandie(d.numero)}>
                        <Double d={d} />
                      </button>
                      <span className="ec-pr-dbl-pg">{d.pages ?? TEXTES_PROPOSITION.doubles(d.numero, d.numero)}</span>
                    </li>
                  ))}
                  {dessin && dessin.enPlus > 0 ? (
                    <li>
                      <button type="button" className="ec-pr-dbl-bouton ec-pr-dbl-plus" onClick={() => setAgrandie(dessin.doubles[montrees.length].numero)}>
                        + {dessin.enPlus}
                      </button>
                    </li>
                  ) : null}
                </ul>
              </li>
            );
          })}
        </ol>
      </section>

      {barre ? (
        <div className="ec-pr-bar" role="region" aria-label={TEXTES_PROPOSITION.valider}>
          {erreur ? (
            <p className="ec-note ec-note--erreur ec-pr-erreur" role="alert">
              {erreur}
            </p>
          ) : null}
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
                  {lettresAilleurs && lettres ? (
                    <div>
                      <dt className="ec-gt-eti">{TEXTES_PROPOSITION.retenuTypo}</dt>
                      <dd>{lettres.nom}</dd>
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
            <div className="ec-pr-bar-ligne">
              <span className="ec-pr-bar-retenu">
                {couverture?.vignette ? <img src={couverture.vignette} alt="" decoding="async" /> : <span className="ec-pr-bar-vide" aria-hidden="true" />}
                <span className="ec-pr-bar-texte">
                  <strong>{vue.titre}</strong>
                  {ambiance ? ` · ${ambiance.nom}` : ""}
                  {lettresAilleurs && lettres ? ` · ${TEXTES_PROPOSITION.retenuTypo.toLowerCase()} ${lettres.nom}` : ""}
                </span>
              </span>
              {apercuAtelier ? (
                <span className="ec-pr-apercu">{TEXTES_PROPOSITION.apercuAtelier}</span>
              ) : (
                <button type="button" className="ec-bouton ec-bouton--plein" onClick={demanderValider}>
                  {TEXTES_PROPOSITION.valider}
                </button>
              )}
            </div>
          )}
        </div>
      ) : null}

      {agrandie !== null && deroule.doubles[agrandie - 1]
        ? (() => {
            const d = deroule.doubles[agrandie - 1];
            const t = p.deroule[d.temps];
            const total = deroule.doubles.length;
            return (
              <Fenetre titre={`${t.nom} · ${TEXTES_PROPOSITION.doubles(d.numero, d.numero)}`} sous={d.pages ?? undefined} onFermer={() => setAgrandie(null)} large>
                <div
                  className="ec-pr-agrandie"
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" && d.numero < total) setAgrandie(d.numero + 1);
                    if (e.key === "ArrowLeft" && d.numero > 1) setAgrandie(d.numero - 1);
                  }}
                >
                  <Double d={d} grande />
                  <div className="ec-pr-agrandie-pied">
                    <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" disabled={d.numero <= 1} onClick={() => setAgrandie(d.numero - 1)} aria-label="Double précédente">
                      ‹
                    </button>
                    <span className="ec-note">
                      {d.numero}/{total}
                    </span>
                    <button type="button" className="ec-bouton ec-bouton--clair ec-bouton--petit" disabled={d.numero >= total} onClick={() => setAgrandie(d.numero + 1)} aria-label="Double suivante">
                      ›
                    </button>
                    {ecriture ? (
                      <button
                        type="button"
                        className="ec-bouton ec-bouton--clair ec-bouton--petit ec-pr-agrandie-note"
                        onClick={() => {
                          setAgrandie(null);
                          ouvrirFeuille({ genre: "note", temps: t });
                        }}
                      >
                        {TEXTES_PROPOSITION.note}
                      </button>
                    ) : null}
                  </div>
                </div>
              </Fenetre>
            );
          })()
        : null}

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
    </>
  );
}
