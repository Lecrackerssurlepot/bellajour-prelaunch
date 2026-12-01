"use client";

/* Les cartes « Proposition de style » de la fiche, une par magazine (lot 2, tranche 3, 01/12), dans
   l'onglet « Magazines et briefs », sous « Les goûts du client ».

   Ce composant lit `GET /api/admin/collectif/editions/[id]/proposition-style?catalogue=1` AU MONTAGE
   (l'onglet n'est monté qu'à sa première visite) : les magazines avec leur proposition, et le catalogue
   des palettes et des typographies. Les PHOTOS de l'édition (jusqu'à deux mille vignettes) ne se lisent
   qu'à la première ouverture d'un sélecteur, et se gardent pour les suivants.

   Sans la table (migration 20261202), la route répond `absente: true` : les cartes s'affichent éteintes
   et disent « Mise à jour en attente », sans planter. Chaque carte tient son brouillon à l'écran ; ce
   composant ne remplace JAMAIS l'objet d'une carte qu'il n'a pas relu (l'identité d'une carte qui n'a pas
   changé est gardée), pour qu'un enregistrement dans l'une n'écrase pas le brouillon de l'autre. */

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReponsePhotosEditionMep } from "@/app/admin/atelier/mise-en-page/typesPhotos";
import CarteProposition, { BASE_PAS_A_JOUR } from "./CarteProposition";
import type { PhotosEtat } from "./SelecteurPhotos";
import type { ReponseProposition, StyleCatalogue } from "./propositionEdition";
import { TEXTES_PROPOSITION } from "@/lib/collectif/propositionStyle";
import "../proposition.css";

type Etat = { genre: "chargement" } | { genre: "ok"; rep: ReponseProposition } | { genre: "erreur"; texte: string };

export default function PropositionsStyle({ id, paginationPrevue }: { id: string; paginationPrevue: number | null }) {
  const [etat, setEtat] = useState<Etat>({ genre: "chargement" });
  const [catalogue, setCatalogue] = useState<StyleCatalogue[]>([]);
  const [photos, setPhotos] = useState<PhotosEtat>({ genre: "rien" });
  const adresse = `/api/admin/collectif/editions/${id}/proposition-style`;
  /* La dernière réponse lue, pour garder l'identité des cartes qui n'ont pas bougé. */
  const derniere = useRef<ReponseProposition | null>(null);

  const lire = useCallback(
    async (avecCatalogue: boolean): Promise<ReponseProposition | null> => {
      try {
        const rep = await fetch(avecCatalogue ? `${adresse}?catalogue=1` : adresse, { cache: "no-store" });
        const json = (await rep.json().catch(() => null)) as (Partial<ReponseProposition> & { error?: string }) | null;
        if (rep.status === 503) {
          setEtat({ genre: "erreur", texte: BASE_PAS_A_JOUR });
          return null;
        }
        if (!rep.ok || !json || json.ok !== true || !Array.isArray(json.magazines)) {
          setEtat({ genre: "erreur", texte: `Les propositions n'ont pas pu se lire (erreur ${rep.status}).` });
          return null;
        }
        const nouvelle = json as ReponseProposition;
        /* Une carte relue à l'identique garde son objet (son brouillon à l'écran n'est pas touché). */
        const avant = derniere.current;
        const magazines = nouvelle.magazines.map((m) => {
          const ancien = avant?.magazines.find((x) => x.magazine_id === m.magazine_id);
          return ancien && JSON.stringify(ancien) === JSON.stringify(m) ? ancien : m;
        });
        const rep2: ReponseProposition = { ...nouvelle, magazines };
        derniere.current = rep2;
        if (nouvelle.catalogue) setCatalogue(nouvelle.catalogue);
        setEtat({ genre: "ok", rep: rep2 });
        return rep2;
      } catch {
        setEtat({ genre: "erreur", texte: "Le réseau n'a pas répondu : les propositions ne se sont pas lues." });
        return null;
      }
    },
    [adresse]
  );

  /* Une seule lecture au montage (le mode strict rejoue l'effet : la réponse de la première suffit). */
  const demarree = useRef(false);
  useEffect(() => {
    if (demarree.current) return;
    demarree.current = true;
    /* La lecture ne pose son état qu'APRÈS la réponse du réseau (jamais en synchrone) : la règle ne le voit pas à travers `await`. */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void lire(true);
  }, [lire]);

  /* Les photos : une fois lues, gardées ; une lecture ratée peut se rejouer. */
  const enCours = useRef(false);
  const chargerPhotos = useCallback(async () => {
    if (enCours.current) return;
    enCours.current = true;
    setPhotos((p) => (p.genre === "ok" ? p : { genre: "chargement" }));
    try {
      const rep = await fetch(`/api/admin/collectif/editions/${id}/mise-en-page/photos`, { cache: "no-store" });
      const json = (await rep.json().catch(() => null)) as (Partial<ReponsePhotosEditionMep> & { message?: string }) | null;
      if (!rep.ok || !json || !Array.isArray(json.photos)) {
        enCours.current = false;
        setPhotos({ genre: "erreur", texte: rep.status === 410 && json?.message ? json.message : `Les photos n'ont pas pu se lire (erreur ${rep.status}).` });
        return;
      }
      setPhotos({ genre: "ok", photos: json.photos });
    } catch {
      enCours.current = false;
      setPhotos({ genre: "erreur", texte: "Le réseau n'a pas répondu : les photos ne se sont pas lues." });
    }
  }, [id]);

  if (etat.genre === "chargement") {
    return (
      <section className="eca-carte eca-prop" aria-busy="true">
        <span className="eca-carte-tete">
          <h2 className="eca-carte-titre">{TEXTES_PROPOSITION.carteTitre}</h2>
        </span>
        <p className="eca-vide">Lecture des propositions…</p>
      </section>
    );
  }

  if (etat.genre === "erreur") {
    return (
      <section className="eca-carte eca-prop eca-prop--eteinte">
        <span className="eca-carte-tete">
          <h2 className="eca-carte-titre">{TEXTES_PROPOSITION.carteTitre}</h2>
        </span>
        <p className="eca-message eca-message--erreur" role="alert">
          {etat.texte}{" "}
          <button type="button" className="eca-lien-texte" onClick={() => void lire(true)}>
            Réessayer
          </button>
        </p>
      </section>
    );
  }

  const { rep } = etat;
  /* La table n'existe pas encore : une carte éteinte par magazine, avec la phrase de la mise à jour. */
  if (rep.absente) {
    return (
      <>
        {rep.magazines.map((m) => (
          <section key={m.magazine_id} className="eca-carte eca-prop eca-prop--eteinte">
            <span className="eca-carte-tete">
              <h2 className="eca-carte-titre">
                {TEXTES_PROPOSITION.carteTitre}
                <span className="eca-prop-mag">
                  {" "}
                  · Magazine {m.rang} · {m.nom}
                </span>
              </h2>
            </span>
            <p className="eca-bandeau" role="note">
              <span className="eca-point" aria-hidden="true" />
              <span>{BASE_PAS_A_JOUR}</span>
            </p>
          </section>
        ))}
      </>
    );
  }

  return (
    <>
      {rep.magazines.map((m) => (
        <CarteProposition
          key={m.magazine_id}
          id={id}
          mag={m}
          etatEdition={rep.etatEdition}
          momentDePublier={rep.momentDePublier}
          catalogue={catalogue}
          paginationPrevue={paginationPrevue}
          photos={photos}
          onChargerPhotos={() => void chargerPhotos()}
          onRecharger={async () => {
            const r = await lire(false);
            return r?.magazines.find((x) => x.magazine_id === m.magazine_id) ?? null;
          }}
        />
      ))}
    </>
  );
}
