-- Keep manufacturer operating ranges separate from WPS/application-specific recommendations.
create table if not exists public.weld_consumable_specs (
  id uuid primary key default gen_random_uuid(),
  consumable_id uuid not null references public.weld_consumables(id) on delete cascade,
  source_id uuid not null references public.weld_sources(id),
  position_scope text,
  current_ac_min_a numeric(7,2),
  current_ac_max_a numeric(7,2),
  current_dc_min_a numeric(7,2),
  current_dc_max_a numeric(7,2),
  polarity text,
  technique_notes text,
  status text not null default 'draft' check (status in ('draft', 'verified', 'retired')),
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint weld_consumable_specs_ac_range_check
    check (current_ac_min_a is null or current_ac_max_a is null or current_ac_max_a >= current_ac_min_a),
  constraint weld_consumable_specs_dc_range_check
    check (current_dc_min_a is null or current_dc_max_a is null or current_dc_max_a >= current_dc_min_a),
  constraint weld_consumable_specs_consumable_source_unique unique (consumable_id, source_id)
);

create index if not exists weld_consumable_specs_lookup_idx
  on public.weld_consumable_specs (consumable_id, status);

alter table public.weld_consumable_specs enable row level security;
revoke all on public.weld_consumable_specs from anon, authenticated;
grant select on public.weld_consumable_specs to anon, authenticated;
grant insert, update, delete on public.weld_consumable_specs to authenticated;
grant select, insert, update, delete on public.weld_consumable_specs to service_role;

create policy "Read verified consumable specs"
  on public.weld_consumable_specs for select to anon, authenticated
  using (status = 'verified' or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins insert consumable specs"
  on public.weld_consumable_specs for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update consumable specs"
  on public.weld_consumable_specs for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete consumable specs"
  on public.weld_consumable_specs for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

update public.weld_consumables
set manufacturer = 'Lincoln Electric — Fleetweld 35'
where code = 'E6011-1_8' and manufacturer is null;

with source_row as (
  insert into public.weld_sources
    (source_type, title, publisher, edition, url, document_reference, verified_at, notes, active)
  select
    'manufacturer_datasheet',
    'Fleetweld 35 (E6011) — ficha técnica del electrodo',
    'Lincoln Electric',
    'Issue date 01/12',
    'https://ch-delivery.lincolnelectric.com/api/public/content/6c4c853aff804839b2e5f6ee777d7b6f?v=4e579668',
    'TYPICAL OPERATING PROCEDURES, p. 1; diámetro 1/8 in (3.2 mm)',
    current_date,
    'La ficha informa rangos típicos de operación del producto. No establece parámetros calificados para una junta o espesor específicos; validar con WPS y ficha vigente del producto.',
    true
  where not exists (
    select 1 from public.weld_sources
    where url = 'https://ch-delivery.lincolnelectric.com/api/public/content/6c4c853aff804839b2e5f6ee777d7b6f?v=4e579668'
  )
  returning id
), selected_source as (
  select id from source_row
  union all
  select id from public.weld_sources
  where url = 'https://ch-delivery.lincolnelectric.com/api/public/content/6c4c853aff804839b2e5f6ee777d7b6f?v=4e579668'
), consumable_row as (
  select id from public.weld_consumables where code = 'E6011-1_8'
)
insert into public.weld_consumable_specs
  (consumable_id, source_id, position_scope, current_ac_min_a, current_ac_max_a,
   current_dc_min_a, current_dc_max_a, polarity, technique_notes, status, verified_by, verified_at)
select
  c.id,
  s.id,
  'Todas las posiciones (según ficha del fabricante)',
  75, 120, 70, 110,
  'AC (preferida) / DC±',
  'Rangos típicos de corriente para Fleetweld 35 E6011 de 1/8 in (3.2 mm): AC 75–120 A y DC± 70–110 A. Esta ficha de producto no define por sí sola un WPS ni valida la combinación específica de material, espesor y junta seleccionada.',
  'verified',
  'Lincoln Electric product datasheet',
  now()
from consumable_row c cross join selected_source s
on conflict (consumable_id, source_id) do update set
  position_scope = excluded.position_scope,
  current_ac_min_a = excluded.current_ac_min_a,
  current_ac_max_a = excluded.current_ac_max_a,
  current_dc_min_a = excluded.current_dc_min_a,
  current_dc_max_a = excluded.current_dc_max_a,
  polarity = excluded.polarity,
  technique_notes = excluded.technique_notes,
  status = excluded.status,
  verified_by = excluded.verified_by,
  verified_at = excluded.verified_at;
