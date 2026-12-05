-- ════════════════════════════════════════════════════════════════════════════
-- LOT 2, TRANCHE 3 : LA PROPOSITION DE STYLE D'UN MAGAZINE
-- (Édition collective, maquette du 24/11 validée par Mathias).
--
-- APPLIQUÉE le 01/12 avec l'accord de Mathias, vérifiée en SQL (14 colonnes, RLS, 0 ligne). Mathias l'applique lui-même
-- (supabase/CLAUDE.md, « la règle d'or des migrations »), jamais d'ici.
--
-- Une table NEUVE, et rien d'autre : `collectif_propositions_style`, UNE ligne par
-- magazine. Aucune table existante ne bouge, aucune ligne n'est écrite. Ni l'état de
-- l'édition (`collectif_editions.etat`), ni ses `check`, ne changent : l'état de la
-- proposition (à préparer, brouillon, publiée, validée) se DÉRIVE de ses dates
-- (`etatProposition`, src/lib/collectif/propositionStyle.ts).
--
--   - `contenu` : ce que l'atelier compose, relu par `lireProposition` (jamais cru) :
--     { "ambiances": [{ "cle", "nom", "palette": { "style_id", "cle" } | null,
--                       "typo": { "style_id" } | null }],          (trois au plus)
--       "premiere": "<clé de l'ambiance montrée en premier>",
--       "titre": "…",                                              (22 caractères)
--       "couvertures": ["<id de collectif_photos>", …],            (trois au plus)
--       "deroule": [{ "cle", "nom", "repere", "pages", "densite": "aeree"|"equilibree"|"dense",
--                     "phrase", "photos": ["<id de collectif_photos>", …] }] }
--     Les palettes et les typographies sont celles de `collectif_styles` (par
--     référence) : aucune couleur libre, aucune police servie.
--   - `choix` : RÉSERVÉ AU CLIENT (tranche 4, aucune route ne l'écrit encore) :
--     { "ambiance", "couverture", "titre", "autres_styles" }, relu par `lireChoix`.
--     `null` = le client n'a rien choisi.
--   - `publiee_le` / `publiee_par` : le geste « Publier au client » de l'atelier ;
--     `null` = brouillon. « Remettre en brouillon » les vide (tant que non validée).
--   - `validee_le` / `validee_par` : la validation du client (tranche 4). La base
--     refuse une validation sans publication (`collectif_propositions_style_validee_publiee`).
--   - `version` : le verrou optimiste (chaque écriture l'augmente de 1 ; l'écran
--     renvoie celle qu'il a lue). Un entier plutôt qu'un horodatage : l'égalité d'un
--     `timestamptz` relu par PostgREST (microsecondes, fuseau) se joue mal en filtre.
--   - `maj_le` / `maj_par` : posés par le code à chaque écriture (aucun trigger).
--   - `edition_id` : redondant avec le magazine, pour lire une édition d'un coup
--     (l'espace du client, le gel des goûts) ; le code vérifie que le magazine est
--     bien de cette édition avant d'écrire.
--
-- Aucun chiffre par défaut sinon `version` (1 à la création) : ni pages, ni
-- dates. Atomique (begin / commit) et rejouable (`if not exists`). RLS activée sans
-- politique, fermée à `anon` et `authenticated` : tout passe par la service key.
--
-- ── SANS ELLE ──────────────────────────────────────────────────────────
--   — en LECTURE (fiche, espace du client, route des goûts) : PGRST205 / 42P01 qui
--     nomme la table = « pas de proposition » (à préparer, rien de publié, les
--     goûts restent modifiables). Rien ne casse.
--   — en ÉCRITURE (enregistrer, publier, remettre en brouillon) : 503
--     `migration_proposition_style_absente` qui nomme ce fichier. Pas de repli.
--
-- ── VÉRIFIER QU'ELLE EST PASSÉE (lecture seule) ─────────────────────────
--   select column_name, data_type, is_nullable, column_default
--     from information_schema.columns
--    where table_schema = 'public' and table_name = 'collectif_propositions_style'
--    order by ordinal_position;
--   -- attendu : 14 colonnes ; contenu jsonb NOT NULL sans défaut ; choix jsonb nullable ;
--   --           version integer NOT NULL défaut 1
--
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--    where conrelid = 'public.collectif_propositions_style'::regclass order by conname;
--   -- attendu : la clé primaire, les deux clés étrangères (on delete cascade),
--   --           unique (magazine_id), check validee_publiee, check version >= 1
--
--   select relrowsecurity from pg_class where oid = 'public.collectif_propositions_style'::regclass;
--   -- attendu : true
--
--   select count(*) from public.collectif_propositions_style;
--   -- attendu juste après : 0
--
-- ── PUIS QUE LA DONNÉE ARRIVE (sur une édition d'ESSAI, jamais celle d'un vrai client) ──
--   -- « Enregistrer le brouillon » depuis la fiche, puis « Publier au client » :
--   select magazine_id, version, publiee_le, publiee_par, jsonb_array_length(contenu->'ambiances') as ambiances,
--          contenu->>'titre' as titre, jsonb_array_length(contenu->'deroule') as temps
--     from public.collectif_propositions_style where edition_id = '<id de l''édition d''essai>';
--   -- attendu : une ligne par magazine préparé, version qui monte à chaque écriture,
--   --           publiee_le posé après « Publier », vidé après « Remettre en brouillon ».
--   select type, payload from public.collectif_evenements
--    where edition_id = '<id de l''édition d''essai>' and type like 'proposition_style_%' order by created_at desc;
--   -- attendu : proposition_style_publiee / proposition_style_depubliee.
--   -- Vide alors que l'écran dit « publiée » = cache PostgREST : `notify pgrst, 'reload schema';`.
-- ════════════════════════════════════════════════════════════════════════════

begin;

create table if not exists public.collectif_propositions_style (
  id           uuid primary key default gen_random_uuid(),
  edition_id   uuid not null references public.collectif_editions(id) on delete cascade,
  magazine_id  uuid not null references public.collectif_magazines(id) on delete cascade,
  -- ce que l'atelier compose (forme relue par lireProposition, propositionStyle.ts)
  contenu      jsonb not null,
  -- réservé au client (tranche 4) ; null = rien choisi
  choix        jsonb,
  -- le verrou optimiste : +1 à chaque écriture
  version      integer not null default 1,
  publiee_le   timestamptz,
  publiee_par  text,
  validee_le   timestamptz,
  validee_par  text,
  created_at   timestamptz not null default now(),
  maj_le       timestamptz not null default now(),
  cree_par     text not null,
  maj_par      text,

  constraint collectif_propositions_style_magazine_unique unique (magazine_id),
  constraint collectif_propositions_style_validee_publiee check (validee_le is null or publiee_le is not null),
  constraint collectif_propositions_style_version check (version >= 1)
);

create index if not exists collectif_propositions_style_edition_idx
  on public.collectif_propositions_style (edition_id);

alter table public.collectif_propositions_style enable row level security;
revoke all on public.collectif_propositions_style from anon, authenticated;

comment on table public.collectif_propositions_style is
  'La proposition de style d''un magazine (lot 2, 01/12/2026) : une ligne par magazine. État DÉRIVÉ des dates (propositionStyle.ts) : '
  'aucune ligne = à préparer, publiee_le null = brouillon, publiée, validée. contenu = l''atelier ; choix = le client (tranche 4).';

comment on column public.collectif_propositions_style.contenu is
  'Ce que l''atelier compose, relu par lireProposition : { ambiances: [{ cle, nom, palette: { style_id, cle } | null, typo: { style_id } | null }], '
  'premiere, titre, couvertures: [ids de collectif_photos], deroule: [{ cle, nom, repere, pages, densite, phrase, photos }] }.';

comment on column public.collectif_propositions_style.choix is
  'Réservé au client (tranche 4) : { ambiance, couverture, titre, autres_styles }, relu par lireChoix. null = rien choisi.';

comment on column public.collectif_propositions_style.version is
  'Verrou optimiste : chaque écriture l''augmente de 1, l''écran renvoie la version lue.';

-- PostgREST relit le schéma : sans cela, la table répond PGRST205 jusqu'au
-- prochain rechargement.
notify pgrst, 'reload schema';

commit;
