-- ════════════════════════════════════════════════════════════════════════
-- MISE EN PAGE, ÉTAPE 1 — LA LECTURE GARDÉE SUR LE SERVEUR (`mep_lectures`, D8 de D39, T-225)
--
-- ÉCRITE le 16/12/2026, APPLIQUÉE le 16/12/2026 via le MCP Supabase, sur l'accord explicite de Mathias, vérifiée en SQL.
--
-- Une lecture (les fiches des photos, les reprises, la fiche du projet, le temps et le prix) ne vit aujourd'hui que dans le navigateur qui
-- l'a faite : un autre poste, ou une mémoire vidée, et l'IA est à repayer. Ici, UNE ligne par dossier de particulier, la dernière lecture.
--
--   — `numero_id` = le dossier, clé primaire ; la ligne part AVEC lui (`on delete cascade`) ;
--   — `lecture` = le JSON relu par `lireLectureIA` avant toute écriture ET à chaque lecture ; aucune image, aucune identité (D29) ;
--   — la table est fermée (RLS sans policy) : tout passe par la route admin et la service key.
--
-- ── EFFACEMENT ──────────────────────────────────────────────────────────
-- La lecture DÉCRIT les photos d'un client : elle suit leur sort. La route n'en rend aucune pour un dossier dont les photos sont effacées ;
-- les deux effacements existants (`retentionLivres.ts`, `retentionAbandons.ts`) suppriment la ligne (`effacerLecture.ts`, fait le 16/12).
--
-- ── LE REPLI CÔTÉ CODE ──────────────────────────────────────────────────
-- Table neuve, tout ou rien. Sans elle, la route rend `{ lecture: null, garde: false }` et l'écran garde la lecture dans le navigateur,
-- comme aujourd'hui. Rien ne casse.
--
-- ── VÉRIFIER QU'ELLE EST PASSÉE ─────────────────────────────────────────
--   select column_name from information_schema.columns where table_schema = 'public' and table_name = 'mep_lectures' order by ordinal_position;
--   -- attendu : numero_id, lecture, photos, dollars, maj_le, par
--   select relrowsecurity from pg_class where oid = 'public.mep_lectures'::regclass;   -- attendu : true
-- ── PUIS QUE LA DONNÉE ARRIVE (après « Lire le projet ») ────────────────
--   select numero_id, photos, dollars, maj_le, par from public.mep_lectures order by maj_le desc limit 5;
-- ════════════════════════════════════════════════════════════════════════

begin;

create table if not exists public.mep_lectures (
  numero_id uuid primary key references public.numeros (id) on delete cascade,
  lecture   jsonb not null,
  photos    integer not null check (photos >= 0),
  dollars   numeric not null default 0,
  maj_le    timestamptz not null default now(),
  par       text
);

alter table public.mep_lectures enable row level security;
revoke all on public.mep_lectures from anon, authenticated;

commit;
