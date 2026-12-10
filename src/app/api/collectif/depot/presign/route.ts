import { NextResponse } from "next/server";
import { colonneAbsente, MIGRATION_ACCORD } from "@/lib/collectif/migration";
import { randomUUID } from "node:crypto";
import { MAX_VIGNETTE_BYTES, MIME_VIGNETTE, signerPut } from "@/lib/atelier/r2";
import { makeSupabase } from "@/lib/supabase";
import { accesPourEcrire, chargerAccesDepot } from "@/lib/collectif/acces";
import { accordExige, colonnesAccord, ERREUR_ACCORD, lireAccord, messageAccord } from "@/lib/collectif/accord";
import { cleMoyenne, clePhoto, cleVignette } from "@/lib/collectif/cles";
import { appareilDeRequete, compterPourPlafondNet, COOKIE_APPAREIL, lireExistants, lireLiensParId, lirePhotosDeLaPersonne, nouvelAppareil, placeDuParticipant, type LienDeDepot } from "@/lib/collectif/collecte";
import { restaurer } from "@/lib/collectif/corbeilleServeur";
import { ERREUR_LIEN_VISE, estCleFichier, lienRecoit, lienVise, LOT_VERIFICATION, lireDeclaration, MIME_MOYENNE, moyenneSignable, partagerConnues, personneDuContexte, planDeclaration, type ContexteDeclaration, type Decision } from "@/lib/collectif/depot";
import { estCleProvenance, peut } from "@/lib/collectif/droits";
import { noterEchec } from "@/lib/collectif/echecsJournal";
import { collecteOuverte } from "@/lib/collectif/etats";
import { depotOuvert, ERREUR_PAS_OUVERT, messagePasOuvert } from "@/lib/collectif/ouverture";
import { nomAffiche, type LigneParticipant } from "@/lib/collectif/personnes";
import { participantDeLAppareil } from "@/lib/collectif/personnesServeur";
import { NOM_MAX } from "@/lib/collectif/participant";
import { nomDeLAppareil } from "@/lib/collectif/participantConnu";
import { collectifOuvert } from "@/lib/collectif/interrupteur";
import { messagePlafond, placeRestante, trancherLot, type RaisonPlafond } from "@/lib/collectif/plafonds";
import { lireCorps, refusAcces, refusDroit } from "@/lib/collectif/reponses";
import { TYPES_PROVENANCE, type TypeProvenance } from "@/lib/collectif/types";

/**
 * POST /api/collectif/depot/presign — déclarer un lot de photos et recevoir
 * les URL signées pour les envoyer DIRECTEMENT au coffre (navigateur → R2).
 *
 * Deux usages, un corps :
 * - `{ token, connues: [clés] }` : la VÉRIFICATION d'une reprise. Rend les
 *   clés déjà arrivées, sans rien signer : le navigateur ne réduit pas pour
 *   rien trois cents photos déjà là.
 * - `{ token, fichiers: [...], p?, deposant?, provenance?, accord?,
 *   accordVersion? }` : la déclaration. Chaque fichier repart avec sa
 *   décision (`depot.ts`) : déjà là, reprise sur la même clé, nouvelle, ou
 *   refusée par le plafond avec la phrase qui le dit.
 *
 * L'accord du participant (T-184, `accord.ts`) : un PARTICIPANT sans
 * `accord: true` et une version connue est refusé (400 `accord_requis`)
 * avant toute écriture ; la version et l'heure du serveur s'écrivent sur
 * chacune de ses photos nouvelles. Le responsable ne coche rien. La
 * vérification d'une reprise n'écrit rien : elle ne demande pas l'accord.
 *
 * Le plafond par personne est tenu PAR APPAREIL (cookie httpOnly posé ici) :
 * un frein honnête. Le plafond total est tenu ici, côté serveur. Après la
 * clôture, la route répond 409 `depot_ferme` (aucun cron : l'état effectif).
 *
 * T-160 : un refus pour une raison SERVEUR (une lecture ratée, une écriture
 * refusée) s'écrit aussi au journal de l'édition (`noterEchec`), jamais avec
 * le token ni le message brut. Les refus normaux (plafond, accord, lot
 * illisible, deux onglets qui se croisent) n'en sont pas.
 *
 * Planches du 20/10 (migration 20261023, contrat
 * `docs/produit/collectif/CONTRAT-PERSONNES-CORBEILLE.md`) :
 * - avant `ouverture_le`, un participant reçoit 409 `depot_pas_ouvert` ;
 * - la personne est celle de CE téléphone (présentée par `depot/participant`) ;
 *   connue, son nom va sur la photo, `participant_id` aussi, et le plafond par
 *   personne se compte par elle. Un champ `email` du corps est IGNORÉ (audit du
 *   20/10, S2 : presign n'est plus un annuaire des adresses) ;
 * - une photo à la corbeille redéclarée reste « déjà là » (`corbeille: true`) ;
 *   elle ne compte plus dans la place de personne (S4).
 * - l'accord : seulement une version que la page affiche (`versionAcceptee`, C5).
 *
 * Retours de Mathias du 21/10 (« 8 photos reçues » sur un lien à 5, rien parti) :
 * - chaque « déjà là » dit OÙ (`ou` : cet album, un autre lien de l'édition et
 *   son libellé, l'édition, la corbeille), vérification d'une reprise comprise
 *   (`details`). Sans risque : la clé porte le sel de CET appareil ;
 * - une photo que son AUTEUR avait supprimée (`supprimee_par = 'auteur'`),
 *   choisie de nouveau par un participant depuis le même appareil ou par la
 *   même personne, REVIENT dans son album d'origine (`restauree: true`,
 *   journal `photos_restaurees`, `par: "auteur"`) et compte de nouveau dans le
 *   plafond de son lien ; sans place, elle reste à la corbeille et le refus du
 *   plafond le dit. Retirée par le responsable ou l'atelier : « déjà là »
 *   (`ou: "retiree"`), elle ne revient pas.
 *
 * Simulation Audencia du 28/10 (Julie : 19 reçues au lieu de 17, son quota
 * compté deux fois) :
 * - la même photo renvoyée par la MÊME personne (participant connu, ou le
 *   responsable) depuis un AUTRE appareil est « déjà là » : la clé diffère par
 *   le sel, le reste (`nom|taille|date`, ou nom et poids si une date vaut 0)
 *   désigne une photo déjà arrivée chez elle (`jumelleDeLaPersonne`). Rien ne
 *   s'écrit, la place n'est pas prise, la réponse dit où elle est. Deux
 *   personnes ne se confondent jamais ;
 * - une déclaration jamais arrivée que la même personne a depuis reçue
 *   autrement ne réserve plus sa place (`compterPourPlafondNet`).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!collectifOuvert()) return new NextResponse(null, { status: 404 });
  const corps = await lireCorps(request);
  if (!corps) return NextResponse.json({ error: "corps_illisible" }, { status: 400 });

  const acces = await accesPourEcrire(await chargerAccesDepot(String(corps.token ?? "")), "deposer_photos");
  const refus = refusAcces(acces);
  if (refus || acces.statut !== "ok") return refus ?? new NextResponse(null, { status: 404 });
  if (!peut(acces.role, "deposer_photos") || acces.role === "equipe") return refusDroit();
  const { edition } = acces;
  const role: "responsable" | "participant" = acces.role === "responsable" ? "responsable" : "participant";
  const maintenant = new Date();

  if (!collecteOuverte(edition.etat, edition.cloture_le, maintenant)) {
    return NextResponse.json(
      { error: "depot_ferme", message: "Le dépôt est fermé : l'atelier compose avec les photos reçues." },
      { status: 409 }
    );
  }
  /* L'ouverture (planche 9B, migration 20261023) : avant l'heure réglée, le lien des participants
     ne reçoit rien. Le responsable dépose quand il veut. Sans la migration, `ouverture_le` n'existe
     pas : ouvert, comme avant. */
  if (role === "participant" && !depotOuvert(edition.ouverture_le, maintenant)) {
    return NextResponse.json(
      { error: ERREUR_PAS_OUVERT, message: messagePasOuvert(edition.ouverture_le), ouverture_le: edition.ouverture_le ?? null },
      { status: 409 }
    );
  }

  const supabase = makeSupabase();
  /* Ce que le lot pèse, pour le journal des échecs (le lot lui-même se lit plus bas). */
  const longueur = (x: unknown) => (Array.isArray(x) ? x.length : 0);
  const nLot = longueur(corps.fichiers) || longueur(corps.connues);

  /* ── qui dépose, pour quelle provenance ── (lu AVANT la vérification d'une reprise depuis le
     21/10 : elle dit si une photo déjà là l'est dans CET album ou par un autre lien) */
  let sansPlafond = false;
  let plafondLien: number | null = null;
  let provenanceId: string | null = null;
  let provenanceType: TypeProvenance = role === "responsable" ? "organisateur" : "participant";
  let deposant = typeof corps.deposant === "string" ? corps.deposant.trim().slice(0, NOM_MAX) || null : null;
  let libelleLien: string | null = null;
  if (role === "participant" && corps.p !== undefined && corps.p !== null && corps.p !== "") {
    if (!estCleProvenance(corps.p)) return NextResponse.json({ error: "provenance_inconnue" }, { status: 404 });
    type Prov = { id: string; type: TypeProvenance; libelle: string | null; sans_plafond: boolean; plafond_par_personne?: number | null; retire_le?: string | null };
    const lire = (colonnes: string) =>
      supabase.from("collectif_provenances").select(colonnes).eq("edition_id", edition.id).eq("cle", corps.p as string).maybeSingle<Prov>();
    /* Repli tant que la migration de la révision n'est pas passée : le lien
       garde alors la règle de l'édition. */
    let lu = await lire("id, type, libelle, sans_plafond, plafond_par_personne, retire_le");
    if (lu.error && colonneAbsente(lu.error.code)) lu = await lire("id, type, libelle, sans_plafond, plafond_par_personne");
    if (lu.error && colonneAbsente(lu.error.code)) lu = await lire("id, type, libelle, sans_plafond");
    const { data: prov, error } = lu;
    if (error) {
      await noterEchec(supabase, edition.id, "declaration", { etape: "lecture", code: error.code, n: nLot });
      return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    }
    /* Un lien supprimé (migration 20261018) ne reçoit plus rien. */
    if (!prov || prov.retire_le) return NextResponse.json({ error: "provenance_inconnue" }, { status: 404 });
    provenanceId = prov.id;
    provenanceType = prov.type;
    sansPlafond = prov.sans_plafond;
    plafondLien = prov.plafond_par_personne ?? null;
    libelleLien = prov.libelle;
  }
  /* Le responsable dépose DANS un lien (décision de Mathias du 28/10, `lienVise`) : l'id est relu
     DANS SON édition (`lireLiensParId` filtre par `edition_id`), jamais un lien supprimé. La photo
     prend l'id et le type du lien ; elle reste la sienne (`role_deposant` responsable, son nom) et
     n'a pas de plafond par personne (`plafondLien` reste nul), le total la compte. Un refus est un
     400 : un 404 ferait croire au moteur que la PAGE est morte. Un participant ne vise rien par le
     corps (`lienVise` rend `null`) : son lien est celui de sa page. */
  const vise = lienVise(role, corps.provenance);
  if (!vise.ok) return NextResponse.json({ error: ERREUR_LIEN_VISE, message: "Lien introuvable." }, { status: 400 });
  if (vise.id) {
    const liens = await lireLiensParId(supabase, edition.id, [vise.id]);
    if (!liens) {
      await noterEchec(supabase, edition.id, "declaration", { etape: "lecture", n: nLot });
      return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    }
    const lien = liens.get(vise.id);
    if (!lienRecoit(lien)) return NextResponse.json({ error: ERREUR_LIEN_VISE, message: "Ce lien n'existe plus." }, { status: 400 });
    provenanceId = lien.id;
    provenanceType = lien.type;
  }

  /* Le libellé d'un lien d'origine (« déjà arrivée par « Bateau 2 » ») : lu seulement s'il en faut
     un. Illisible : pas de nom (« par un autre lien »), jamais un refus. */
  const libellesDes = async (ids: readonly (string | null)[]): Promise<Map<string, LienDeDepot> | null> => {
    const voulus = ids.filter((x): x is string => typeof x === "string" && x.length > 0);
    return voulus.length ? lireLiensParId(supabase, edition.id, voulus) : new Map<string, LienDeDepot>();
  };
  const libelleDe = (liens: Map<string, LienDeDepot> | null, id: string | null | undefined): string | null => (id ? liens?.get(id)?.libelle?.trim() || null : null);

  /* ── la vérification d'une reprise ── */
  if (Array.isArray(corps.connues)) {
    const cles = corps.connues.filter(estCleFichier).slice(0, LOT_VERIFICATION);
    const existants = await lireExistants(supabase, edition.id, cles);
    if (!existants) {
      await noterEchec(supabase, edition.id, "declaration", { etape: "lecture", n: cles.length });
      return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    }
    /* Où chaque photo déjà là était (21/10) ; celles que leur auteur a supprimées repartent en
       déclaration, où le serveur décide de les restaurer (la personne et la place connues). Rien
       n'est écrit ici. */
    const vu = partagerConnues(existants, { role, provenanceId, appareil: appareilDeRequete(request), participantId: null });
    const liens = await libellesDes(vu.details.map((d) => d.lienId));
    return NextResponse.json({
      confirmees: vu.confirmees,
      aRevoir: vu.aRevoir,
      details: vu.details.map((d) => ({ cle: d.cle, ou: d.ou, lien: libelleDe(liens, d.lienId) })),
    });
  }

  /* ── l'accord, avant toute écriture (T-184) ── */
  const accord = lireAccord(corps);
  if (accordExige(role) && !accord) {
    return NextResponse.json({ error: ERREUR_ACCORD, message: messageAccord(edition.registre) }, { status: 400 });
  }
  const champsAccord = accordExige(role) ? colonnesAccord(accord, maintenant) : {};

  const declaration = lireDeclaration(corps.fichiers);
  if (!declaration) return NextResponse.json({ error: "lot_invalide" }, { status: 400 });

  const appareilLu = appareilDeRequete(request);
  /* La PERSONNE (planches du 20/10, migration 20261023) : celle pour qui CE téléphone parle
     (`collectif_participants_appareils`, posé par `depot/participant`). Connue, elle donne son nom à
     la photo et son plafond se compte par elle (tous ses téléphones). ⚠️ Audit du 20/10 (S2) : le
     champ `email` du corps est IGNORÉ. Lu ici, il faisait de presign un annuaire des adresses sans
     frein (« connue » ou 409 `participant_inconnu`, adresse après adresse) et laissait un script
     déposer sous le nom de n'importe qui sans même se présenter. Sans la migration, on reste à la
     règle d'avant (le nom et le plafond du téléphone). */
  let participant: LigneParticipant | null = null;
  if (role === "participant" && appareilLu) {
    const lu = await participantDeLAppareil(supabase, edition.id, appareilLu);
    if (lu.statut === "erreur") {
      await noterEchec(supabase, edition.id, "declaration", { etape: "lecture", code: lu.code, n: declaration.fichiers.length });
      return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    }
    if (lu.statut === "ok") participant = lu.valeur;
  }
  /* Le nom ne change plus une fois donné (participant.ts, retours du 19/10 au soir) :
     celui que CET appareil a déjà donné dans l'édition passe avant celui que le
     navigateur envoie, même vidé ou retapé autrement. Sans nom, un lien de
     provenance prête son libellé, comme avant. Une personne connue porte le sien. */
  if (role === "participant" && appareilLu && !participant) {
    const connu = await nomDeLAppareil(supabase, edition.id, appareilLu, libelleLien);
    if (connu) deposant = connu;
  }
  if (participant) deposant = nomAffiche(participant);
  if (role === "participant") deposant = deposant ?? libelleLien;
  if (role === "responsable" && provenanceId) {
    /* Dans un lien : sous son NOM, comme une personne du lien (le libellé du navigateur n'est que l'affichage). */
    deposant = edition.responsable_nom?.trim() || "Le responsable";
  } else if (role === "responsable") {
    const demande = (corps.provenance ?? {}) as Record<string, unknown>;
    if (TYPES_PROVENANCE.some((t) => t.cle === demande.type)) provenanceType = demande.type as TypeProvenance;
    /* Le nom du dossier, sous-dossier compris (« La soirée / Photobooth », dossiers.ts). */
    const libelle = typeof demande.libelle === "string" ? demande.libelle.trim().slice(0, 170) : "";
    deposant = libelle || edition.responsable_nom || "Le responsable";
  }

  const appareil = appareilLu ?? nouvelAppareil();

  /* Le contexte de la page (21/10) : chaque « déjà là » dit où il était, et une photo que son auteur
     avait supprimée revient (`restaurer`), comptée dans la place comme une nouvelle. */
  const ctx: ContexteDeclaration = { role, provenanceId, appareil: appareilLu, participantId: participant?.id ?? null };
  /* Les trois lectures sont indépendantes : en parallèle (T-168). La troisième (28/10) : les photos
     déjà ARRIVÉES de cette personne sous les noms du lot, UNE lecture, pour reconnaître la même photo
     renvoyée d'un autre appareil (la clé porte un autre sel). Les comptes ôtent les déclarations
     qu'elle a depuis reçues autrement (`compterPourPlafondNet`). */
  const [comptes, existants, photosDeLaPersonne] = await Promise.all([
    compterPourPlafondNet(supabase, edition.id, appareil, maintenant, plafondLien !== null ? provenanceId : null, participant?.id ?? null),
    lireExistants(supabase, edition.id, declaration.fichiers.map((f) => f.cle)),
    lirePhotosDeLaPersonne(supabase, edition.id, personneDuContexte(ctx), declaration.fichiers.map((f) => f.nom)),
  ]);
  if (!comptes || !existants || !photosDeLaPersonne) {
    await noterEchec(supabase, edition.id, "declaration", { etape: "lecture", n: declaration.fichiers.length });
    return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  }
  const place = placeRestante(edition, { role, sansPlafond, plafondLien, dejaParAppareil: comptes.parAppareil }, comptes.total);
  const decisions = planDeclaration(declaration.fichiers, existants, place, ctx, photosDeLaPersonne);

  /* Les nouvelles s'écrivent en UNE insertion : 25 allers-retours de moins. */
  const ids = new Map<string, string>();
  const sansAccord = declaration.fichiers
    .filter((f, i) => decisions[i].sorte === "nouvelle")
    .map((f) => {
      const id = randomUUID();
      ids.set(f.cle, id);
      return {
        id,
        edition_id: edition.id,
        r2_key: clePhoto(edition.id, id, f.type),
        cle_fichier: f.cle,
        nom_origine: f.nom,
        mime: f.type,
        ordre: f.ordre,
        provenance_id: provenanceId,
        provenance_type: provenanceType,
        role_deposant: role,
        deposant,
        appareil_id: appareil,
        /* Prise sur le moment (10/12) : l'heure du téléphone ; une date dans la photo la remplacera à la lecture. */
        ...(f.prise ? { prise_le: f.prise } : {}),
        /* La personne (20261023) : seulement quand elle est connue, donc la migration passée. */
        ...(participant ? { participant_id: participant.id } : {}),
      };
    });
  const lignes = sansAccord.map((l) => ({ ...l, ...champsAccord }));
  if (lignes.length) {
    let { error } = await supabase.from("collectif_photos").insert(lignes);
    if (error && colonneAbsente(error.code) && "accord_version" in champsAccord) {
      /* Le repli tant que Mathias n'a pas appliqué la migration : le refus
         sans accord tient déjà, mais l'accord n'est PAS enregistré, et on le
         dit à chaque lot. */
      console.error(`[collectif] accord du participant NON enregistré : ${MIGRATION_ACCORD} absente`);
      ({ error } = await supabase.from("collectif_photos").insert(sansAccord));
    }
    if (error) {
      /* Deux onglets ont déclaré le même fichier en même temps : le lot se
         rejoue, et la reprise le reconnaîtra. */
      if (error.code === "23505") return NextResponse.json({ error: "reessayer" }, { status: 409 });
      console.error("[collectif] déclaration non écrite", error.code, error.message);
      await noterEchec(supabase, edition.id, "declaration", { etape: "ecriture", code: error.code, n: lignes.length });
      return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
    }
  }

  /* ── les photos qui reviennent de la corbeille (21/10) : APRÈS l'insertion (un lot refusé ne
     restaure rien), conditionnées à `supprimee_par = 'auteur'`, journalisées `par: "auteur"`.
     Revenue sur CE lien, sa place a été tranchée avec les nouvelles ; revenue sur un AUTRE lien
     (son album d'origine), elle se tranche avec la place de SON lien, relue après nos écritures. */
  const restaurees = new Set<string>();
  const refusAilleurs = new Map<string, RaisonPlafond>();
  const lienDisparu = new Set<string>();
  const restaurerDes = async (photoIds: string[]) => {
    if (!photoIds.length) return;
    const r = await restaurer(supabase, edition.id, photoIds, null, { par: "auteur" });
    if (r.statut !== "ok") {
      console.error("[collectif] photos choisies de nouveau non restaurées", r.statut === "erreur" ? r.code : "migration absente");
      await noterEchec(supabase, edition.id, "corbeille", { etape: "ecriture", code: r.statut === "erreur" ? r.code : null, n: photoIds.length });
      return;
    }
    for (const id of r.valeur.ids) restaurees.add(id);
  };
  const aRestaurer = decisions.filter((d): d is Extract<Decision, { sorte: "restaurer" }> => d.sorte === "restaurer");
  const liens = await libellesDes([
    ...decisions.map((d) => (d.sorte === "deja" && d.ou === "lien" ? (d.lienId ?? null) : null)),
    ...aRestaurer.filter((d) => !d.ici).map((d) => d.lienId),
  ]);
  await restaurerDes(aRestaurer.filter((d) => d.ici).map((d) => d.id));
  const ailleurs = new Map<string, { lienId: string | null; ids: string[] }>();
  for (const d of aRestaurer.filter((x) => !x.ici)) {
    const g = ailleurs.get(d.lienId ?? "") ?? { lienId: d.lienId, ids: [] };
    g.ids.push(d.id);
    ailleurs.set(d.lienId ?? "", g);
  }
  for (const g of ailleurs.values()) {
    const origine = g.lienId ? liens?.get(g.lienId) : null;
    /* Son lien n'existe plus (supprimé par le responsable) : elle ne revient pas dans un album mort. */
    if (g.lienId && liens && (!origine || origine.retire_le)) {
      for (const id of g.ids) lienDisparu.add(id);
      continue;
    }
    if (g.lienId && !origine) continue;
    const placeOrigine = await placeDuParticipant(supabase, edition, origine ?? null, appareil, participant?.id ?? null, maintenant);
    if (!placeOrigine) continue;
    const t = trancherLot(g.ids.length, placeOrigine);
    for (const id of g.ids.slice(t.acceptees)) refusAilleurs.set(id, t.raison ?? "plafond_total");
    await restaurerDes(g.ids.slice(0, t.acceptees));
  }

  const resultats = await Promise.all(
    declaration.fichiers.map(async (f, i) => {
      const d = decisions[i];
      /* À la corbeille (20261023) : elle ne repart pas ; `corbeille` le dit à la page. Où elle
         était (`ou`, et le libellé du lien quand c'est un autre lien de l'édition). */
      if (d.sorte === "deja") return { cle: f.cle, deja: true, photoId: d.id, ...(d.corbeille ? { corbeille: true } : {}), ...(d.ou ? { ou: d.ou, lien: d.ou === "lien" ? libelleDe(liens, d.lienId) : null } : {}) };
      if (d.sorte === "double") return { cle: f.cle, double: true };
      /* La phrase suit le registre de l'édition (T-195) : « Tu as atteint… » sur une édition au tu. */
      if (d.sorte === "refusee") return { cle: f.cle, erreur: d.raison, message: messagePlafond(d.raison, edition.registre), ...(d.corbeille ? { corbeille: true } : {}) };
      if (d.sorte === "restaurer") {
        if (restaurees.has(d.id)) return { cle: f.cle, deja: true, photoId: d.id, restauree: true, ou: "restauree", ici: d.ici, lien: d.ici ? null : libelleDe(liens, d.lienId) };
        const raison = refusAilleurs.get(d.id);
        /* Plus de place sur son lien : elle reste à la corbeille, et la phrase du plafond le dit. */
        if (raison) return { cle: f.cle, erreur: raison, message: messagePlafond(raison, edition.registre), corbeille: true };
        if (lienDisparu.has(d.id)) return { cle: f.cle, deja: true, photoId: d.id, corbeille: true, ou: "supprimee", lien: null };
        return { cle: f.cle, erreur: "restauration", message: edition.registre === "ecole_tu" ? "Cette photo n'a pas pu revenir : réessaie." : "Cette photo n'a pas pu revenir : réessayez." };
      }
      const photoId = d.sorte === "reprise" ? d.id : (ids.get(f.cle) as string);
      const key = d.sorte === "reprise" ? d.r2_key : clePhoto(edition.id, photoId, f.type);
      const vignetteKey = cleVignette(edition.id, photoId);
      /* 5A (26/10) : la version moyenne d'« Agrandir », à côté de la vignette, sous le même genre de plafond. */
      const [url, urlVignette, urlMoyenne] = await Promise.all([
        signerPut(key, f.type, f.taille),
        f.tailleVignette && f.tailleVignette <= MAX_VIGNETTE_BYTES
          ? signerPut(vignetteKey, MIME_VIGNETTE, f.tailleVignette)
          : Promise.resolve(null),
        moyenneSignable(f.tailleMoyenne) ? signerPut(cleMoyenne(edition.id, photoId), MIME_MOYENNE, f.tailleMoyenne) : Promise.resolve(null),
      ]);
      return { cle: f.cle, photoId, url, urlVignette, urlMoyenne };
    })
  );

  /* La place après ce lot : les nouvelles et les photos revenues sur CE lien la consomment ; une
     photo revenue sur un AUTRE lien pèse sur le total (et sur un plafond compté sur toute
     l'édition) : la place se relit alors. */
  const revenuesIci = aRestaurer.filter((d) => d.ici && restaurees.has(d.id)).length;
  let placeApres: number | null = place.illimitee ? null : Math.max(0, place.place - lignes.length - revenuesIci);
  if (aRestaurer.some((d) => !d.ici && restaurees.has(d.id))) {
    const relus = await compterPourPlafondNet(supabase, edition.id, appareil, maintenant, plafondLien !== null ? provenanceId : null, participant?.id ?? null);
    if (relus) {
      const relue = placeRestante(edition, { role, sansPlafond, plafondLien, dejaParAppareil: relus.parAppareil }, relus.total);
      placeApres = relue.illimitee ? null : relue.place;
    }
  }
  const reponse = NextResponse.json({
    resultats: [...resultats, ...declaration.refus.map((r) => ({ nom: r.nom, erreur: r.erreur }))],
    place: placeApres,
  });
  if (!appareilLu) {
    reponse.cookies.set(COOKIE_APPAREIL, appareil, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return reponse;
}
