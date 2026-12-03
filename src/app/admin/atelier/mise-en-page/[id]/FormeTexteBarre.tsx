"use client";

import { planDuTexte, type CadreTexte, type ReglageFormeTexte } from "@/lib/mise-en-page/editeur";
import { dispositionDe, type ContourTexte } from "@/lib/mise-en-page/magazine";
import {
  BORNES_FORME, PAS_BARRE, contenuForme, echellesDe, facettesCatalogue, normaliserForme, type FormeDuTexte,
} from "@/lib/mise-en-page/formeTexte";
import { contexteDuTexte, dispositionsPour, reglageDeDisposition, type DispositionTexte } from "@/lib/mise-en-page/dispositionsTexte";
import type { CouleurLibre } from "@/lib/mise-en-page/couleursLibres";
import { cls, fermerTexteDom, useEd } from "./contexte";

/**
 * LA FORME D'UN TEXTE à l'écran (02/12) : sous le texte sélectionné, sur place, comme le volet « Habiller » de la photo. Deux gestes :
 * - « Dispositions » : les dispositions qui conviennent à CE texte dans CETTE page (`dispositionsPour`), en vignettes ; un clic applique,
 *   « Suivante » passe à la suivante, « Revenir » rend l'origine (forme, contour et plan d'avant la première) ;
 * - « Déformer » : largeur, hauteur, approche, interligne, biais (et le vertical montant ou descendant), casse, lettres empilées, alignement,
 *   calage, police du catalogue. Chaque clic est UNE entrée d'historique (`formerTexte`) ; tout reste modifiable à la main après une disposition.
 * L'état de séance (volet ouvert, origine, rang) vit dans `TexteVue` (Scene.tsx), qui survit à la fermeture de la saisie.
 */

/** Ce que la barre retient pendant la séance : le volet ouvert, l'origine (avant la première disposition) et la disposition posée. */
export type SeanceForme = { volet: "dispositions" | "deformer" | null; origine: { forme: FormeDuTexte | null; contour: ContourTexte | null; plan: "devant" | "derriere" | null } | null; rang: number | null };
export const SEANCE_VIDE: SeanceForme = { volet: null, origine: null, rang: null };

const MOT_NIVEAU = { sobre: "Sobre", editorial: "Éditorial", artistique: "Artistique", "tres-crea": "Très créa" } as const;

/** Une vignette : le début du texte, avec la forme de la disposition (échelles, biais, approche, casse, empilé, contour, plan). */
function Vignette({ d, mot, police, couleur }: { d: DispositionTexte; mot: string; police: string | null; couleur: string }) {
  const f = d.forme;
  const { sx, sy } = echellesDe(f);
  const texte = contenuForme(mot, f, false);
  const st: React.CSSProperties = {
    fontFamily: police ? `var(${police}), var(--m-police-texte-famille)` : undefined, color: d.contour?.reserve ? "transparent" : couleur,
    letterSpacing: f?.approche ? `${f.approche / 1000}em` : undefined, lineHeight: f?.interligne ? f.interligne / 100 : 1.05,
    transform: `rotate(${f?.biais ?? 0}deg) scale(${sx}, ${sy})`, textAlign: f?.aligne === "droite" ? "right" : f?.aligne === "centre" ? "center" : "left",
    WebkitTextStroke: d.contour ? `${d.contour.reserve ? 0.8 : 0.5}px ${couleur === "#ffffff" ? "#1d2430" : d.contour.reserve ? couleur : "#ffffff"}` : undefined,
    fontSize: f?.empile ? 7 : 12, whiteSpace: "pre",
  };
  return (
    <span className={cls("ed-tforme-vig-scene", d.plan && `ed-tforme-vig-scene--${d.plan}`)}>
      {d.plan ? <i aria-hidden="true" /> : null}
      <b style={st}>{texte}</b>
    </span>
  );
}

export function FormeTexteBarre({ f, seance, setSeance }: { f: CadreTexte; seance: SeanceForme; setSeance: (s: SeanceForme) => void }) {
  const { etat, envoyer, lectureSeule: ro } = useEd();
  if (ro) return null;
  const pl = etat.magazine.planches.find((x) => x.id === f.ref.plancheId);
  const d = pl ? dispositionDe(pl, f.ref.cible) : null;
  const affiche = (f.vide || !f.contenu ? f.parDefaut ?? "" : f.contenu) || "Titre";
  const ctx = d ? contexteDuTexte(d, f.ref.cible, f.ref.index, affiche) : null;
  const liste = ctx ? dispositionsPour(ctx) : [];
  const forme = f.forme;
  const couleurTexte: CouleurLibre = f.teinte ?? (f.blanc ? "papier" : "encre");
  const clair = couleurTexte === "papier" || couleurTexte === "aplatClair" || f.blanc;
  /* un réglage ferme la saisie (ce qui est tapé s'inscrit d'abord), comme la barre du texte et le contour */
  const envoyerForme = (reglage: ReglageFormeTexte, libelle: string) => {
    if (document.querySelector(".ed-txt--edit")) fermerTexteDom(envoyer);
    envoyer({ type: "formerTexte", ref: f.ref, reglage, libelle });
  };
  const changer = (patch: Partial<FormeDuTexte>, libelle: string) => {
    const n = normaliserForme({ ...(forme ?? {}), ...patch });
    envoyerForme({ forme: n }, libelle);
  };
  const appliquer = (i: number) => {
    const dsp = liste[i];
    if (!dsp) return;
    const origine = seance.origine ?? { forme: f.forme, contour: f.contour, plan: planDuTexte(etat.magazine, f.ref) };
    envoyerForme(reglageDeDisposition(dsp, couleurTexte, clair), dsp.nom);
    setSeance({ ...seance, origine, rang: i });
  };
  const revenir = () => {
    const o = seance.origine;
    if (!o) return;
    envoyerForme({ forme: o.forme, contour: o.contour, ...(o.plan ? { plan: o.plan } : {}) }, "Revenir au texte d'origine");
    setSeance({ ...seance, origine: null, rang: null });
  };
  const garder = (e: React.PointerEvent) => {
    e.stopPropagation();
    const tag = (e.target as HTMLElement).tagName;
    if (tag !== "SELECT" && tag !== "OPTION") e.preventDefault();
  };
  const { sx, sy } = echellesDe(forme);
  const val = { x: Math.round(sx * 100), y: Math.round(sy * 100), a: forme?.approche ?? 0, il: forme?.interligne ?? null, b: forme?.biais ?? 0 };
  const pas = (cle: "echelleX" | "echelleY" | "approche" | "interligne" | "biais", actuel: number, sens: 1 | -1, libelle: string) => {
    const p = cle === "echelleX" || cle === "echelleY" ? PAS_BARRE.echelle : PAS_BARRE[cle];
    changer({ [cle]: actuel + sens * p }, libelle);
  };
  const ligne = (mot: string, valeur: string, moins: () => void, plus: () => void, finMin: boolean, finMax: boolean) => (
    <span className="ed-hab-ligne ed-tforme-ligne" role="group" aria-label={mot}>
      <em>{mot}</em>
      <button type="button" aria-label={`${mot} moins`} disabled={finMin} onClick={moins}>−</button>
      <output>{valeur}</output>
      <button type="button" aria-label={`${mot} plus`} disabled={finMax} onClick={plus}>+</button>
    </span>
  );
  const valPolice = f.police ? `${f.police.id}|${f.police.graisse}` : "";
  const B = BORNES_FORME;
  return (
    <div className="ed-tforme" role="group" aria-label="Forme du texte" onPointerDown={garder} onClick={(e) => e.stopPropagation()}>
      <span className="ed-hab-ligne">
        <button type="button" aria-pressed={seance.volet === "dispositions"} onClick={() => setSeance({ ...seance, volet: seance.volet === "dispositions" ? null : "dispositions" })}>Dispositions</button>
        <button type="button" aria-pressed={seance.volet === "deformer"} onClick={() => setSeance({ ...seance, volet: seance.volet === "deformer" ? null : "deformer" })}>Déformer</button>
        {forme || f.police ? <button type="button" onClick={() => envoyerForme({ forme: null, police: null }, "Texte droit")}>Texte droit</button> : null}
      </span>
      {seance.volet === "dispositions" ? (
        <>
          <span className="ed-tforme-vignettes" role="listbox" aria-label="Dispositions proposées">
            {liste.map((dsp, i) => (
              <button key={dsp.id} type="button" role="option" aria-selected={seance.rang === i} className="ed-tforme-vig" title={`${dsp.nom} · ${MOT_NIVEAU[dsp.niveau]}`} onClick={() => appliquer(i)}>
                <Vignette d={dsp} mot={[...affiche].slice(0, 9).join("")} police={f.style?.police.variable ?? null} couleur={clair ? "#ffffff" : "#1d2430"} />
                <small>{dsp.nom}</small>
              </button>
            ))}
            {!liste.length ? <em>Aucune pour ce texte</em> : null}
          </span>
          <span className="ed-hab-ligne">
            <button type="button" disabled={!liste.length} onClick={() => appliquer(seance.rang === null ? 0 : (seance.rang + 1) % liste.length)}>Suivante</button>
            <button type="button" disabled={!seance.origine} onClick={revenir}>Revenir</button>
          </span>
        </>
      ) : null}
      {seance.volet === "deformer" ? (
        <span className="ed-tforme-volet">
          {ligne("Largeur", `${val.x} %`, () => pas("echelleX", val.x, -1, "Texte plus étroit"), () => pas("echelleX", val.x, 1, "Texte plus large"), val.x <= B.echelleX.min, val.x >= B.echelleX.max)}
          {ligne("Hauteur", `${val.y} %`, () => pas("echelleY", val.y, -1, "Texte moins haut"), () => pas("echelleY", val.y, 1, "Texte plus haut"), val.y <= B.echelleY.min, val.y >= B.echelleY.max)}
          {ligne("Approche", `${val.a}`, () => pas("approche", val.a, -1, "Lettres plus serrées"), () => pas("approche", val.a, 1, "Lettres plus espacées"), val.a <= B.approche.min, val.a >= B.approche.max)}
          {ligne("Interligne", val.il === null ? "auto" : `${val.il} %`, () => pas("interligne", val.il ?? (f.style ? 120 : 115), -1, "Interligne plus serré"), () => pas("interligne", val.il ?? (f.style ? 120 : 115), 1, "Interligne plus ouvert"), (val.il ?? 999) <= B.interligne.min, (val.il ?? 0) >= B.interligne.max)}
          {ligne("Biais", `${val.b}°`, () => pas("biais", val.b, -1, "Texte en biais"), () => pas("biais", val.b, 1, "Texte en biais"), val.b <= B.biais.min, val.b >= B.biais.max)}
          <span className="ed-hab-ligne" role="group" aria-label="Sens">
            <em>Sens</em>
            <button type="button" aria-pressed={val.b === 0} onClick={() => changer({ biais: 0 }, "Texte horizontal")}>Horizontal</button>
            <button type="button" aria-pressed={val.b === -90} onClick={() => changer({ biais: -90 }, "Vertical montant")}>Montant</button>
            <button type="button" aria-pressed={val.b === 90} onClick={() => changer({ biais: 90 }, "Vertical descendant")}>Descendant</button>
          </span>
          <span className="ed-hab-ligne" role="group" aria-label="Casse">
            <em>Casse</em>
            <button type="button" aria-pressed={!forme?.casse} onClick={() => changer({ casse: undefined }, "Casse d'origine")}>Aa</button>
            <button type="button" aria-pressed={forme?.casse === "capitales"} onClick={() => changer({ casse: "capitales" }, "Capitales")}>CAPITALES</button>
            <button type="button" aria-pressed={forme?.casse === "minuscules"} onClick={() => changer({ casse: "minuscules" }, "Bas de casse")}>minuscules</button>
            <button type="button" aria-pressed={!!forme?.empile} onClick={() => changer({ empile: forme?.empile ? undefined : true }, "Lettres empilées")}>Empiler</button>
          </span>
          <span className="ed-hab-ligne" role="group" aria-label="Aligner">
            <em>Aligner</em>
            {(["gauche", "centre", "droite"] as const).map((a) => (
              <button key={a} type="button" aria-pressed={(forme?.aligne ?? "gauche") === a} onClick={() => changer({ aligne: a === "gauche" ? undefined : a }, "Alignement")}>{a === "gauche" ? "Gauche" : a === "centre" ? "Centre" : "Droite"}</button>
            ))}
          </span>
          <span className="ed-hab-ligne" role="group" aria-label="Caler">
            <em>Caler</em>
            {(["haut", "milieu", "bas"] as const).map((c) => (
              <button key={c} type="button" aria-pressed={(forme?.calage ?? "haut") === c} onClick={() => changer({ calage: c === "haut" ? undefined : c }, "Calage")}>{c === "haut" ? "Haut" : c === "milieu" ? "Milieu" : "Bas"}</button>
            ))}
          </span>
          <span className="ed-hab-ligne" role="group" aria-label="Police">
            <em>Police</em>
            <select value={valPolice} aria-label="Police du texte"
              onChange={(e) => { const [id, g] = e.currentTarget.value.split("|"); envoyerForme({ police: id ? { id, graisse: Number(g) } : null }, "Police du texte"); }}>
              <option value="">{f.style ? "Police du style" : "Police d'origine"}</option>
              {facettesCatalogue().map((p) => <option key={`${p.id}|${p.graisse}`} value={`${p.id}|${p.graisse}`}>{p.nom}</option>)}
            </select>
          </span>
        </span>
      ) : null}
    </div>
  );
}
