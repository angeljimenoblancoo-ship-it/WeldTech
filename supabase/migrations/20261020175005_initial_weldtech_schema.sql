-- WeldTech initial schema.
-- Parameter values are intentionally not seeded until they are verified against
-- manufacturer data and the applicable welding procedure.

create extension if not exists pgcrypto;

create table if not exists public.weld_processes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.weld_materials (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  material_group text not null,
  standard text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.weld_consumables (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  process_id uuid not null references public.weld_processes(id),
  classification text not null,
  diameter_mm numeric(6,2),
  diameter_in numeric(6,4),
  manufacturer text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.weld_positions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  weld_type text not null check (weld_type in ('fillet', 'groove', 'both')),
  active boolean not null default true
);

create table if not exists public.weld_joint_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  active boolean not null default true
);

create table if not exists public.weld_sources (
  id uuid primary key default gen_random_uuid(),
  source_type text not null check (source_type in ('standard', 'manufacturer_datasheet', 'procedure', 'other')),
  title text not null,
  publisher text,
  edition text,
  url text,
  document_reference text,
  verified_at date,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.weld_recommendations (
  id uuid primary key default gen_random_uuid(),
  process_id uuid not null references public.weld_processes(id),
  material_id uuid not null references public.weld_materials(id),
  consumable_id uuid not null references public.weld_consumables(id),
  position_id uuid not null references public.weld_positions(id),
  joint_type_id uuid not null references public.weld_joint_types(id),
  thickness_min_mm numeric(7,3) not null check (thickness_min_mm > 0),
  thickness_max_mm numeric(7,3) not null check (thickness_max_mm >= thickness_min_mm),
  current_min_a numeric(7,2),
  current_max_a numeric(7,2),
  voltage_min_v numeric(7,2),
  voltage_max_v numeric(7,2),
  polarity text,
  shielding_gas text,
  gas_flow_min_l_min numeric(7,2),
  gas_flow_max_l_min numeric(7,2),
  wire_feed_min_m_min numeric(7,2),
  wire_feed_max_m_min numeric(7,2),
  travel_speed_min_mm_min numeric(8,2),
  travel_speed_max_mm_min numeric(8,2),
  technique_notes text,
  status text not null default 'draft' check (status in ('draft', 'verified', 'retired')),
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_min_a is null or current_max_a is null or current_max_a >= current_min_a),
  check (voltage_min_v is null or voltage_max_v is null or voltage_max_v >= voltage_min_v),
  check (gas_flow_min_l_min is null or gas_flow_max_l_min is null or gas_flow_max_l_min >= gas_flow_min_l_min),
  check (wire_feed_min_m_min is null or wire_feed_max_m_min is null or wire_feed_max_m_min >= wire_feed_min_m_min),
  check (travel_speed_min_mm_min is null or travel_speed_max_mm_min is null or travel_speed_max_mm_min >= travel_speed_min_mm_min)
);

create table if not exists public.weld_recommendation_sources (
  recommendation_id uuid not null references public.weld_recommendations(id) on delete cascade,
  source_id uuid not null references public.weld_sources(id),
  primary key (recommendation_id, source_id)
);

create index if not exists weld_recommendations_lookup_idx
  on public.weld_recommendations (process_id, material_id, position_id, joint_type_id, status);
create index if not exists weld_consumables_process_idx
  on public.weld_consumables (process_id, active);

create or replace function public.weldtech_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists weld_recommendations_updated_at on public.weld_recommendations;
create trigger weld_recommendations_updated_at
before update on public.weld_recommendations
for each row execute function public.weldtech_set_updated_at();

alter table public.weld_processes enable row level security;
alter table public.weld_materials enable row level security;
alter table public.weld_consumables enable row level security;
alter table public.weld_positions enable row level security;
alter table public.weld_joint_types enable row level security;
alter table public.weld_sources enable row level security;
alter table public.weld_recommendations enable row level security;
alter table public.weld_recommendation_sources enable row level security;

-- Public users can read active catalog records and only verified recommendations.
create policy "Public read active processes" on public.weld_processes for select using (active);
create policy "Public read active materials" on public.weld_materials for select using (active);
create policy "Public read active consumables" on public.weld_consumables for select using (active);
create policy "Public read active positions" on public.weld_positions for select using (active);
create policy "Public read active joints" on public.weld_joint_types for select using (active);
create policy "Public read active sources" on public.weld_sources for select using (active);
create policy "Public read verified recommendations" on public.weld_recommendations for select using (status = 'verified');
create policy "Public read verified recommendation sources" on public.weld_recommendation_sources
  for select using (
    exists (
      select 1 from public.weld_recommendations r
      where r.id = recommendation_id and r.status = 'verified'
    )
  );

-- Admins are identified by a trusted JWT app_metadata role claim.
-- Never grant admin using user-editable user_metadata.
create policy "Admins manage processes" on public.weld_processes for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins manage materials" on public.weld_materials for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins manage consumables" on public.weld_consumables for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins manage positions" on public.weld_positions for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins manage joints" on public.weld_joint_types for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins manage sources" on public.weld_sources for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins manage recommendations" on public.weld_recommendations for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins manage recommendation sources" on public.weld_recommendation_sources for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

grant select on public.weld_processes, public.weld_materials, public.weld_consumables,
  public.weld_positions, public.weld_joint_types, public.weld_sources,
  public.weld_recommendations, public.weld_recommendation_sources to anon, authenticated;
grant insert, update, delete on public.weld_processes, public.weld_materials,
  public.weld_consumables, public.weld_positions, public.weld_joint_types,
  public.weld_sources, public.weld_recommendations,
  public.weld_recommendation_sources to authenticated;

insert into public.weld_processes (code, name, description) values
  ('SMAW', 'Electrodo revestido', 'Soldadura por arco con electrodo revestido'),
  ('GMAW', 'Alambre con gas de protección', 'Soldadura por arco con alambre continuo y gas de protección')
on conflict (code) do nothing;

insert into public.weld_materials (code, name, material_group, standard) values
  ('ASTM-A36', 'Acero al carbono ASTM A36', 'Acero al carbono', 'ASTM A36')
on conflict (code) do nothing;

insert into public.weld_positions (code, name, weld_type) values
  ('1F', 'Filete plano', 'fillet'),
  ('2F', 'Filete horizontal', 'fillet'),
  ('3F', 'Filete vertical', 'fillet'),
  ('4F', 'Filete sobrecabeza', 'fillet')
on conflict (code) do nothing;

insert into public.weld_joint_types (code, name) values
  ('FILLET', 'Filete'),
  ('TEE', 'Unión en T'),
  ('EDGE', 'Unión en borde')
on conflict (code) do nothing;

insert into public.weld_consumables (code, process_id, classification, diameter_mm, diameter_in)
select 'E6011-1_8', id, 'E6011', 3.2, 0.125 from public.weld_processes where code = 'SMAW'
on conflict do nothing;
insert into public.weld_consumables (code, process_id, classification, diameter_mm, diameter_in)
select 'E7018-1_8', id, 'E7018', 3.2, 0.125 from public.weld_processes where code = 'SMAW'
on conflict do nothing;
insert into public.weld_consumables (code, process_id, classification, diameter_mm)
select 'ER70S6-0_8', id, 'ER70S-6', 0.8 from public.weld_processes where code = 'GMAW'
on conflict do nothing;
insert into public.weld_consumables (code, process_id, classification, diameter_mm)
select 'ER70S6-1_0', id, 'ER70S-6', 1.0 from public.weld_processes where code = 'GMAW'
on conflict do nothing;
