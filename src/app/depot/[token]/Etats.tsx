"use client";

/* Les pages d'état du lien de dépôt (planche 9 du 20/10, T-196) : la même
   carte de verre que le dépôt, l'en-tête de l'édition et du lien, puis ce qui
   se passe.
   - 9B « Le dépôt n'est pas encore ouvert » : la phrase vient de
     `phrasesPasEncoreOuvert` (ouverture.ts), l'heure de Paris.
   - 9C « La collecte est terminée » : la date de clôture, le merci, et ce qui
     est arrivé de CE téléphone (son prénom seulement) ; l'album reste lisible
     (« Revoir l'album »), rien ne s'y ajoute ni ne s'y supprime.
   - le plafond par personne non réglé (T-195) : la page serveur passe ses
     phrases dans `CarteEtat`.
   (9A, le lien mort, est `LienMort.tsx` : il ne nomme pas l'édition.) */

import { useState } from "react";
import { phrasesPasEncoreOuvert, quandOuvre } from "@/lib/collectif/ouverture";
import { initiales } from "@/lib/collectif/depotParticipant";
import { PHRASES_PLAFOND_NON_REGLE_EN, phrasesPasEncoreOuvertEn } from "@/lib/collectif/depotAnglais";
import Album, { type Tete } from "./Album";
import { IcoCadenas, IcoHorloge } from "./icones";
import { ChoixLangue, useEn } from "./Langue";

/** Le haut de la carte : la marque, « Audencia t'invite · Bateau 1 », le nom de l'événement.
    `haut` (28/10) : un geste de retour, tout en haut, À LA PLACE de la marque (un retour d'application). */
export function TeteCarte({ tete, haut, sansSurtitre }: { tete: Tete; haut?: React.ReactNode; /** 11/12 : la carte de dépôt ne dit plus « X vous invite · lien » (le titre suffit). */ sansSurtitre?: boolean }) {
  const en = useEn();
  return (
    <>
      {/* 11/12 : le choix FR / EN à droite de la marque (ou du retour). */}
      <div className="ec-dp-tete-haut">
        {haut ?? (
          <p className="ec-dp-marque">
            Bellajour <span>{en ? "Group magazine" : "Édition collective"}</span>
          </p>
        )}
        <ChoixLangue />
      </div>
      {sansSurtitre ? null : (
        <p className="ec-dp-surtitre">
          {tete.organisation} {en ? "invites you" : tete.tu ? "t’invite" : "vous invite"}
          {tete.lien ? ` · ${tete.lien}` : ""}
        </p>
      )}
      <h1 className="ec-dp-titre">{tete.evenement}</h1>
    </>
  );
}

export function CarteEtat({ tete, children }: { tete: Tete; children: React.ReactNode }) {
  return (
    <div className="ec-dp-etat">
      <div className="ec-dp-in">
        <TeteCarte tete={tete} />
        {children}
      </div>
    </div>
  );
}

/** 9B : le jour et l'heure d'ouverture (`ouverture_le`), et que le lien restera le même. */
export function EtatPasOuvert({ tete, ouvertureLe, registre }: { tete: Tete; ouvertureLe: string | null; registre: string }) {
  const en = useEn();
  const ph = phrasesPasEncoreOuvert(ouvertureLe, registre);
  /* 11/12 : en anglais, les mêmes trois phrases (`depotAnglais.ts`) ; `mis`, le moment à mettre en gras. */
  const phEn = en ? phrasesPasEncoreOuvertEn(ouvertureLe) : null;
  const dit = phEn ?? ph;
  const quand = phEn ? phEn.mis : quandOuvre(ouvertureLe);
  const i = quand ? dit.quand.indexOf(quand) : -1;
  return (
    <CarteEtat tete={tete}>
      <span className="ec-dp-etat-ico" aria-hidden="true">
        <IcoHorloge taille={22} />
      </span>
      <h2 className="ec-dp-etat-titre">{dit.titre}</h2>
      <p className="ec-dp-texte">
        {i >= 0 ? (
          <>
            {dit.quand.slice(0, i)}
            <b>{quand}</b>
            {dit.quand.slice(i + quand.length)}
          </>
        ) : (
          dit.quand
        )}
      </p>
      <p className="ec-dp-note">{dit.garder}</p>
    </CarteEtat>
  );
}

/** Le plafond par personne n'est pas réglé (T-195) : les deux phrases, dans la langue de la page. */
export function EtatPlafondNonRegle({ tete, phrases: phrasesFr }: { tete: Tete; phrases: readonly string[] }) {
  const phrases = useEn() ? PHRASES_PLAFOND_NON_REGLE_EN : phrasesFr;
  return (
    <CarteEtat tete={tete}>
      <div className="ec-dp-ferme">
        {phrases.map((t) => (
          <p key={t} className="ec-dp-texte">
            {t}
          </p>
        ))}
      </div>
    </CarteEtat>
  );
}

/** 9C : la collecte est close. */
export function CollecteTerminee({
  token,
  p,
  tete,
  fermeLe,
  fermeLeEn,
  recu,
}: {
  token: string;
  p: string | null;
  tete: Tete;
  /** « 15 novembre », ou vide si la date n'est pas connue. */
  fermeLe: string;
  /** La même date en anglais (« November 15 »). */
  fermeLeEn: string;
  /** Ce qui est arrivé de ce téléphone : son prénom (jamais son nom de famille) et ses photos. */
  recu: { prenom: string | null; photos: number } | null;
}) {
  const [album, setAlbum] = useState(false);
  const en = useEn();
  const tu = tete.tu;
  if (album) {
    return (
      <Album
        token={token}
        p={p}
        tete={tete}
        qui={null}
        personnes={false}
        moteur={null}
        place={undefined}
        ongletInitial="album"
        accueil={null}
        lectureSeule
        retour={() => setAlbum(false)}
      />
    );
  }
  const n = recu?.photos ?? 0;
  return (
    <CarteEtat tete={tete}>
      <span className="ec-dp-etat-ico" aria-hidden="true">
        <IcoCadenas taille={22} />
      </span>
      <h2 className="ec-dp-etat-titre">{en ? "Uploads are closed" : "La collecte est terminée"}</h2>
      <p className="ec-dp-texte">
        {en ? `${fermeLeEn ? `Closed on ${fermeLeEn}.` : "Uploads closed."} Thank you!` : `${fermeLe ? `Fermé le ${fermeLe}.` : "Dépôt fermé."} Merci !`}
      </p>
      {recu && n > 0 ? (
        <div className="ec-dp-reconnu">
          <span className="ec-dp-reconnu-ini" aria-hidden="true">
            {initiales(recu.prenom)}
          </span>
          <span>
            <b>
              {en
                ? n > 1
                  ? `Your ${n} photos arrived safely`
                  : "Your photo arrived safely"
                : n > 1
                ? tu
                  ? `Tes ${n} photos sont bien arrivées`
                  : `Vos ${n} photos sont bien arrivées`
                : tu
                  ? "Ta photo est bien arrivée"
                  : "Votre photo est bien arrivée"}
            </b>
            <span>{[recu.prenom, tete.lien].filter(Boolean).join(" · ") || (en ? "From this device" : "Depuis cet appareil")}</span>
          </span>
        </div>
      ) : null}
      <button type="button" className="ec-dp-bouton ec-dp-bouton--clair" onClick={() => setAlbum(true)}>
        {en ? "See the album" : "Revoir l’album"}
      </button>
    </CarteEtat>
  );
}
