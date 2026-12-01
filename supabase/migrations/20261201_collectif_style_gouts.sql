-- ════════════════════════════════════════════════════════════════════════
-- LOT 2, TRANCHE 1 : LE STYLE OUVERT ÉDITION PAR ÉDITION, ET « VOS GOÛTS »
-- (Édition collective, maquette du 24/11 validée par Mathias).
--
-- APPLIQUÉE EN PRODUCTION le 01/12/2026 (accord de Mathias dans la conversation, par le
-- MCP Supabase), VÉRIFIÉE EN SQL : trois colonnes, nullables, sans défaut ; 0 édition sur 3
-- avec une valeur. Écrite le même jour par Claude Code. À l'origine : Mathias l'applique
-- lui-même (supabase/CLAUDE.md, « la règle d'or des migrations »).
--
-- Trois colonnes sur `collectif_editions`, et rien d'autre. Strictement
-- additive, nullable, SANS valeur par défaut : appliquée sur une base pleine,
-- aucune ligne ne change. Ni l'état de l'édition, ni ses `check`, ni
-- l'interrupteur global `COLLECTIF_STYLES` ne bougent.
--
-- 1. `style_ouvert_le` : l'instant où l'atelier a ouvert le Style de CETTE
--    édition (bouton de la fiche, route admin de l'édition). `null` = fermé.
-- 2. `gouts` : les huit réponses du responsable (« Vos goûts »), forme lue par
--    `lireGouts` (src/lib/collectif/gouts.ts). `null` = rien dit.
-- 3. `gouts_maj_le` : la dernière écriture des goûts. Sert aussi de verrou
--    optimiste à la route (deux gestes rapides ne s'écrasent pas).
--
-- ── SANS ELLE ──────────────────────────────────────────────────────────
--   — en LECTURE : `chargerAcces` et `chargerEdition` lisent `select("*")` ;
--     les trois clés sont simplement absentes (`undefined`) : Style fermé,
--     rien dit. Rien ne casse.
--   — en ÉCRITURE : PAS DE REPLI. `POST /api/collectif/gouts` et « Ouvrir le
--     Style » de la fiche répondent 503 `migration_style_absente` en nommant
--     ce fichier. Un repli effacerait les goûts en silence.
--
-- ── VÉRIFIER QU'ELLE EST PASSÉE, PUIS QUE LA DONNÉE ARRIVE ──────────────
--   select column_name, data_type, is_nullable, column_default
--     from information_schema.columns
--    where table_schema = 'public' and table_name = 'collectif_editions'
--      and column_name in ('style_ouvert_le', 'gouts', 'gouts_maj_le')
--    order by column_name;
--   -- attendu : trois lignes, (jsonb | timestamp with time zone), YES, null
--
--   select count(*) filter (where style_ouvert_le is not null) as style_ouvert,
--          count(*) filter (where gouts is not null) as avec_gouts,
--          count(*) as toutes
--     from public.collectif_editions;
--   -- attendu juste après : style_ouvert = 0, avec_gouts = 0 (aucune ligne n'a bougé)
--
--   -- puis, sur une édition d'ESSAI (jamais celle d'un vrai client) : « Ouvrir le
--   -- Style » depuis la fiche, une réponse donnée depuis le lien du responsable :
--   select id, style_ouvert_le, gouts, gouts_maj_le
--     from public.collectif_editions where id = '<id de l''édition d''essai>';
--   -- attendu : style_ouvert_le posé, gouts non vide, gouts_maj_le récent.
--   -- Vide = la donnée n'arrive pas (cache PostgREST ? `notify pgrst, 'reload schema';`).
-- ════════════════════════════════════════════════════════════════════════

begin;

alter table public.collectif_editions
  add column if not exists style_ouvert_le timestamptz;

alter table public.collectif_editions
  add column if not exists gouts jsonb;

alter table public.collectif_editions
  add column if not exists gouts_maj_le timestamptz;

comment on column public.collectif_editions.style_ouvert_le is
  'Le Style ouvert par l''atelier pour CETTE édition (lot 2, 01/12/2026) ; null = fermé. Indépendant de COLLECTIF_STYLES et de l''état.';

comment on column public.collectif_editions.gouts is
  'Vos goûts, dits par le responsable (lot 2, 01/12/2026) ; null = rien dit. Forme relue par lireGouts (gouts.ts) : '
  '{ "duels": { "dense"|"texte"|"couleur"|"typo"|"rythme"|"recit": 0 | 1 | "passe" }, '
  '"mur": [clés de pages aimées parmi les douze du mur], "mur_fini": true|false, '
  '"texte": "photos"|"peu"|"beaucoup"|null }. Une clé absente = question pas encore vue.';

comment on column public.collectif_editions.gouts_maj_le is
  'Dernière écriture de gouts (lot 2, 01/12/2026) ; verrou optimiste de POST /api/collectif/gouts.';

-- PostgREST relit le schéma : sans cela, les colonnes répondent 42703 / PGRST204
-- jusqu'au prochain rechargement.
notify pgrst, 'reload schema';

commit;
