-- ════════════════════════════════════════════════════════════════════════════
-- LA BIBLIOTHÈQUE DE POLICES (atelier de style, temps 2)
--
-- APPLIQUÉE le 09/12 via le MCP sur accord explicite de Mathias (« valide les 2 »), vérifiée en SQL
-- (polices 17 colonnes, combos 9, RLS sans politique, 0 ligne).
--
-- Deux tables NEUVES, et rien d'autre : `polices` (un fichier de police par ligne,
-- les octets dans R2) et `combos` (titre + texte + légende). Aucune table existante
-- ne bouge, aucune ligne n'est écrite.
--
--   `polices` : UNE facette (famille + graisse + italique) = UN fichier.
--     - `fichier_cle` : la clé R2 (`polices/<id>/<aléa>.<ttf|otf>`), jamais écrasée.
--     - `empreinte` : sha256 des octets ; unique : le même fichier n'entre qu'une fois.
--     - `source` : `depot` (fichier déposé) ou `google` (rapatrié de Google Fonts).
--     - `licence_type` : ofl | apache | achetee | autre, ou null (pas encore saisie).
--       Une police ne sert AU CLIENT que si la licence est complète (type parmi
--       ofl, apache, achetee + nom + preuve) : `usageDeLaPolice`, src/lib/polices/regles.ts.
--       Sinon : essai interne seulement. La base ne le dérive pas, le code si.
--     - `mesures` : ce que le serveur a lu dans le fichier (noms, métriques, signes
--       présents, petites capitales, chasses au format de chassesPolices.ts).
--     - `etat` : actif | archive (on ne supprime jamais, ni la ligne ni le fichier).
--   `combos` : trois rôles, chacun une police de la bibliothèque, avec son corps
--     de référence et ses capitales.
--     - `code` : `TC-01`, `TC-02`… attribué par le code, unique, jamais renuméroté.
--     - `niveaux` : { titre|texte|legende: { police_id, corps, interligne, capitales, approche } }
--       relu par `lireNiveaux` (jamais cru).
--
-- RLS activée sans politique, fermée à `anon` et `authenticated` : tout passe par la
-- service key. Atomique (begin / commit) et rejouable (`if not exists`).
--
-- ── SANS ELLE ──────────────────────────────────────────────────────────
--   — en LECTURE (page Polices) : PGRST205 / 42P01 = « bibliothèque pas encore
--     ouverte », la page le dit, rien ne casse ailleurs (le catalogue du code reste).
--   — en ÉCRITURE (déposer, licence, combo) : 503 `migration_polices_absente`.
--
-- ── VÉRIFIER QU'ELLE EST PASSÉE (lecture seule) ─────────────────────────
--   select table_name, count(*) from information_schema.columns
--    where table_schema = 'public' and table_name in ('polices', 'combos') group by table_name;
--   -- attendu : polices 17, combos 9
--   select relname, relrowsecurity from pg_class where relname in ('polices', 'combos');
--   -- attendu : true, true
--   select count(*) from public.polices; select count(*) from public.combos;
--   -- attendu juste après : 0, 0
-- ════════════════════════════════════════════════════════════════════════════

begin;

create table if not exists public.polices (
  id uuid primary key default gen_random_uuid(),
  famille text not null check (length(famille) between 1 and 80),
  graisse integer not null check (graisse between 100 and 1000),
  italique boolean not null default false,
  format text not null check (format in ('ttf', 'otf')),
  fichier_cle text not null unique,
  octets integer not null check (octets > 0),
  empreinte text not null unique,
  source text not null check (source in ('depot', 'google')),
  licence_type text check (licence_type in ('ofl', 'apache', 'achetee', 'autre')),
  licence_nom text,
  licence_preuve text,
  mesures jsonb not null,
  etat text not null default 'actif' check (etat in ('actif', 'archive')),
  cree_le timestamptz not null default now(),
  cree_par text,
  maj_le timestamptz
);

create index if not exists polices_famille on public.polices (famille, graisse, italique);

create table if not exists public.combos (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^TC-[0-9]{2,3}$'),
  nom text not null check (length(nom) between 1 and 60),
  niveaux jsonb not null,
  note text,
  etat text not null default 'actif' check (etat in ('actif', 'archive')),
  cree_le timestamptz not null default now(),
  cree_par text,
  maj_le timestamptz
);

alter table public.polices enable row level security;
alter table public.combos enable row level security;
revoke all on public.polices from anon, authenticated;
revoke all on public.combos from anon, authenticated;

comment on table public.polices is 'Bibliothèque de polices de l''atelier : une facette par ligne, octets dans R2 (polices/…). Licence complète = usage client, sinon essai interne.';
comment on table public.combos is 'Combos typographiques TC-xx : titre, texte, légende, chacun une police de la bibliothèque.';

commit;

notify pgrst, 'reload schema';
