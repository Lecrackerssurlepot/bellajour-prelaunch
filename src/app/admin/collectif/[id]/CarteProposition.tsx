"use client";

/* La carte « Proposition de style » d'UN magazine, côté atelier (lot 2, tranche 3, 01/12).
   Portée de la maquette validée du 24/11 (carte de la fiche, geste « Publier », pastille `puceMag`) ;
   les mots viennent tous de `TEXTES_PROPOSITION`, la règle de `propositionStyle.ts` (rien n'est réécrit ici).

   Quatre visages, dérivés de l'état de la proposition :
   - à préparer, brouillon : le formulaire. « Enregistrer le brouillon » est explicite (rien ne part à la
     frappe), « Non enregistré » se voit, et « Publier au client » exige un brouillon enregistré ;
   - publiée : lecture seule + « Remettre en brouillon » ;
   - validée : lecture seule, rien ne se retire.
   Publier est EN DEUX TEMPS (comme « Régénérer » un lien) : le premier clic demande au serveur ce qui
   manque (`verifier: true`, rien n'est écrit), le second, « Confirmer », publie. Aucun mail ne part.
   Chaque écriture est conditionnée par `version` : un 409 `conflit` recharge la proposition et le dit. */

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BORNES_PROPOSITION,
  CONTENU_VIDE,
  DENSITES,
  TEXTES_PROPOSITION,
  ambiancesDansLOrdre,
  depubliable,
  modifiable,
  pagesDuDeroule,
  piedCarteAtelier,
  puceProposition,
  remarquesProposition,
  type ContenuProposition,
  type Densite,
} from "@/lib/collectif/propositionStyle";
import type { EtatEdition } from "@/lib/collectif/etats";
import { libelleMagazine } from "@/lib/collectif/saisie";
import { formaterInstantParis } from "@/lib/collectif/dates";
import ChoixCatalogue, { Echantillon, Pastilles, type OptionCatalogue } from "./ChoixCatalogue";
import SelecteurPhotos, { type PhotosEtat } from "./SelecteurPhotos";
import {
  AUCUNE_ERREUR,
  ajouterAmbiance,
  ajouterTemps,
  changerAmbiance,
  changerTemps,
  copie,
  deplacerTemps,
  pagesDeSaisie,
  placerErreurs,
  retirerAmbiance,
  retirerTemps,
  type ErreursPlacees,
  type MagazineProposition,
  type StyleCatalogue,
} from "./propositionEdition";

import { BASE_PAS_A_JOUR } from "@/lib/collectif/textesBase";
const ERREUR_MIGRATION = "migration_proposition_style_absente";
const PLUS_DE_PUBLICATION = "Plus de publication possible.";
const A_ENREGISTRER_D_ABORD = "Enregistrer d'abord.";

type Bilan = { ton: "ok" | "erreur"; texte: string };
type Publication =
  | null
  | { genre: "verification" }
  | { genre: "manques"; manques: string[]; references: string[] }
  | { genre: "confirmer"; remarques: string[] }
  | { genre: "publication" }
  | { genre: "retour" };

type Reponse = { statut: number; json: Record<string, unknown> | null };

const liste = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export default function CarteProposition({
  id,
  mag,
  nbMagazines,
  etatEdition,
  momentDePublier,
  catalogue,
  paginationPrevue,
  photos,
  onChargerPhotos,
  onRecharger,
}: {
  id: string;
  mag: MagazineProposition;
  /** Le nombre de magazines de l'édition : avec un seul, le titre ne le nomme pas. */
  nbMagazines: number;
  etatEdition: EtatEdition;
  momentDePublier: boolean;
  catalogue: StyleCatalogue[];
  paginationPrevue: number | null;
  photos: PhotosEtat;
  onChargerPhotos: () => void;
  /** Relit la proposition de TOUTE l'édition et rend cette carte, à jour (ou `null` si la lecture échoue). */
  onRecharger: () => Promise<MagazineProposition | null>;
}) {
  const router = useRouter();
  const uid = useId();
  const proposition = mag.proposition;
  const [brouillon, setBrouillon] = useState<ContenuProposition>(() => copie(proposition?.contenu ?? CONTENU_VIDE));
  const [base, setBase] = useState<string>(() => JSON.stringify(proposition?.contenu ?? CONTENU_VIDE));
  const [occupe, setOccupe] = useState<"enregistrer" | "publication" | null>(null);
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [erreurs, setErreurs] = useState<ErreursPlacees>(AUCUNE_ERREUR);
  const [publication, setPublication] = useState<Publication>(null);
  const [fenetre, setFenetre] = useState<{ genre: "couvertures" } | { genre: "temps"; cle: string } | null>(null);

  const etat = mag.etat;
  const puce = puceProposition(etat);
  const ecriture = modifiable(etat);
  const modifie = ecriture && JSON.stringify(brouillon) !== base;
  const version = proposition?.version ?? null;
  const total = pagesDuDeroule(brouillon);
  const remarques = ecriture ? remarquesProposition(brouillon, paginationPrevue) : mag.remarques;
  const autresStyles = proposition?.choix.autres_styles ?? 0;
  const photoPar = new Map(photos.genre === "ok" ? photos.photos.map((p) => [p.id, p]) : []);
  /* Ce que le client a retenu (tranche 4) : seulement une fois la proposition entre ses mains (publiée ou validée). */
  const retenu = !ecriture ? (proposition?.retenu ?? null) : null;
  const retenuRangIdx = retenu?.couverture ? (proposition?.contenu.couvertures.indexOf(retenu.couverture) ?? -1) : -1;
  const retenuRang = retenuRangIdx >= 0 ? retenuRangIdx + 1 : null;
  const retenuVignette = retenu?.couverture ? (photoPar.get(retenu.couverture)?.vignette ?? null) : null;
  const aSelectionner = [...brouillon.couvertures, ...brouillon.deroule.flatMap((t) => t.photos)];

  const palettes: OptionCatalogue[] = catalogue.flatMap((s) =>
    s.palettes.map((p) => ({ cle: `${s.id}|${p.cle}`, libelle: p.nom, sous: s.nom, visuel: <Pastilles couleurs={p.couleurs} /> }))
  );
  const typos: OptionCatalogue[] = catalogue
    .filter((s) => s.typos.titres || s.typos.texte || s.typos.echantillon)
    .map((s) => ({
      cle: s.id,
      libelle: [s.typos.titres, s.typos.texte].filter(Boolean).join(" et ") || "Typographies",
      sous: s.nom,
      visuel: <Echantillon url={s.typos.echantillon} noms={s.typos.titres} />,
    }));
  const styleDe = (styleId: string) => catalogue.find((s) => s.id === styleId);
  const paletteDe = (a: ContenuProposition["ambiances"][number]) => styleDe(a.palette?.style_id ?? "")?.palettes.find((p) => p.cle === a.palette?.cle) ?? null;

  /* ───── le réseau ───── */

  async function appeler(corps: Record<string, unknown>): Promise<Reponse> {
    const rep = await fetch(`/api/admin/collectif/editions/${id}/proposition-style`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ magazine: mag.magazine_id, ...corps }),
    });
    return { statut: rep.status, json: (await rep.json().catch(() => null)) as Record<string, unknown> | null };
  }

  /** Remet la carte d'aplomb sur ce que la base dit maintenant (le brouillon à l'écran est remplacé). */
  async function recharger(): Promise<MagazineProposition | null> {
    const m = await onRecharger();
    if (m) {
      setBrouillon(copie(m.proposition?.contenu ?? CONTENU_VIDE));
      setBase(JSON.stringify(m.proposition?.contenu ?? CONTENU_VIDE));
    }
    return m;
  }

  /** Ce que dit une réponse qui n'est pas un succès (et, si la base a bougé, la carte se recharge). */
  async function direEchec(r: Reponse, quoi: "enregistrer" | "publier"): Promise<void> {
    const err = typeof r.json?.error === "string" ? r.json.error : "";
    if (r.statut === 503 && err === ERREUR_MIGRATION) {
      setBilan({ ton: "erreur", texte: `${BASE_PAS_A_JOUR} : rien n'a changé.` });
    } else if (r.statut === 409 && err === "conflit") {
      await recharger();
      setBilan({ ton: "erreur", texte: "La proposition a changé entre-temps. Elle est rechargée : vos changements non enregistrés sont perdus." });
    } else if (r.statut === 409) {
      await recharger();
      setBilan({ ton: "erreur", texte: typeof r.json?.message === "string" ? r.json.message : "Refusé. Rien n'a changé." });
    } else if (r.statut === 422 && (err === "saisie" || err === "references")) {
      const phrases = liste(r.json?.erreurs);
      setErreurs(placerErreurs(phrases));
      setBilan({ ton: "erreur", texte: "Non enregistré. Voir les champs signalés." });
    } else if (r.statut === 401) {
      setBilan({ ton: "erreur", texte: "Session terminée. Se reconnecter, puis recommencer." });
    } else if (r.statut === 403) {
      setBilan({ ton: "erreur", texte: "Refusé." });
    } else {
      setBilan({ ton: "erreur", texte: quoi === "enregistrer" ? `Non enregistré (erreur ${r.statut}).` : `Non publié (erreur ${r.statut}). Rien n'a changé.` });
    }
  }

  /* ───── enregistrer ───── */

  async function enregistrer() {
    if (occupe || !modifie) return;
    setOccupe("enregistrer");
    setBilan(null);
    setErreurs(AUCUNE_ERREUR);
    setPublication(null);
    try {
      const r = await appeler({ action: "enregistrer", contenu: brouillon, version });
      if (r.statut === 200 && r.json?.ok === true) {
        await recharger();
        setBilan({ ton: "ok", texte: "Brouillon enregistré." });
      } else await direEchec(r, "enregistrer");
    } catch {
      setBilan({ ton: "erreur", texte: "Le réseau n'a pas répondu. Rien n'a changé." });
    } finally {
      setOccupe(null);
    }
  }

  /* ───── publier : premier temps (ce qui manque), second temps (le geste) ───── */

  async function verifier() {
    if (occupe) return;
    setOccupe("publication");
    setBilan(null);
    setPublication({ genre: "verification" });
    try {
      const r = await appeler({ action: "publier", version, verifier: true });
      if (r.statut === 200 && r.json?.ok === true) {
        if (r.json.deja === true) {
          await recharger();
          setPublication(null);
        } else setPublication({ genre: "confirmer", remarques: liste(r.json.remarques) });
      } else if (r.statut === 422 && r.json?.error === "incomplete") {
        setPublication({ genre: "manques", manques: liste(r.json.manques), references: liste(r.json.references) });
      } else {
        setPublication(null);
        await direEchec(r, "publier");
      }
    } catch {
      setPublication(null);
      setBilan({ ton: "erreur", texte: "Le réseau n'a pas répondu. Rien n'a changé." });
    } finally {
      setOccupe(null);
    }
  }

  async function publier() {
    if (occupe) return;
    setOccupe("publication");
    setBilan(null);
    try {
      const r = await appeler({ action: "publier", version });
      if (r.statut === 200 && r.json?.ok === true) {
        setPublication(null);
        await recharger();
        router.refresh();
      } else {
        setPublication(null);
        await direEchec(r, "publier");
      }
    } catch {
      setPublication(null);
      setBilan({ ton: "erreur", texte: "Le réseau n'a pas répondu. Rien n'a changé." });
    } finally {
      setOccupe(null);
    }
  }

  async function remettreEnBrouillon() {
    if (occupe) return;
    setOccupe("publication");
    setBilan(null);
    try {
      const r = await appeler({ action: "depublier", version });
      if (r.statut === 200 && r.json?.ok === true) {
        setPublication(null);
        await recharger();
        router.refresh();
      } else {
        setPublication(null);
        await direEchec(r, "publier");
      }
    } catch {
      setPublication(null);
      setBilan({ ton: "erreur", texte: "Le réseau n'a pas répondu. Rien n'a changé." });
    } finally {
      setOccupe(null);
    }
  }

  /* ───── le brouillon à l'écran : tout geste annule une vérification en cours (elle ne vaudrait plus) ───── */

  function modifier(f: (c: ContenuProposition) => ContenuProposition) {
    setBrouillon(f);
    setPublication(null);
    setBilan(null);
  }

  const raisonPublier = !momentDePublier ? (etatEdition === "preparation" ? TEXTES_PROPOSITION.piedAPublierApres : PLUS_DE_PUBLICATION) : modifie || version === null ? A_ENREGISTRER_D_ABORD : null;

  /* ───── les petites pièces d'écran ───── */

  const vignettes = (ids: readonly string[]) =>
    ids.length === 0 ? (
      <span className="eca-sous">Aucune photo</span>
    ) : (
      <span className="eca-prop-photos">
        {ids.map((pid, i) => {
          const p = photoPar.get(pid);
          return p?.vignette ? (
            <img key={pid} src={p.vignette} alt={`Photo ${i + 1}`} loading="lazy" decoding="async" />
          ) : (
            <span key={pid} className="eca-prop-photo-vide">
              {photos.genre === "chargement" ? "…" : i + 1}
            </span>
          );
        })}
      </span>
    );

  const apercus = aSelectionner.length > 0 && photos.genre !== "ok" ? (
    <button type="button" className="eca-lien-texte" disabled={photos.genre === "chargement"} onClick={onChargerPhotos}>
      {photos.genre === "chargement" ? "Lecture des aperçus…" : "Afficher les aperçus"}
    </button>
  ) : null;

  const lectureAmbiance = (a: ContenuProposition["ambiances"][number], i: number) => {
    const pal = paletteDe(a);
    const ty = styleDe(a.typo?.style_id ?? "");
    return (
      <li key={a.cle} className="eca-prop-ambiance eca-prop-ambiance--lue">
        <strong>{a.nom || `Ambiance ${i + 1}`}</strong>
        {i === 0 ? <span className="eca-puce eca-puce--bleu">{TEXTES_PROPOSITION.ambiancePremiere}</span> : null}
        <span className="eca-prop-ligne">
          {pal ? (
            <>
              <Pastilles couleurs={pal.couleurs} />
              <span className="eca-sous">{pal.nom}</span>
            </>
          ) : (
            <span className="eca-sous">Palette introuvable</span>
          )}
        </span>
        {ty ? <Echantillon url={ty.typos.echantillon} noms={[ty.typos.titres, ty.typos.texte].filter(Boolean).join(" et ")} /> : <span className="eca-sous">Typographies introuvables</span>}
      </li>
    );
  };

  /* ───── la carte ───── */

  return (
    <section className="eca-carte eca-prop" aria-labelledby={`${uid}-titre`}>
      <span className="eca-carte-tete">
        <h2 className="eca-carte-titre" id={`${uid}-titre`}>
          {TEXTES_PROPOSITION.carteTitre}
          {nbMagazines > 1 ? (
            <span className="eca-prop-mag">
              {" "}
              · {libelleMagazine(mag.rang, mag.nom)}
            </span>
          ) : null}
        </h2>
        <span className={`eca-puce eca-puce--${puce.ton}`}>{puce.texte}</span>
      </span>
      {autresStyles > 0 ? <span className="eca-sous">{TEXTES_PROPOSITION.autresStyles(autresStyles)}</span> : null}

      {ecriture ? (
        <>
          {/* ───── les ambiances ───── */}
          <fieldset className="eca-prop-groupe">
            <legend className="eca-champ-label">Les ambiances</legend>
            {brouillon.ambiances.length > 1 ? (
              <div className="eca-prop-premiere" role="radiogroup" aria-label={TEXTES_PROPOSITION.ambiancePremiere}>
                <span className="eca-sous">{TEXTES_PROPOSITION.ambiancePremiere}</span>
                {brouillon.ambiances.map((a, i) => (
                  <label key={a.cle} className="eca-case">
                    <input type="radio" name={`${uid}-premiere`} checked={brouillon.premiere === a.cle} onChange={() => modifier((c) => ({ ...c, premiere: a.cle }))} />
                    <span>{a.nom || `Ambiance ${i + 1}`}</span>
                  </label>
                ))}
              </div>
            ) : null}
            <ul className="eca-prop-liste">
              {brouillon.ambiances.map((a, i) => {
                const err = erreurs.ambiances[i + 1] ?? [];
                return (
                  <li key={a.cle} className="eca-prop-ambiance">
                    <div className="eca-prop-entete">
                      <strong>Ambiance {i + 1}</strong>
                      <button type="button" className="eca-lien-texte" aria-label={`Retirer l'ambiance ${i + 1}`} onClick={() => modifier((c) => retirerAmbiance(c, a.cle))}>
                        Retirer
                      </button>
                    </div>
                    <label className="eca-champ">
                      <span className="eca-champ-label">Nom</span>
                      <input
                        className="eca-input"
                        value={a.nom}
                        maxLength={BORNES_PROPOSITION.nomAmbiance}
                        onChange={(e) => modifier((c) => changerAmbiance(c, a.cle, { nom: e.target.value }))}
                      />
                    </label>
                    <div className="eca-champ">
                      <span className="eca-champ-label">Palette</span>
                      <ChoixCatalogue
                        etiquette={`Palette de l'ambiance ${i + 1}`}
                        options={palettes}
                        valeur={a.palette ? `${a.palette.style_id}|${a.palette.cle}` : null}
                        invalide={err.some((x) => /palette/i.test(x))}
                        onChoisir={(cle) => {
                          const [style_id, ...reste] = cle.split("|");
                          modifier((c) => changerAmbiance(c, a.cle, { palette: { style_id, cle: reste.join("|") } }));
                        }}
                      />
                    </div>
                    <div className="eca-champ">
                      <span className="eca-champ-label">Typographies</span>
                      <ChoixCatalogue
                        etiquette={`Typographies de l'ambiance ${i + 1}`}
                        options={typos}
                        valeur={a.typo?.style_id ?? null}
                        invalide={err.some((x) => /typographies/i.test(x))}
                        onChoisir={(cle) => modifier((c) => changerAmbiance(c, a.cle, { typo: { style_id: cle } }))}
                      />
                    </div>
                    {err.map((x) => (
                      <span key={x} className="eca-champ-erreur" role="alert">
                        {x}
                      </span>
                    ))}
                  </li>
                );
              })}
            </ul>
            {brouillon.ambiances.length < BORNES_PROPOSITION.ambiances ? (
              <div>
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => modifier(ajouterAmbiance)}>
                  Ajouter une ambiance
                </button>
              </div>
            ) : null}
          </fieldset>

          {/* ───── le titre et les couvertures ───── */}
          <div className="eca-champ">
            <label className="eca-champ-label" htmlFor={`${uid}-titre-champ`}>
              {TEXTES_PROPOSITION.titreAria}
            </label>
            <input
              id={`${uid}-titre-champ`}
              className="eca-input"
              value={brouillon.titre}
              maxLength={BORNES_PROPOSITION.titre}
              onChange={(e) => modifier((c) => ({ ...c, titre: e.target.value }))}
            />
            <span className="eca-champ-aide" aria-live="off">
              {brouillon.titre.length}/{BORNES_PROPOSITION.titre}
            </span>
            {erreurs.titre.map((x) => (
              <span key={x} className="eca-champ-erreur" role="alert">
                {x}
              </span>
            ))}
          </div>

          <div className="eca-champ">
            <span className="eca-champ-label">Couvertures</span>
            <div className="eca-prop-ligne">
              {vignettes(brouillon.couvertures)}
              <button type="button" className="adm-btn adm-btn--ghost" onClick={() => { onChargerPhotos(); setFenetre({ genre: "couvertures" }); }}>
                Choisir des photos
              </button>
            </div>
            <span className="eca-champ-aide">
              {brouillon.couvertures.length}/{BORNES_PROPOSITION.couvertures}
            </span>
            {erreurs.couvertures.map((x) => (
              <span key={x} className="eca-champ-erreur" role="alert">
                {x}
              </span>
            ))}
          </div>

          {/* ───── le déroulé ───── */}
          <fieldset className="eca-prop-groupe">
            <legend className="eca-champ-label">{TEXTES_PROPOSITION.derouleAtelier(total)}</legend>
            <ul className="eca-prop-liste">
              {brouillon.deroule.map((t, i) => {
                const err = erreurs.temps[i + 1] ?? [];
                const idT = `${uid}-${t.cle}`;
                return (
                  <li key={t.cle} className="eca-prop-temps">
                    <div className="eca-prop-entete">
                      <strong>Temps {i + 1}</strong>
                      <span className="eca-prop-boutons">
                        <button type="button" className="eca-lien-texte" disabled={i === 0} aria-label={`Monter le temps ${i + 1}`} onClick={() => modifier((c) => deplacerTemps(c, t.cle, -1))}>
                          Monter
                        </button>
                        <button
                          type="button"
                          className="eca-lien-texte"
                          disabled={i === brouillon.deroule.length - 1}
                          aria-label={`Descendre le temps ${i + 1}`}
                          onClick={() => modifier((c) => deplacerTemps(c, t.cle, 1))}
                        >
                          Descendre
                        </button>
                        <button type="button" className="eca-lien-texte" aria-label={`Retirer le temps ${i + 1}`} onClick={() => modifier((c) => retirerTemps(c, t.cle))}>
                          Retirer
                        </button>
                      </span>
                    </div>
                    <div className="eca-prop-champs">
                      <label className="eca-champ" htmlFor={`${idT}-nom`}>
                        <span className="eca-champ-label">Nom</span>
                        <input id={`${idT}-nom`} className="eca-input" value={t.nom} maxLength={BORNES_PROPOSITION.nomTemps} onChange={(e) => modifier((c) => changerTemps(c, t.cle, { nom: e.target.value }))} />
                      </label>
                      <label className="eca-champ" htmlFor={`${idT}-repere`}>
                        <span className="eca-champ-label">Repère</span>
                        <input id={`${idT}-repere`} className="eca-input" value={t.repere} maxLength={BORNES_PROPOSITION.repere} onChange={(e) => modifier((c) => changerTemps(c, t.cle, { repere: e.target.value }))} />
                      </label>
                      <label className="eca-champ" htmlFor={`${idT}-pages`}>
                        <span className="eca-champ-label">Pages</span>
                        <input
                          id={`${idT}-pages`}
                          className="eca-input"
                          inputMode="numeric"
                          value={t.pages ?? ""}
                          onChange={(e) => {
                            const n = pagesDeSaisie(e.target.value);
                            if (n !== undefined) modifier((c) => changerTemps(c, t.cle, { pages: n }));
                          }}
                        />
                      </label>
                      <label className="eca-champ" htmlFor={`${idT}-densite`}>
                        <span className="eca-champ-label">Densité</span>
                        <select id={`${idT}-densite`} className="eca-select" value={t.densite} onChange={(e) => modifier((c) => changerTemps(c, t.cle, { densite: e.target.value as Densite }))}>
                          {DENSITES.map((d) => (
                            <option key={d.cle} value={d.cle}>
                              {d.libelle}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className="eca-champ" htmlFor={`${idT}-phrase`}>
                      <span className="eca-champ-label">Phrase</span>
                      <textarea
                        id={`${idT}-phrase`}
                        className="eca-textarea eca-prop-phrase"
                        rows={2}
                        value={t.phrase}
                        maxLength={BORNES_PROPOSITION.phrase}
                        onChange={(e) => modifier((c) => changerTemps(c, t.cle, { phrase: e.target.value }))}
                      />
                      <span className="eca-champ-aide">
                        {t.phrase.length}/{BORNES_PROPOSITION.phrase}
                      </span>
                    </label>
                    <div className="eca-champ">
                      <span className="eca-champ-label">Photos</span>
                      <div className="eca-prop-ligne">
                        {vignettes(t.photos)}
                        <button type="button" className="adm-btn adm-btn--ghost" onClick={() => { onChargerPhotos(); setFenetre({ genre: "temps", cle: t.cle }); }}>
                          Choisir des photos
                        </button>
                      </div>
                    </div>
                    {err.map((x) => (
                      <span key={x} className="eca-champ-erreur" role="alert">
                        {x}
                      </span>
                    ))}
                  </li>
                );
              })}
            </ul>
            {brouillon.deroule.length < BORNES_PROPOSITION.temps ? (
              <div>
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => modifier(ajouterTemps)}>
                  Ajouter un temps
                </button>
              </div>
            ) : null}
          </fieldset>
        </>
      ) : (
        /* ───── publiée ou validée : on lit ce que le client voit ───── */
        <div className="eca-prop-lecture">
          {retenu ? (
            <div className="eca-prop-retenu">
              <strong className="eca-champ-label">{TEXTES_PROPOSITION.retenuTitre}</strong>
              <dl className="eca-prop-retenu-liste">
                <div>
                  <dt>{TEXTES_PROPOSITION.retenuAmbiance}</dt>
                  <dd>{retenu.ambiance?.nom || "Ambiance"}</dd>
                </div>
                {retenu.typo ? (
                  <div>
                    <dt>{TEXTES_PROPOSITION.retenuTypo}</dt>
                    <dd>{retenu.typo.nom}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>{TEXTES_PROPOSITION.retenuCouverture}</dt>
                  <dd>
                    {retenuVignette ? <img className="eca-prop-retenu-couv" src={retenuVignette} alt={`Couverture ${retenuRang}`} loading="lazy" decoding="async" /> : retenuRang ? `Couverture ${retenuRang}` : "Aucune"}
                  </dd>
                </div>
                <div>
                  <dt>{TEXTES_PROPOSITION.retenuTitreLigne}</dt>
                  <dd>{retenu.titre}</dd>
                </div>
              </dl>
              {retenu.validee ? <span className="eca-sous">{TEXTES_PROPOSITION.valideeParLe(retenu.validee.par, formaterInstantParis(retenu.validee.le))}</span> : null}
            </div>
          ) : null}
          <ul className="eca-prop-liste">{ambiancesDansLOrdre(brouillon).map(lectureAmbiance)}</ul>
          <div className="eca-champ">
            <span className="eca-champ-label">{TEXTES_PROPOSITION.titreAria}</span>
            <strong className="eca-prop-titre-lu">{brouillon.titre}</strong>
          </div>
          <div className="eca-champ">
            <span className="eca-champ-label">Couvertures</span>
            {vignettes(brouillon.couvertures)}
          </div>
          <div className="eca-champ">
            <span className="eca-champ-label">{TEXTES_PROPOSITION.derouleAtelier(total)}</span>
            <ol className="eca-prop-deroule">
              {brouillon.deroule.map((t) => (
                <li key={t.cle}>
                  <strong>{t.nom}</strong>
                  <span className="eca-sous">{[t.repere, TEXTES_PROPOSITION.ligneTempsAtelier(t.densite, t.pages)].filter(Boolean).join(" · ")}</span>
                  {t.phrase ? <span>{t.phrase}</span> : null}
                  {t.photos.length ? vignettes(t.photos) : null}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {apercus}

      {/* ───── ce qu'il faut savoir avant de publier, sans que rien ne bloque ───── */}
      {remarques.length ? (
        <ul className="eca-prop-notes">
          {remarques.map((r) => (
            <li key={r} className="eca-sous">
              {r}
            </li>
          ))}
        </ul>
      ) : null}
      {mag.references.length ? (
        <ul className="eca-prop-notes">
          {mag.references.map((r) => (
            <li key={r} className="eca-message eca-message--erreur">
              {r}
            </li>
          ))}
        </ul>
      ) : null}
      {erreurs.autres.length ? (
        <ul className="eca-prop-notes">
          {erreurs.autres.map((r) => (
            <li key={r} className="eca-message eca-message--erreur" role="alert">
              {r}
            </li>
          ))}
        </ul>
      ) : null}

      {/* ───── les gestes ───── */}
      {ecriture ? (
        <div className="eca-prop-gestes">
          <button type="button" className="adm-btn" disabled={!modifie || occupe !== null} onClick={() => void enregistrer()}>
            {occupe === "enregistrer" ? "Enregistrement…" : TEXTES_PROPOSITION.enregistrer}
          </button>
          {modifie ? <span className="eca-puce eca-puce--ambre">Non enregistré</span> : null}
          <button
            type="button"
            className="adm-btn adm-btn--ghost"
            disabled={raisonPublier !== null || occupe !== null || publication !== null}
            aria-describedby={raisonPublier ? `${uid}-raison` : undefined}
            onClick={() => void verifier()}
          >
            {occupe === "publication" && publication?.genre === "verification" ? "Vérification…" : TEXTES_PROPOSITION.publierAuClient}
          </button>
          {raisonPublier ? (
            <span className="eca-sous" id={`${uid}-raison`}>
              {raisonPublier}
            </span>
          ) : null}
        </div>
      ) : depubliable(etat) ? (
        <div className="eca-prop-gestes">
          <button type="button" className="adm-btn adm-btn--ghost" disabled={occupe !== null || publication !== null} onClick={() => setPublication({ genre: "retour" })}>
            {TEXTES_PROPOSITION.remettreEnBrouillon}
          </button>
        </div>
      ) : null}

      {publication?.genre === "manques" ? (
        <div className="eca-confirm" role="alert">
          <p>
            <strong>Il manque :</strong>
          </p>
          <ul className="eca-prop-manques">
            {[...publication.manques, ...publication.references].map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <div className="eca-barre">
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setPublication(null)}>
              Fermer
            </button>
          </div>
        </div>
      ) : null}

      {publication?.genre === "confirmer" ? (
        <div className="eca-confirm" role="alert">
          <p>
            <strong>{TEXTES_PROPOSITION.rienNePartSeul}</strong> {TEXTES_PROPOSITION.gestePublierEffet}
          </p>
          {publication.remarques.map((r) => (
            <p key={r} className="eca-sous">
              {r}
            </p>
          ))}
          <div className="eca-barre">
            <button type="button" className="adm-btn" disabled={occupe !== null} onClick={() => void publier()}>
              {occupe === "publication" ? "Publication…" : "Confirmer"}
            </button>
            <button type="button" className="adm-btn adm-btn--ghost" disabled={occupe !== null} onClick={() => setPublication(null)}>
              Annuler
            </button>
          </div>
        </div>
      ) : null}

      {publication?.genre === "retour" ? (
        <div className="eca-confirm" role="alert">
          <p>
            <strong>{TEXTES_PROPOSITION.remettreEnBrouillon} ?</strong> Le client ne la voit plus.
          </p>
          <div className="eca-barre">
            <button type="button" className="adm-btn" disabled={occupe !== null} onClick={() => void remettreEnBrouillon()}>
              {occupe === "publication" ? "En cours…" : "Confirmer"}
            </button>
            <button type="button" className="adm-btn adm-btn--ghost" disabled={occupe !== null} onClick={() => setPublication(null)}>
              Annuler
            </button>
          </div>
        </div>
      ) : null}

      {bilan ? (
        <p className={bilan.ton === "ok" ? "eca-message eca-message--ok" : "eca-message eca-message--erreur"} role={bilan.ton === "ok" ? "status" : "alert"}>
          {bilan.texte}
        </p>
      ) : null}

      <span className="eca-carte-pied">{piedCarteAtelier(etat, etatEdition)}</span>

      {fenetre ? (
        <SelecteurPhotos
          titre="Choisir des photos"
          max={fenetre.genre === "couvertures" ? BORNES_PROPOSITION.couvertures : BORNES_PROPOSITION.photosParTemps}
          choisies={fenetre.genre === "couvertures" ? brouillon.couvertures : (brouillon.deroule.find((t) => t.cle === fenetre.cle)?.photos ?? [])}
          photos={photos}
          onRelire={onChargerPhotos}
          onFermer={() => setFenetre(null)}
          onTermine={(ids) => {
            const f = fenetre;
            setFenetre(null);
            modifier((c) => (f.genre === "couvertures" ? { ...c, couvertures: ids } : changerTemps(c, f.cle, { photos: ids })));
          }}
        />
      ) : null}
    </section>
  );
}
