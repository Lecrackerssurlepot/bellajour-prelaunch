-- Cartes offertes illimitées (26/12/2026, décision de Mathias) : une carte
-- qui paie TOUTE la commande d'un numéro (magazines, exemplaires et port),
-- sans reste au compte. Créée à la main par l'atelier, jamais vendue : pas de
-- session Stripe, `stripe_session_id` porte `offerte:<token>`.
--
-- Le montant n'a pas de sens avant usage : on y pose 20000 (le plafond de
-- la contrainte), jamais affiché. À la consommation, le code remplace le
-- montant par ce que la carte a vraiment payé (cf. consommerCarteEtCredit),
-- ce qui peut dépasser 200 € avec des exemplaires : la contrainte de montant
-- est donc relâchée pour les seules cartes illimitées.
--
-- Vérification :
--   select column_name from information_schema.columns
--    where table_name = 'cartes_cadeau' and column_name = 'illimitee';
--   select pg_get_constraintdef(oid) from pg_constraint
--    where conname = 'cartes_cadeau_montant_centimes_check';

begin;

alter table public.cartes_cadeau
  add column if not exists illimitee boolean not null default false;

alter table public.cartes_cadeau drop constraint if exists cartes_cadeau_montant_centimes_check;
alter table public.cartes_cadeau add constraint cartes_cadeau_montant_centimes_check
  check (
    (montant_centimes between 2000 and 20000)
    or (illimitee and montant_centimes > 0)
  );

commit;
