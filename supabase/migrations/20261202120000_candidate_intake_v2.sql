-- Candidate intake v2: Ausbildung-only form, eligibility-first.
-- Additive and idempotent. Apply BEFORE deploying the backend that sends the new
-- fields (the backend drops unset v2 fields, so old-form submissions keep working
-- either way, but a v2 submission needs these columns).

-- ---------------------------------------------------------------------------
-- Candidate profile additions (public.students)
-- ---------------------------------------------------------------------------
alter table public.students
  add column if not exists intake_version text,
  add column if not exists target_occupation text,
  add column if not exists german_certified boolean,
  add column if not exists region_flexibility text
    check (region_flexibility is null or region_flexibility in ('anywhere', 'prefer_region', 'fixed_city')),
  add column if not exists driving_licence boolean,
  add column if not exists passport_valid boolean;

comment on column public.students.target_occupation is
  'Slug from public.trades the candidate chose. trade_interests keeps the derived cluster for matching.';
comment on column public.students.german_certified is
  'True if the stated German level is backed by a certificate (Goethe, telc, ÖSD, ...). Self-reported until a document is checked.';

-- ---------------------------------------------------------------------------
-- Occupations offered in the form, ordered by demand
-- ---------------------------------------------------------------------------
create table if not exists public.trades (
  slug text primary key check (slug ~ '^[a-z0-9_]{1,60}$'),
  beruf text not null,
  trade_cluster text not null
    check (trade_cluster in ('hospitality', 'skilled_trades', 'logistics', 'care', 'other')),
  label_en text not null,
  label_es text not null,
  min_german_level text not null default 'B1'
    check (min_german_level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  needs_driving_licence boolean not null default false,
  demand_rank integer,
  active boolean not null default true,
  demand_source text,
  updated_at timestamptz not null default now()
);

comment on table public.trades is
  'Ausbildung occupations shown in the candidate form. demand_rank is a placeholder until refreshed from BA training-market statistics (unfilled places per occupation); set demand_source when you do.';

alter table public.trades enable row level security;
drop policy if exists "service role manages trades" on public.trades;
create policy "service role manages trades" on public.trades
  for all to service_role using (true) with check (true);

-- Seed must match DEFAULT_TRADES in backend/services/trades.py (tested).
-- on conflict do nothing: never overwrite a consultant's edits.
insert into public.trades
  (slug, beruf, trade_cluster, label_en, label_es, min_german_level, needs_driving_licence, demand_rank, active, demand_source)
values
  ('hotelfachmann', 'Hotelfachmann/-frau', 'hospitality', 'Hotel specialist', 'Especialista en hotelería', 'B1', false, 10, true, 'seed placeholder'),
  ('koch', 'Koch/Köchin', 'hospitality', 'Chef', 'Cocinero/a', 'B1', false, 20, true, 'seed placeholder'),
  ('restaurantfachmann', 'Fachmann/-frau für Restaurants und Veranstaltungsgastronomie', 'hospitality', 'Restaurant and events specialist', 'Especialista en restaurantes y eventos', 'B1', false, 30, true, 'seed placeholder'),
  ('anlagenmechaniker_shk', 'Anlagenmechaniker/in für Sanitär-, Heizungs- und Klimatechnik', 'skilled_trades', 'Plumbing, heating and air-conditioning technician', 'Técnico/a en fontanería, calefacción y climatización', 'B1', false, 40, true, 'seed placeholder'),
  ('elektroniker', 'Elektroniker/in', 'skilled_trades', 'Electronics technician', 'Técnico/a electrónico/a', 'B1', false, 50, true, 'seed placeholder'),
  ('mechatroniker', 'Mechatroniker/in', 'skilled_trades', 'Mechatronics technician', 'Técnico/a en mecatrónica', 'B1', false, 60, true, 'seed placeholder'),
  ('kfz_mechatroniker', 'Kfz-Mechatroniker/in', 'skilled_trades', 'Automotive mechatronics technician', 'Mecatrónico/a de automóviles', 'B1', false, 70, true, 'seed placeholder'),
  ('fachkraft_lagerlogistik', 'Fachkraft für Lagerlogistik', 'logistics', 'Warehouse logistics specialist', 'Especialista en logística de almacén', 'B1', false, 80, true, 'seed placeholder'),
  ('berufskraftfahrer', 'Berufskraftfahrer/in', 'logistics', 'Professional driver', 'Conductor/a profesional', 'B1', true, 90, true, 'seed placeholder'),
  ('pflegefachmann', 'Pflegefachmann/-frau', 'care', 'Nursing professional', 'Profesional de enfermería', 'B2', false, 5, false, 'seed placeholder')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Waitlist for people who want university or a work visa (not Ausbildung)
-- ---------------------------------------------------------------------------
alter table public.early_access_requests
  add column if not exists country text,
  add column if not exists source text;
