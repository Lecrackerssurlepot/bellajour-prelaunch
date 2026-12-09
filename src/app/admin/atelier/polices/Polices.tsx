"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ceQuiManque,
  CORPS_REFERENCE,
  LICENCES,
  MOT_LICENCE,
  MOT_ROLE,
  preuveGoogle,
  signesManquants,
  ROLES,
  usageDeLaPolice,
  type Licence,
  type NiveauxCombo,
  type Role,
  type TypeLicence,
} from "@/lib/polices/regles";
import type { ComboVue, PoliceVue } from "@/lib/polices/serveur";

type Props = { polices: PoliceVue[]; combos: ComboVue[]; absente: boolean; erreur: boolean };

const SPECIMEN = "Noël à Lisbonne, Œuvre commune";
const SPECIMEN_TEXTE = "Trois jours au bord du Tage, 42 photos et une soirée qui finit tard. « Merci » à tous.";
const GRAISSES = [100, 200, 300, 400, 500, 600, 700, 800, 900];

/** Le nom de la famille CSS d'une police de la bibliothèque, chargée à la volée depuis le site. */
const familleCss = (id: string) => `bjp-${id}`;

function useChargerPolices(polices: readonly PoliceVue[]): void {
  useEffect(() => {
    for (const p of polices) {
      const nom = familleCss(p.id);
      if ([...document.fonts].some((f) => f.family === nom)) continue;
      const f = new FontFace(nom, `url(/api/admin/polices/${p.id}/fichier)`);
      document.fonts.add(f);
      f.load().catch(() => undefined);
    }
  }, [polices]);
}

function nomFacette(p: Pick<PoliceVue, "graisse" | "italique">): string {
  return `${p.graisse}${p.italique ? " italique" : ""}`;
}

function message(e: unknown): string {
  const r = e as { error?: string; message?: string };
  if (r?.message) return r.message;
  switch (r?.error) {
    case "migration_polices_absente": return "La bibliothèque n'est pas encore ouverte (migration 20261209).";
    case "fichier_illisible": return "Fichier illisible.";
    case "trop_lourde": return "Fichier trop lourd (4 Mo au plus).";
    case "famille_inconnue": return "Famille inconnue chez Google Fonts.";
    case "licence_illisible": return "Licence illisible.";
    default: return "L'envoi a échoué.";
  }
}

/* ─────────────────────────── la licence ─────────────────────────── */

function ChampsLicence({ l, changer }: { l: Licence; changer: (l: Licence) => void }) {
  return (
    <div className="pol-licence">
      <label className="pol-champ">
        <span>Licence</span>
        <select value={l.type ?? ""} onChange={(e) => changer({ ...l, type: (e.target.value || null) as TypeLicence | null })}>
          <option value="">Pas encore saisie</option>
          {LICENCES.map((t) => <option key={t} value={t}>{MOT_LICENCE[t]}</option>)}
        </select>
      </label>
      <label className="pol-champ">
        <span>Nom de la licence</span>
        <input type="text" value={l.nom ?? ""} placeholder="SIL Open Font License 1.1" onChange={(e) => changer({ ...l, nom: e.target.value })} />
      </label>
      <label className="pol-champ pol-champ--large">
        <span>Preuve</span>
        <input type="text" value={l.preuve ?? ""} placeholder="Adresse de la licence ou référence d'achat" onChange={(e) => changer({ ...l, preuve: e.target.value })} />
      </label>
    </div>
  );
}

function Usage({ l }: { l: Licence }) {
  const u = usageDeLaPolice(l);
  const manque = ceQuiManque(l);
  return (
    <span className={`pol-usage pol-usage--${u}`} title={manque.length ? `Il manque ${manque.join(", ")}.` : "Licence complète."}>
      {u === "client" ? "Pour le client" : "Essai interne"}
    </span>
  );
}

/* ─────────────────────────── ajouter ─────────────────────────── */

function Ajouter({ ajoutees }: { ajoutees: (p: PoliceVue[]) => void }) {
  const [voie, setVoie] = useState<"fichier" | "google">("google");
  const [licence, setLicence] = useState<Licence>({ type: "ofl", nom: "SIL Open Font License 1.1", preuve: "" });
  const [nom, setNom] = useState("");
  const [graisses, setGraisses] = useState<number[]>([400, 700]);
  const [italique, setItalique] = useState(false);
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [avis, setAvis] = useState<string | null>(null);

  const preuve = voie === "google" && nom.trim() && !licence.preuve ? preuveGoogle(nom) : licence.preuve;

  async function envoyer() {
    setEnvoi(true);
    setAvis(null);
    const lic = { ...licence, preuve };
    try {
      if (voie === "google") {
        const r = await fetch("/api/admin/polices/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nom, graisses, italique, licence: lic }),
        });
        const j = await r.json();
        if (!r.ok) throw j;
        ajoutees(j.polices);
        setAvis(`${j.polices.length} ajoutée${j.polices.length > 1 ? "s" : ""}${j.refus.length ? `. Refus : ${j.refus.join(" ; ")}` : "."}`);
      } else {
        const faites: PoliceVue[] = [];
        const refus: string[] = [];
        for (const f of fichiers) {
          const r = await fetch(`/api/admin/polices?licence=${encodeURIComponent(JSON.stringify(lic))}`, { method: "POST", body: f });
          const j = await r.json();
          if (r.ok) faites.push(j.police);
          else refus.push(`${f.name} : ${message(j)}`);
        }
        ajoutees(faites);
        setAvis(`${faites.length} ajoutée${faites.length > 1 ? "s" : ""}${refus.length ? `. ${refus.join(" ; ")}` : "."}`);
        setFichiers([]);
      }
    } catch (e) {
      setAvis(message(e));
    } finally {
      setEnvoi(false);
    }
  }

  const pret = voie === "google" ? nom.trim().length > 0 && graisses.length > 0 : fichiers.length > 0;

  return (
    <section className="pol-carte" aria-labelledby="pol-ajouter">
      <h2 id="pol-ajouter" className="pol-h2">Ajouter une police</h2>
      <div className="pol-bascule" role="group" aria-label="Origine">
        <button type="button" aria-pressed={voie === "google"} onClick={() => setVoie("google")}>Google Fonts</button>
        <button type="button" aria-pressed={voie === "fichier"} onClick={() => setVoie("fichier")}>Fichier</button>
      </div>
      {voie === "google" ? (
        <div className="pol-ligne">
          <label className="pol-champ">
            <span>Famille</span>
            <input type="text" value={nom} placeholder="Fraunces" onChange={(e) => setNom(e.target.value)} />
          </label>
          <fieldset className="pol-graisses">
            <legend>Graisses</legend>
            {GRAISSES.map((g) => (
              <label key={g} className="pol-case">
                <input type="checkbox" checked={graisses.includes(g)} onChange={(e) => setGraisses((v) => (e.target.checked ? [...v, g] : v.filter((x) => x !== g)))} />
                {g}
              </label>
            ))}
            <label className="pol-case">
              <input type="checkbox" checked={italique} onChange={(e) => setItalique(e.target.checked)} />
              Italiques
            </label>
          </fieldset>
        </div>
      ) : (
        <label className="pol-champ">
          <span>Fichiers TTF ou OTF</span>
          <input type="file" accept=".ttf,.otf,font/ttf,font/otf" multiple onChange={(e) => setFichiers([...(e.target.files ?? [])])} />
        </label>
      )}
      <ChampsLicence l={{ ...licence, preuve }} changer={setLicence} />
      <div className="pol-ligne pol-ligne--fin">
        <Usage l={{ ...licence, preuve }} />
        <button type="button" className="m-btn pol-btn" disabled={!pret || envoi} onClick={envoyer}>
          {envoi ? "Envoi…" : "Ajouter"}
        </button>
      </div>
      {avis && <p className="pol-avis" role="status">{avis}</p>}
    </section>
  );
}

/* ─────────────────────────── une famille ─────────────────────────── */

function Facette({ p, maj }: { p: PoliceVue; maj: (p: PoliceVue) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [l, setL] = useState<Licence>({ type: p.licence_type, nom: p.licence_nom, preuve: p.licence_preuve });
  const [avis, setAvis] = useState<string | null>(null);
  const manque = signesManquants(p.mesures);

  async function patcher(corps: Record<string, unknown>) {
    setAvis(null);
    const r = await fetch(`/api/admin/polices/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const j = await r.json();
    if (!r.ok) return setAvis(message(j));
    maj(j.police);
    setOuvert(false);
  }

  return (
    <li className={`pol-facette${p.etat === "archive" ? " pol-facette--archive" : ""}`}>
      <p className="pol-specimen" style={{ fontFamily: `${familleCss(p.id)}, serif`, fontStyle: p.italique ? "italic" : "normal" }}>{SPECIMEN}</p>
      <div className="pol-meta">
        <span>{nomFacette(p)}</span>
        <Usage l={{ type: p.licence_type, nom: p.licence_nom, preuve: p.licence_preuve }} />
        {manque.length > 0 && <span className="pol-manque">Sans {manque.join(" ")}</span>}
        {p.mesures.petitesCapitales && <span>Petites capitales</span>}
        <span>{p.source === "google" ? "Google" : "Déposée"}</span>
        <button type="button" className="pol-lien" onClick={() => setOuvert((v) => !v)}>Licence</button>
        <button type="button" className="pol-lien" onClick={() => patcher({ etat: p.etat === "actif" ? "archive" : "actif" })}>
          {p.etat === "actif" ? "Archiver" : "Remettre"}
        </button>
      </div>
      {ouvert && (
        <div className="pol-edition">
          <ChampsLicence l={l} changer={setL} />
          {p.mesures.droit && <p className="pol-sous">Dans le fichier : {p.mesures.droit}</p>}
          <button type="button" className="m-second pol-btn" onClick={() => patcher({ licence: l })}>Enregistrer</button>
        </div>
      )}
      {avis && <p className="pol-avis" role="status">{avis}</p>}
    </li>
  );
}

/* ─────────────────────────── les combos ─────────────────────────── */

function niveauxParDefaut(polices: readonly PoliceVue[]): NiveauxCombo | null {
  const p = polices[0];
  if (!p) return null;
  return {
    titre: { police_id: p.id, corps: CORPS_REFERENCE.titre, interligne: 1.2, capitales: false, approche: 0 },
    texte: { police_id: p.id, corps: CORPS_REFERENCE.texte, interligne: 1.2, capitales: false, approche: 0 },
    legende: { police_id: p.id, corps: CORPS_REFERENCE.legende, interligne: 1.2, capitales: false, approche: 0 },
  };
}

const TEXTE_DU_ROLE: Record<Role, string> = { titre: "Noël à Lisbonne", texte: SPECIMEN_TEXTE, legende: "Belém, le 12 décembre" };

function ApercuCombo({ n, polices }: { n: NiveauxCombo; polices: ReadonlyMap<string, PoliceVue> }) {
  return (
    <div className="pol-apercu">
      {ROLES.map((r) => {
        const p = polices.get(n[r].police_id);
        return (
          <p
            key={r}
            className={`pol-apercu-${r}`}
            style={{
              fontFamily: `${familleCss(n[r].police_id)}, serif`,
              fontStyle: p?.italique ? "italic" : "normal",
              fontSize: `${n[r].corps * 1.6}px`,
              lineHeight: n[r].interligne,
              textTransform: n[r].capitales ? "uppercase" : "none",
              letterSpacing: `${n[r].approche / 1000}em`,
            }}
          >
            {TEXTE_DU_ROLE[r]}
          </p>
        );
      })}
    </div>
  );
}

function NouveauCombo({ polices, cree }: { polices: PoliceVue[]; cree: (c: ComboVue) => void }) {
  const actives = polices.filter((p) => p.etat === "actif");
  const parId = useMemo(() => new Map(polices.map((p) => [p.id, p])), [polices]);
  const [n, setN] = useState<NiveauxCombo | null>(() => niveauxParDefaut(actives));
  const [nom, setNom] = useState("");
  const [avis, setAvis] = useState<string | null>(null);
  if (!n) return <p className="pol-sous">Ajoutez d&apos;abord une police.</p>;

  const changer = (r: Role, champ: string, v: unknown) => setN({ ...n, [r]: { ...n[r], [champ]: v } });

  async function creer() {
    setAvis(null);
    const r = await fetch("/api/admin/polices/combos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nom, niveaux: n }) });
    const j = await r.json();
    if (!r.ok) return setAvis(message(j));
    const usage = ROLES.every((x) => parId.get(n![x].police_id)?.usage === "client") ? "client" : "essai";
    cree({ ...j.combo, niveaux: n, usage });
    setNom("");
    setAvis(`${j.combo.code} créé.`);
  }

  return (
    <div className="pol-combo-nouveau">
      <div className="pol-roles">
        {ROLES.map((r) => (
          <fieldset key={r} className="pol-role">
            <legend>{MOT_ROLE[r]}</legend>
            <select value={n[r].police_id} onChange={(e) => changer(r, "police_id", e.target.value)} aria-label={`Police du ${MOT_ROLE[r].toLowerCase()}`}>
              {actives.map((p) => <option key={p.id} value={p.id}>{p.famille} {nomFacette(p)}</option>)}
            </select>
            <label className="pol-champ pol-champ--court">
              <span>Corps (pt)</span>
              <input type="number" min={6} max={120} step={0.5} value={n[r].corps} onChange={(e) => changer(r, "corps", Number(e.target.value))} />
            </label>
            <label className="pol-case">
              <input type="checkbox" checked={n[r].capitales} onChange={(e) => changer(r, "capitales", e.target.checked)} />
              Capitales
            </label>
          </fieldset>
        ))}
      </div>
      <ApercuCombo n={n} polices={parId} />
      <div className="pol-ligne pol-ligne--fin">
        <label className="pol-champ">
          <span>Nom du combo</span>
          <input type="text" value={nom} placeholder="Éditorial chaud" onChange={(e) => setNom(e.target.value)} />
        </label>
        <button type="button" className="m-btn pol-btn" disabled={!nom.trim()} onClick={creer}>Créer le combo</button>
      </div>
      {avis && <p className="pol-avis" role="status">{avis}</p>}
    </div>
  );
}

/* ─────────────────────────── la page ─────────────────────────── */

export default function Polices(props: Props) {
  const [polices, setPolices] = useState(props.polices);
  const [combos, setCombos] = useState(props.combos);
  useChargerPolices(polices);
  const parId = useMemo(() => new Map(polices.map((p) => [p.id, p])), [polices]);

  const familles = useMemo(() => {
    const m = new Map<string, PoliceVue[]>();
    for (const p of polices) m.set(p.famille, [...(m.get(p.famille) ?? []), p]);
    return [...m.entries()];
  }, [polices]);

  const ajoutees = (nouvelles: PoliceVue[]) =>
    setPolices((v) => {
      const ids = new Set(v.map((p) => p.id));
      return [...v, ...nouvelles.filter((p) => !ids.has(p.id))].sort((a, b) => a.famille.localeCompare(b.famille) || Number(a.italique) - Number(b.italique) || a.graisse - b.graisse);
    });
  const maj = (p: PoliceVue) => setPolices((v) => v.map((x) => (x.id === p.id ? p : x)));

  return (
    <main className="pol">
      <header>
        <p className="pol-surtitre">Atelier de style</p>
        <h1 className="pol-h1">Polices</h1>
        <p className="pol-sous">Sans licence complète, une police reste en essai interne.</p>
      </header>

      {props.absente && <p className="pol-alerte">Bibliothèque pas encore ouverte : la migration 20261209 n&apos;est pas appliquée.</p>}
      {props.erreur && <p className="pol-alerte">Lecture impossible. Rechargez la page.</p>}

      {!props.absente && <Ajouter ajoutees={ajoutees} />}

      <section className="pol-carte" aria-labelledby="pol-bib">
        <h2 id="pol-bib" className="pol-h2">La bibliothèque</h2>
        {familles.length === 0 && <p className="pol-sous">Aucune police pour l&apos;instant.</p>}
        {familles.map(([famille, facettes]) => (
          <div key={famille} className="pol-famille">
            <h3 className="pol-h3">{famille}</h3>
            <ul className="pol-facettes">
              {facettes.map((p) => <Facette key={p.id} p={p} maj={maj} />)}
            </ul>
          </div>
        ))}
      </section>

      <section className="pol-carte" aria-labelledby="pol-combos">
        <h2 id="pol-combos" className="pol-h2">Les combos</h2>
        {combos.map((c) => (
          <div key={c.id} className="pol-combo">
            <div className="pol-meta">
              <strong>{c.code}</strong>
              <span>{c.nom}</span>
              <span className={`pol-usage pol-usage--${c.usage}`}>{c.usage === "client" ? "Pour le client" : "Essai interne"}</span>
            </div>
            {c.niveaux && <ApercuCombo n={c.niveaux} polices={parId} />}
          </div>
        ))}
        {!props.absente && <NouveauCombo polices={polices} cree={(c) => setCombos((v) => [...v, c])} />}
      </section>
    </main>
  );
}
