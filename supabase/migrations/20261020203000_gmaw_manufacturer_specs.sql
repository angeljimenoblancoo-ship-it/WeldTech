-- Add product-specific GMAW operating ranges without presenting them as WPS recommendations.
alter table public.weld_consumable_specs
  add column if not exists current_min_a numeric(7,2),
  add column if not exists current_max_a numeric(7,2),
  add column if not exists voltage_min_v numeric(7,2),
  add column if not exists voltage_max_v numeric(7,2);

alter table public.weld_consumable_specs
  add constraint weld_consumable_specs_current_range_check
    check (current_min_a is null or current_max_a is null or current_max_a >= current_min_a),
  add constraint weld_consumable_specs_voltage_range_check
    check (voltage_min_v is null or voltage_max_v is null or voltage_max_v >= voltage_min_v);

update public.weld_consumables
set manufacturer = 'ESAB — SOLDAMIG ER70S-6'
where code in ('ER70S6-0_8', 'ER70S6-1_0') and manufacturer is null;

with source_row as (
  insert into public.weld_sources
    (source_type, title, publisher, edition, url, document_reference, verified_at, notes, active)
  select
    'manufacturer_datasheet',
    'SOLDAMIG ER70S-6 — rangos por diámetro',
    'ESAB Perú',
    'Página de producto consultada el 2026-10-20',
    'https://esab.com/pe/sam_es/products-solutions/product/filler-metals/mild-steel/mig-wires-tig-rods-gmaw-gtaw/soldamig-er70s-6/',
    'Sección Depósito; diámetro 0.8 mm y 1.0 mm',
    current_date,
    'Fuente del fabricante para el producto SOLDAMIG ER70S-6. Publica rangos de corriente y tensión por diámetro y corriente CC(+). No especifica en esta ficha gas de protección ni velocidad de alimentación para estos diámetros.',
    true
  where not exists (
    select 1 from public.weld_sources
    where url = 'https://esab.com/pe/sam_es/products-solutions/product/filler-metals/mild-steel/mig-wires-tig-rods-gmaw-gtaw/soldamig-er70s-6/'
  )
  returning id
), selected_source as (
  select id from source_row
  union all
  select id from public.weld_sources
  where url = 'https://esab.com/pe/sam_es/products-solutions/product/filler-metals/mild-steel/mig-wires-tig-rods-gmaw-gtaw/soldamig-er70s-6/'
), consumable_ranges as (
  select code, 80::numeric as current_min_a, 160::numeric as current_max_a,
         17::numeric as voltage_min_v, 21::numeric as voltage_max_v
  from (values ('ER70S6-0_8'::text)) as c(code)
  union all
  select code, 90, 190, 18, 24
  from (values ('ER70S6-1_0'::text)) as c(code)
)
insert into public.weld_consumable_specs
  (consumable_id, source_id, position_scope, current_min_a, current_max_a,
   voltage_min_v, voltage_max_v, polarity, technique_notes, status, verified_by, verified_at)
select
  c.id,
  s.id,
  null,
  r.current_min_a,
  r.current_max_a,
  r.voltage_min_v,
  r.voltage_max_v,
  'CC(+)',
  format('SOLDAMIG ER70S-6 de %s mm: ESAB Perú publica %s–%s A y %s–%s V; polaridad indicada: CC(+). Estos rangos de producto no constituyen una recomendación para la combinación específica de material, espesor, junta y posición seleccionada ni sustituyen un WPS aprobado.', c.diameter_mm, r.current_min_a, r.current_max_a, r.voltage_min_v, r.voltage_max_v),
  'verified',
  'ESAB Perú product specification',
  now()
from consumable_ranges r
join public.weld_consumables c on c.code = r.code
cross join selected_source s
on conflict (consumable_id, source_id) do update set
  position_scope = excluded.position_scope,
  current_min_a = excluded.current_min_a,
  current_max_a = excluded.current_max_a,
  voltage_min_v = excluded.voltage_min_v,
  voltage_max_v = excluded.voltage_max_v,
  polarity = excluded.polarity,
  technique_notes = excluded.technique_notes,
  status = excluded.status,
  verified_by = excluded.verified_by,
  verified_at = excluded.verified_at;
