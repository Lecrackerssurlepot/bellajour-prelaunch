"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { zipSync } from "fflate";
import { avecLieuxParDefaut } from "@/lib/mise-en-page/editeur/lieuxTextes";
import { pagesDe } from "@/lib/mise-en-page/editeur/operations";
import { gabaritCouverture, type Couverture } from "@/lib/mise-en-page/couverture";
import { planPdf, planPdfCouverture, type PagePdf } from "@/lib/mise-en-page/pdf";
import type { Magazine } from "@/lib/mise-en-page/magazine";
import type { Projet } from "@/lib/mise-en-page/editeur";
import type { CatalogueCharge, SourceCatalogue } from "./chargerCatalogue";
import { cls, pluriel, useEd } from "./contexte";
import { dosDeLEtat } from "./dosCouverture";
import {
  MAX_COUVERTURES_APERCU, MAX_DOUBLES_APERCU, couverturesDeLApercu, doublesDeLApercu, doublesPreCochees, nomFichierApercu, verdictPages,
} from "./apercuPur";
import { pagesDePdfEnJpeg, rendreApercu, type ImageRendue } from "./rendreApercu";
import { televerserImage, verifierCoteClient } from "./envoyerApercu";
import { LARGEUR_IMAGE_PX } from "./apercuPur";

/* Le volet « Aperçu client » de la feuille Exporter (01/12/2026). Deux sources par emplacement : l'éditeur (rendu du PDF, image vraie) ou un
   fichier déposé (image, ou PDF dont l'atelier choisit les pages : le secours Canva). « Voir côté client » = la VÉRIFICATION seule
   (`envoyerApercu.ts`) : rien n'est publié, aucun mail. Le vrai envoi reste le clic du panneau de l'atelier. */

type Genre = "couverture" | "double";
type Rendu = { sig: string; etat: "cours" | "ok" | "erreur"; image?: ImageRendue; url?: string; message?: string };
type Fichier = { id: string; genre: Genre; libelle: string; image: ImageRendue; url: string; nom: string };
type Ligne = { id: string; genre: Genre; libelle: string; origine: "Éditeur" | "Fichier"; rendu: Rendu | null };
type Voir = { etat: "repos" } | { etat: "cours"; etape: string } | { etat: "ok"; adresse: string; action: string } | { etat: "erreur"; message: string };
type Choix = { nom: string; octets: Uint8Array; nbPages: number; vignettes: { numero: number; url: string }[]; genre: Genre; choisies: number[] };

const empreinte = (s: string): string => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const octetsDe = async (b: Blob): Promise<Uint8Array> => new Uint8Array(await b.arrayBuffer());
const extDe = (b: Blob): string => (b.type === "image/png" ? "png" : b.type === "image/webp" ? "webp" : "jpg");

export function ApercuVolet({ catalogue, source, projet, suite }: { catalogue: CatalogueCharge; source: SourceCatalogue; projet: Projet; suite: { href: string; mot: string } }) {
  const { etat } = useEd();
  const m = etat.magazine;
  const token = projet.source === "particulier" && source.type === "dossier" ? source.token : null;
  const dosC = dosDeLEtat({ projet, magazine: m });

  const candidatesC = useMemo(() => couverturesDeLApercu(m, projet.dossier?.modeleCouverture, (c: Couverture) => gabaritCouverture(c.templateId)?.nom ?? "Couverture"), [m, projet.dossier?.modeleCouverture]);
  const candidatesD = useMemo(() => doublesDeLApercu(m), [m]);

  /* Les pages à rendre : une page de PDF par cible, calculée comme à l'export (lieux par défaut compris). */
  const plans = useMemo(() => {
    const parId = new Map(catalogue.photos.map((p) => [p.id, p]));
    const pages = planPdf(avecLieuxParDefaut(m, parId));
    const sortie = new Map<string, { page: PagePdf; sig: string }>();
    for (const d of candidatesD) { const page = pages[d.index]; if (page) sortie.set(`e:${d.cle}`, { page, sig: empreinte(JSON.stringify(page)) }); }
    if (dosC.dos !== null) {
      for (const c of candidatesC) {
        const { couverturesProposees: _p, ...sans } = m;
        void _p;
        const mc: Magazine = avecLieuxParDefaut({ ...sans, couverture: c.couverture }, parId);
        if (!mc.couverture) continue;
        const page = planPdfCouverture(mc.couverture, dosC.dos, mc.style);
        sortie.set(`e:${c.cle}`, { page, sig: empreinte(JSON.stringify(page)) });
      }
    }
    return sortie;
  }, [m, catalogue.photos, candidatesC, candidatesD, dosC.dos]);

  const [fichiers, setFichiers] = useState<Fichier[]>([]);
  const [ordre, setOrdre] = useState<{ couverture: string[]; double: string[] }>(() => ({
    couverture: candidatesC.map((c) => `e:${c.cle}`), double: candidatesD.map((d) => `e:${d.cle}`),
  }));
  const [coches, setCoches] = useState<Set<string>>(() => new Set([...candidatesC.map((c) => `e:${c.cle}`), ...doublesPreCochees(candidatesD).map((k) => `e:${k}`)]));
  const [rendus, setRendus] = useState<Record<string, Rendu>>({});
  const faits = useRef(new Map<string, string>());
  const [essai, setEssai] = useState(0);
  const [aLaMain, setALaMain] = useState(false);
  const [pagesMain, setPagesMain] = useState("");
  const [voir, setVoir] = useState<Voir>({ etat: "repos" });
  const [choix, setChoix] = useState<Choix | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const cles = useRef(new Map<string, string>());
  const entree = { couverture: useRef<HTMLInputElement>(null), double: useRef<HTMLInputElement>(null) };

  /* Le rendu des cases cochées qui viennent de l'éditeur, une à la fois (la mémoire d'un navigateur n'en tient pas dix). */
  const besoins = useMemo(() => [...plans.entries()].filter(([id]) => coches.has(id)), [plans, coches]);
  useEffect(() => {
    let annule = false;
    void (async () => {
      for (const [id, b] of besoins) {
        if (annule) return;
        if (faits.current.get(id) === b.sig) continue;
        faits.current.set(id, b.sig);
        setRendus((r) => ({ ...r, [id]: { sig: b.sig, etat: "cours" } }));
        const res = await rendreApercu({ page: b.page, catalogue, source, titre: projet.nom });
        if (res.ok) {
          const url = URL.createObjectURL(res.image.blob);
          setRendus((r) => (r[id]?.sig === b.sig ? { ...r, [id]: { sig: b.sig, etat: "ok", image: res.image, url } } : r));
        } else {
          faits.current.delete(id);
          setRendus((r) => (r[id]?.sig === b.sig ? { ...r, [id]: { sig: b.sig, etat: "erreur", message: res.message } } : r));
        }
      }
    })();
    return () => { annule = true; };
  }, [besoins, catalogue, source, projet.nom, essai]);

  /* les adresses d'images se libèrent à la fermeture du volet */
  const aLiberer = useRef<{ rendus: Record<string, Rendu>; fichiers: Fichier[] }>({ rendus: {}, fichiers: [] });
  useEffect(() => { aLiberer.current = { rendus, fichiers }; });
  useEffect(() => () => {
    for (const r of Object.values(aLiberer.current.rendus)) if (r.url) URL.revokeObjectURL(r.url);
    for (const f of aLiberer.current.fichiers) URL.revokeObjectURL(f.url);
  }, []);

  const libelleDe = (id: string): string => {
    if (id.startsWith("f:")) return fichiers.find((f) => f.id === id)?.libelle ?? "Fichier";
    const c = candidatesC.find((x) => `e:${x.cle}` === id);
    if (c) return `${c.duClient ? "Choix du client" : c.active ? "Active" : "Proposée"} · ${c.nom}`;
    return candidatesD.find((x) => `e:${x.cle}` === id)?.libelle ?? "Double";
  };
  const ligne = (genre: Genre, id: string): Ligne => {
    if (id.startsWith("f:")) {
      const f = fichiers.find((x) => x.id === id);
      return { id, genre, libelle: libelleDe(id), origine: "Fichier", rendu: f ? { sig: id, etat: "ok", image: f.image, url: f.url } : null };
    }
    const r = rendus[id];
    const sig = plans.get(id)?.sig;
    return { id, genre, libelle: libelleDe(id), origine: "Éditeur", rendu: r && r.sig === sig ? r : null };
  };
  const lignesC = ordre.couverture.map((id) => ligne("couverture", id));
  const lignesD = ordre.double.map((id) => ligne("double", id));
  const choisiesC = lignesC.filter((l) => coches.has(l.id));
  const choisiesD = lignesD.filter((l) => coches.has(l.id));
  const pretes = [...choisiesC, ...choisiesD].every((l) => l.rendu?.etat === "ok");
  const rendant = [...choisiesC, ...choisiesD].some((l) => l.rendu?.etat !== "ok" && l.rendu?.etat !== "erreur");

  const pagesEditeur = pagesDe(m);
  const nbPages = aLaMain ? Number(pagesMain) : pagesEditeur;
  const verdict = verdictPages(Number.isFinite(nbPages) ? nbPages : 0);

  const basculer = (genre: Genre, id: string) => setCoches((c) => {
    const s = new Set(c);
    const max = genre === "couverture" ? MAX_COUVERTURES_APERCU : MAX_DOUBLES_APERCU;
    const deja = (genre === "couverture" ? ordre.couverture : ordre.double).filter((x) => s.has(x)).length;
    if (s.has(id)) s.delete(id); else if (deja < max) s.add(id);
    return s;
  });
  const deplacer = (genre: Genre, id: string, sens: -1 | 1) => setOrdre((o) => {
    const l = [...o[genre]];
    const i = l.indexOf(id), j = i + sens;
    if (i < 0 || j < 0 || j >= l.length) return o;
    [l[i], l[j]] = [l[j], l[i]];
    return { ...o, [genre]: l };
  });
  const retirerFichier = (genre: Genre, id: string) => {
    const f = fichiers.find((x) => x.id === id);
    if (f) URL.revokeObjectURL(f.url);
    setFichiers((l) => l.filter((x) => x.id !== id));
    setOrdre((o) => ({ ...o, [genre]: o[genre].filter((x) => x !== id) }));
    setCoches((c) => { const s = new Set(c); s.delete(id); return s; });
  };

  /* ── un fichier déposé : image telle quelle, ou PDF dont on choisit les pages ── */
  const ajouterImages = (genre: Genre, entrees: { blob: Blob; nom: string; image: ImageRendue }[]) => {
    const max = genre === "couverture" ? MAX_COUVERTURES_APERCU : MAX_DOUBLES_APERCU;
    const nouveaux = entrees.map((e, i): Fichier => ({
      id: `f:${genre}${Date.now().toString(36)}${i}`, genre, libelle: e.nom.replace(/\.[^.]+$/, "").slice(0, 28) || "Fichier", image: e.image, url: URL.createObjectURL(e.blob), nom: e.nom,
    }));
    setFichiers((l) => [...l, ...nouveaux]);
    setOrdre((o) => ({ ...o, [genre]: [...o[genre], ...nouveaux.map((n) => n.id)] }));
    setCoches((c) => {
      const s = new Set(c);
      let n = (genre === "couverture" ? ordre.couverture : ordre.double).filter((x) => s.has(x)).length;
      for (const f of nouveaux) if (n < max) { s.add(f.id); n++; }
      return s;
    });
  };
  const deposer = async (genre: Genre, f: File) => {
    setMessage(null);
    try {
      if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
        const octets = new Uint8Array(await f.arrayBuffer());
        const v = await pagesDePdfEnJpeg(octets, "toutes", 240, 0.7);
        setChoix({ nom: f.name, octets, nbPages: v.nbPages, genre, vignettes: v.pages.map((p) => ({ numero: p.numero, url: URL.createObjectURL(p.blob) })), choisies: v.nbPages === 1 ? [1] : [] });
        return;
      }
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setMessage("Image JPEG, PNG, WebP ou PDF"); return; }
      const bm = await createImageBitmap(f);
      const image: ImageRendue = { blob: f, largeur: bm.width, hauteur: bm.height, indisponibles: [] };
      bm.close();
      ajouterImages(genre, [{ blob: f, nom: f.name, image }]);
    } catch { setMessage("Fichier illisible"); }
  };
  const fermerChoix = () => { if (choix) for (const v of choix.vignettes) URL.revokeObjectURL(v.url); setChoix(null); };
  const validerChoix = async () => {
    if (!choix || !choix.choisies.length) return;
    const c = choix;
    setMessage("Pages en cours");
    try {
      const r = await pagesDePdfEnJpeg(c.octets, c.choisies, LARGEUR_IMAGE_PX);
      ajouterImages(c.genre, r.pages.map((p) => ({ blob: p.blob, nom: `${c.nom.replace(/\.pdf$/i, "")} p${p.numero}.jpg`, image: { blob: p.blob, largeur: p.largeur, hauteur: p.hauteur, indisponibles: [] } })));
      setMessage(null);
      fermerChoix();
    } catch { setMessage("PDF illisible"); }
  };

  /* ── voir côté client : la vérification seule ── */
  const telechargerTout = () => {
    const fichiersZip: Record<string, Uint8Array> = {};
    return (async () => {
      let c = 0, d = 0;
      for (const l of [...choisiesC, ...choisiesD]) {
        if (l.rendu?.image) fichiersZip[l.genre === "couverture" ? nomFichierApercu("couverture", c++).replace(/jpg$/, extDe(l.rendu.image.blob)) : nomFichierApercu("double", d++).replace(/jpg$/, extDe(l.rendu.image.blob))] = await octetsDe(l.rendu.image.blob);
      }
      const zip = zipSync(fichiersZip, { level: 0 });
      const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url; a.download = `apercu-${projet.nom.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40) || "magazine"}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    })();
  };
  const voirCoteClient = async () => {
    if (!token || !verdict.ok || !pretes || !choisiesC.length) return;
    const fenetre = window.open("about:blank", "_blank");
    const envoyer = async (l: Ligne, slot: "plat" | "double"): Promise<string | null> => {
      const sig = `${l.id}:${l.rendu?.sig ?? ""}`;
      const deja = cles.current.get(sig);
      if (deja) return deja;
      const blob = l.rendu?.image?.blob;
      if (!blob) return null;
      const r = await televerserImage(token, slot, blob, `${l.id.replace(/[^\w]+/g, "-")}.${extDe(blob)}`);
      if ("erreur" in r) { setVoir({ etat: "erreur", message: r.erreur }); return null; }
      cles.current.set(sig, r.key);
      return r.key;
    };
    const plats: string[] = [], doubles: string[] = [];
    setVoir({ etat: "cours", etape: "Envoi des images" });
    for (const l of choisiesC) { const k = await envoyer(l, "plat"); if (!k) { fenetre?.close(); return; } plats.push(k); }
    for (const l of choisiesD) { const k = await envoyer(l, "double"); if (!k) { fenetre?.close(); return; } doubles.push(k); }
    setVoir({ etat: "cours", etape: "Brouillon" });
    const r = await verifierCoteClient(token, verdict.pages, plats, doubles);
    if (!r.ok) { fenetre?.close(); setVoir({ etat: "erreur", message: r.message }); return; }
    if (fenetre) fenetre.location.href = r.adresse;
    setVoir({ etat: "ok", adresse: r.adresse, action: r.action });
  };

  const casse = (l: Ligne, rang: number, total: number) => (
    <li key={l.id} className={cls("ed-ap-carte", coches.has(l.id) && "ed-ap-carte--coche")}>
      <label className="ed-ap-case">
        <input type="checkbox" checked={coches.has(l.id)} onChange={() => basculer(l.genre, l.id)} aria-label={`Montrer ${l.libelle}`} />
        <span className="ed-ap-nom">{l.libelle}</span>
        <span className="ed-ap-origine">{l.origine}</span>
      </label>
      <span className={cls("ed-ap-image", l.genre === "couverture" ? "ed-ap-image--couv" : "ed-ap-image--double")}>
        {l.rendu?.url ? <img src={l.rendu.url} alt={l.libelle} decoding="async" draggable={false} />
          : coches.has(l.id) ? <span className="ed-sous">{l.rendu?.etat === "erreur" ? (l.rendu.message ?? "Rendu impossible") : "Rendu en cours"}</span>
          : <span className="ed-sous">Décochée</span>}
      </span>
      {l.rendu?.image?.indisponibles.length ? <span className="ed-ap-alerte">{pluriel(l.rendu.image.indisponibles.length, "photo illisible", "photos illisibles")}</span> : null}
      {l.rendu?.etat === "erreur" ? <button type="button" className="ed-bt" onClick={() => { faits.current.delete(l.id); setEssai((n) => n + 1); }}>Réessayer</button> : null}
      <span className="ed-ap-gestes">
        <button type="button" className="ed-bt" disabled={rang === 0} aria-label="Avant" onClick={() => deplacer(l.genre, l.id, -1)}>←</button>
        <button type="button" className="ed-bt" disabled={rang === total - 1} aria-label="Après" onClick={() => deplacer(l.genre, l.id, 1)}>→</button>
        {l.origine === "Fichier" ? <button type="button" className="ed-bt" aria-label="Retirer" onClick={() => retirerFichier(l.genre, l.id)}>×</button> : null}
      </span>
    </li>
  );
  const bloc = (genre: Genre, titre: string, lignes: Ligne[], choisies: number, max: number, raison?: string | null) => (
    <section className="ed-ap-bloc" aria-label={titre}>
      <header className="ed-ap-tete">
        <h3>{titre}</h3>
        <span className="ed-sous">{choisies} / {max}</span>
        <button type="button" className="ed-bt" onClick={() => entree[genre].current?.click()}>Ajouter un fichier</button>
        <input ref={entree[genre]} type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (f) void deposer(genre, f); }} />
      </header>
      {raison ? <p className="ed-ap-alerte">{raison}</p> : null}
      {lignes.length ? <ul className="ed-ap-liste">{lignes.map((l, i) => casse(l, i, lignes.length))}</ul> : <p className="ed-sous">Rien à montrer</p>}
    </section>
  );

  return (
    <div className="ed-ap">
      {bloc("couverture", "Couvertures", lignesC, choisiesC.length, MAX_COUVERTURES_APERCU, dosC.dos === null ? `Dos inconnu · ${dosC.manque ?? ""}` : !m.couverture ? "Pas de couverture posée" : null)}
      {bloc("double", "Doubles", lignesD, choisiesD.length, MAX_DOUBLES_APERCU)}
      <section className="ed-ap-pages" aria-label="Pages">
        <h3>Pages</h3>
        <span className="ed-seg" role="group" aria-label="Source des pages">
          <button type="button" aria-pressed={!aLaMain} onClick={() => setALaMain(false)}>Éditeur · {pagesEditeur}</button>
          <button type="button" aria-pressed={aLaMain} onClick={() => { setALaMain(true); if (!pagesMain) setPagesMain(String(pagesEditeur)); }}>À la main</button>
        </span>
        {aLaMain ? <input className="adm-input ed-ap-nb" type="number" inputMode="numeric" min={24} max={60} step={2} value={pagesMain} aria-label="Nombre de pages" onChange={(e) => setPagesMain(e.currentTarget.value)} /> : null}
        {!verdict.ok ? <span className="ed-ap-alerte">{verdict.message}</span> : null}
      </section>
      {message ? <p className="ed-ap-alerte" role="status">{message}</p> : null}
      {voir.etat === "erreur" ? <p className="ed-ap-alerte" role="alert">{voir.message}</p> : null}
      {voir.etat === "ok" ? (
        <p className="ed-ap-ok" role="status">
          Brouillon prêt · <a href={voir.adresse} target="_blank" rel="noopener noreferrer">Ouvrir la page ↗</a>
          {" · "}<a href={suite.href}>Publier dans le panneau ↗</a>
        </p>
      ) : null}
      <div className="ed-ex-actions">
        <button type="button" className="adm-btn adm-btn--ghost" disabled={!pretes || !(choisiesC.length + choisiesD.length)} onClick={() => void telechargerTout()}>Télécharger les images</button>
        {token ? (
          <button type="button" className="adm-btn" disabled={!verdict.ok || !pretes || !choisiesC.length || voir.etat === "cours"} onClick={() => void voirCoteClient()}>
            {voir.etat === "cours" ? voir.etape : rendant ? "Rendu en cours" : "Voir côté client"}
          </button>
        ) : <span className="ed-sous">Projet libre : images seulement</span>}
      </div>
      {token ? <p className="ed-sous">Brouillon seulement. Rien n&apos;est envoyé.</p> : null}

      {choix ? (
        <div className="ed-voile ed-ap-voile" onClick={(e) => { if (e.target === e.currentTarget) fermerChoix(); }}>
          <div className="ed-feuille-ex ed-feuille-ex--apercu" role="dialog" aria-modal="true" aria-label="Pages du PDF">
            <div className="ed-ex-tete"><h2>{choix.nom} · {pluriel(choix.nbPages, "page")}</h2></div>
            <ul className="ed-ap-pdf">
              {choix.vignettes.map((v) => {
                const on = choix.choisies.includes(v.numero);
                return (
                  <li key={v.numero}>
                    <label className={cls("ed-ap-pdfcase", on && "ed-ap-pdfcase--on")}>
                      <input type="checkbox" checked={on} onChange={() => setChoix((c) => c && ({ ...c, choisies: on ? c.choisies.filter((n) => n !== v.numero) : [...c.choisies, v.numero].sort((a, b) => a - b) }))} />
                      <img src={v.url} alt={`Page ${v.numero}`} draggable={false} />
                      <span>p. {v.numero}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="ed-ex-actions">
              <button type="button" className="adm-btn adm-btn--ghost" onClick={fermerChoix}>Annuler</button>
              <button type="button" className="adm-btn" disabled={!choix.choisies.length} onClick={() => void validerChoix()}>
                {choix.genre === "couverture" ? "Ajouter en couvertures" : "Ajouter en doubles"} · {choix.choisies.length}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
