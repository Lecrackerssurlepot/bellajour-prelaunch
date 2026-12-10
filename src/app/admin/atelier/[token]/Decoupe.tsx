"use client";

/**
 * DÉCOUPER UN PDF, À N'IMPORTE QUELLE ÉTAPE (10/12/2026, demande de Louis).
 *
 * La découpe de l'export Canva (doubles pages → pages simples, couverture →
 * feuille enveloppante) ne vivait que dans « Envoyer à l'impression », donc
 * qu'au bout du parcours. Ici, le même moteur (`preparerPdf.ts`, règle pure
 * `@/lib/atelier/decoupe`) sur n'importe quelle fiche, pour TÉLÉCHARGER le
 * résultat : montrer un magazine au client, le relire, le préparer en avance.
 *
 * Aucune écriture : rien en base, rien au coffre, rien chez l'imprimeur. Le
 * fichier reste dans le navigateur et repart en téléchargement. Le dépôt pour
 * l'impression reste l'affaire de « Envoyer à l'impression ».
 */
import { useEffect, useRef, useState } from "react";
import { preparerPdfImpression } from "./preparerPdf";
import type { Finition } from "@/lib/atelier/impression";

type Sorte = "book" | "cover";

const CADRES: Array<{ sorte: Sorte; label: string }> = [
  { sorte: "book", label: "Les pages (bloc intérieur)" },
  { sorte: "cover", label: "La couverture" },
];

type Etat =
  | { phase: "attente" }
  | { phase: "en_cours"; nom: string }
  | { phase: "pret"; nom: string; url: string; resume: string }
  | { phase: "deja"; resume: string }
  | { phase: "erreur"; message: string };

export default function Decoupe({
  nbPages,
  finition,
  titre,
}: {
  nbPages: number | null;
  finition: Finition | null;
  titre: string;
}) {
  const [etats, setEtats] = useState<Record<Sorte, Etat>>({
    book: { phase: "attente" },
    cover: { phase: "attente" },
  });
  /* La pagination du bloc découpé : elle donne le dos de la couverture
     découpée ensuite, comme au dépôt pour l'impression. */
  const [pagesBloc, setPagesBloc] = useState<number | null>(null);
  const inputs = useRef<Record<Sorte, HTMLInputElement | null>>({ book: null, cover: null });
  const urls = useRef<string[]>([]);

  useEffect(() => {
    const liste = urls.current;
    return () => liste.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const poser = (sorte: Sorte, e: Etat) => setEtats((s) => ({ ...s, [sorte]: e }));

  async function decouper(sorte: Sorte, file: File) {
    poser(sorte, { phase: "en_cours", nom: file.name });
    try {
      const prep = await preparerPdfImpression(await file.arrayBuffer(), sorte, nbPages, finition, pagesBloc);
      if ("refus" in prep) {
        poser(sorte, { phase: "erreur", message: prep.refus });
        return;
      }
      if (sorte === "book" && typeof prep.pages === "number") setPagesBloc(prep.pages);
      if (prep.inchange) {
        poser(sorte, { phase: "deja", resume: prep.resume });
        return;
      }
      const url = URL.createObjectURL(new Blob([prep.octets as BlobPart], { type: "application/pdf" }));
      urls.current.push(url);
      const base = titre.trim() || file.name.replace(/\.pdf$/i, "");
      const nom = `${base} - ${sorte === "book" ? "pages" : "couverture"}.pdf`;
      poser(sorte, { phase: "pret", nom, url, resume: prep.resume });
      /* Le téléchargement part de lui-même ; le lien reste pour le refaire. */
      const a = document.createElement("a");
      a.href = url;
      a.download = nom;
      a.click();
    } catch (err) {
      console.error("[admin/decoupe] découpe impossible", (err as Error)?.message ?? err);
      poser(sorte, { phase: "erreur", message: "La découpe a échoué. Réessaie avec l'export Canva en PDF." });
    }
  }

  return (
    <section className="ate-carte">
      <h2 className="ate-carte-titre">Découper un PDF</h2>
      <p className="ate-carte-sous">
        Dépose l&apos;export Canva en doubles pages : tu récupères les pages simples. Rien n&apos;est envoyé.
      </p>
      <div className="ate-slots">
        {CADRES.map(({ sorte, label }) => {
          const e = etats[sorte];
          return (
            <div key={sorte} className="ate-slot">
              <span className="ate-slot-label">{label}</span>
              <button
                type="button"
                className={e.phase === "pret" ? "ate-slot-zone ate-slot-zone--pleine" : "ate-slot-zone"}
                onClick={() => inputs.current[sorte]?.click()}
                disabled={e.phase === "en_cours"}
              >
                <span className="ate-slot-vide">
                  {e.phase === "en_cours" ? `${e.nom} : découpe…` : e.phase === "pret" ? e.nom : "Choisir le PDF"}
                </span>
              </button>
              <input
                ref={(el) => {
                  inputs.current[sorte] = el;
                }}
                type="file"
                accept="application/pdf"
                hidden
                onChange={(ev) => {
                  const f = ev.target.files?.[0];
                  if (f) void decouper(sorte, f);
                  ev.target.value = "";
                }}
              />
              {e.phase === "pret" ? (
                <>
                  <a className="ate-slot-lien" href={e.url} download={e.nom}>
                    Télécharger à nouveau ↓
                  </a>
                  <span className="ate-champ-aide">{e.resume}</span>
                </>
              ) : null}
              {e.phase === "deja" ? <span className="ate-champ-aide">Déjà en pages simples. {e.resume}</span> : null}
              {e.phase === "erreur" ? <span className="ate-erreur">{e.message}</span> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
