"use client";

/* La langue de la page du participant (11/12/2026, `depotAnglais.ts`) : posée par le layout
   (cookie du téléphone, sinon sa langue), changée par le bouton FR / EN SANS recharger la page
   (un envoi en route continue). Le choix se garde un an sur ce téléphone (cookie lisible, il ne
   porte que « fr » ou « en »). Hors du fournisseur : français, la page d'avant. */

import { createContext, useContext, useState } from "react";
import { COOKIE_LANGUE_DEPOT, DUREE_COOKIE_LANGUE_S, type Langue } from "@/lib/collectif/depotAnglais";

const Contexte = createContext<{ langue: Langue; changer: (l: Langue) => void }>({ langue: "fr", changer: () => {} });

export function FournisseurLangue({ initiale, children }: { initiale: Langue; children: React.ReactNode }) {
  const [langue, setLangue] = useState<Langue>(initiale);
  const changer = (l: Langue) => {
    setLangue(l);
    try {
      document.cookie = `${COOKIE_LANGUE_DEPOT}=${l}; path=/; max-age=${DUREE_COOKIE_LANGUE_S}; samesite=lax`;
    } catch {
      /* rien de gardé : le choix vaut pour cette page */
    }
  };
  return <Contexte.Provider value={{ langue, changer }}>{children}</Contexte.Provider>;
}

/** Vrai quand la page parle anglais. */
export function useEn(): boolean {
  return useContext(Contexte).langue === "en";
}

/** Le petit choix de langue, en haut de la carte et de l'album : UN bouton qui montre l'AUTRE langue
    (« EN » sur la page en français) ; deux pastilles ne tenaient pas à côté de la marque à 375 px. */
export function ChoixLangue() {
  const { langue, changer } = useContext(Contexte);
  const autre: Langue = langue === "en" ? "fr" : "en";
  return (
    <button
      type="button"
      className="ec-dp-langue"
      lang={autre}
      aria-label={autre === "en" ? "English version" : "Version française"}
      onClick={() => changer(autre)}
    >
      {autre.toUpperCase()}
    </button>
  );
}
