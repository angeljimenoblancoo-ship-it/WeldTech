-- Publish the project Word matrices as explicit, unverified project references.
-- They remain distinct from manufacturer-verified recommendations.
alter table public.weld_recommendations
  drop constraint if exists weld_recommendations_status_check;
alter table public.weld_recommendations
  add constraint weld_recommendations_status_check
  check (status in ('draft', 'verified', 'retired', 'project_reference'));

drop policy if exists "Read verified recommendations" on public.weld_recommendations;
create policy "Read verified and project references" on public.weld_recommendations
  for select to anon, authenticated
  using (status in ('verified', 'project_reference') or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Read verified recommendation sources" on public.weld_recommendation_sources;
create policy "Read verified and project recommendation sources" on public.weld_recommendation_sources
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.weld_recommendations r
      where r.id = recommendation_id
        and (r.status in ('verified', 'project_reference') or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    )
  );

create unique index if not exists weld_recommendations_project_reference_key
  on public.weld_recommendations
    (process_id, material_id, consumable_id, position_id, joint_type_id, thickness_min_mm, thickness_max_mm)
  where status = 'project_reference';

insert into public.weld_sources
  (source_type, title, publisher, edition, url, document_reference, verified_at, notes, active)
select
  'manufacturer_datasheet',
  'Gas M21 80Ar/20CO₂ para ER70S-6',
  'ESAB',
  'Referencia de producto para clasificación ER70S-6',
  'https://esab.com/it/eur_it/products-solutions/product/filler-metals/mild-steel/mig-wires-tig-rods-gmaw-gtaw/purus-46-cf/',
  'Gas M21; mezcla EN 80% Ar / 20% CO₂',
  null,
  'Referencia de familia de clasificación para compatibilidad de gas. Confirmar siempre la mezcla permitida por la ficha exacta del alambre y el procedimiento.',
  true
where not exists (
  select 1 from public.weld_sources where title = 'Gas M21 80Ar/20CO₂ para ER70S-6'
);

with document_source as (
  insert into public.weld_sources
    (source_type, title, publisher, edition, url, document_reference, verified_at, notes, active)
  select
    'other',
    'Diseño de la página web — matriz de parámetros',
    'Documento del proyecto WeldTech',
    'Tablas 4–7',
    null,
    'Tablas de parámetros E6011, E7018 y ER70S-6 por espesor, posición y diámetro',
    null,
    'Valores transcritos del documento del proyecto. Son propuestas para el asistente digital y requieren revisión contra las fichas técnicas del consumible y un WPS aplicable antes de usarse.',
    true
  where not exists (
    select 1 from public.weld_sources where title = 'Diseño de la página web — matriz de parámetros'
  )
  returning id
), selected_document_source as (
  select id from document_source
  union all
  select id from public.weld_sources where title = 'Diseño de la página web — matriz de parámetros'
), matrix (consumable_code, thickness_mm, position_code, current_min_a, current_max_a,
           voltage_min_v, voltage_max_v, polarity, shielding_gas, gas_flow_min_l_min, gas_flow_max_l_min) as (
  values
    ('E6011-1_8',6.35,'1F',100,110,null,null,'CC(+) ',null,null,null),
    ('E6011-1_8',6.35,'2F',95,110,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',6.35,'3F',90,105,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',6.35,'4F',90,105,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',9.5,'1F',105,115,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',9.5,'2F',100,110,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',9.5,'3F',90,105,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',9.5,'4F',90,105,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',12.7,'1F',110,120,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',12.7,'2F',105,115,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',12.7,'3F',95,110,null,null,'CC(+)',null,null,null),
    ('E6011-1_8',12.7,'4F',95,110,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',6.35,'1F',95,110,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',6.35,'2F',90,105,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',6.35,'3F',85,100,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',6.35,'4F',85,100,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',9.5,'1F',100,115,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',9.5,'2F',95,110,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',9.5,'3F',90,105,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',9.5,'4F',90,105,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',12.7,'1F',105,120,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',12.7,'2F',100,115,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',12.7,'3F',90,110,null,null,'CC(+)',null,null,null),
    ('E7018-1_8',12.7,'4F',90,110,null,null,'CC(+)',null,null,null),
    ('ER70S6-0_8',1.2,'1F',80,90,17,18,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',1.2,'2F',80,90,17,18,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',1.2,'3F',80,85,17,18,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',1.2,'4F',80,85,17,18,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',1.5,'1F',85,100,17,18,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',1.5,'2F',85,95,17,18,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',1.5,'3F',80,90,17,18,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',1.5,'4F',80,90,17,18,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',2,'1F',95,110,18,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',2,'2F',90,105,18,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',2,'3F',85,100,17,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',2,'4F',85,95,17,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',6.35,'1F',120,140,19,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',6.35,'2F',115,135,19,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',6.35,'3F',105,125,18,20,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',6.35,'4F',105,120,18,20,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',9.5,'1F',135,150,20,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',9.5,'2F',130,145,20,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',9.5,'3F',115,135,19,20,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',9.5,'4F',115,130,19,20,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',12.7,'1F',145,160,20,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',12.7,'2F',140,155,20,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',12.7,'3F',125,145,19,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-0_8',12.7,'4F',125,140,19,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',1.2,'1F',90,100,18,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',1.2,'2F',90,95,18,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',1.2,'3F',90,90,18,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',1.2,'4F',90,90,18,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',1.5,'1F',95,110,18,20,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',1.5,'2F',90,105,18,20,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',1.5,'3F',90,100,18,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',1.5,'4F',90,95,18,19,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',2,'1F',105,120,19,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',2,'2F',100,115,19,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',2,'3F',95,105,18,20,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',2,'4F',95,105,18,20,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',6.35,'1F',130,150,20,22,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',6.35,'2F',125,145,20,22,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',6.35,'3F',115,135,19,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',6.35,'4F',115,130,19,21,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',9.5,'1F',150,170,21,23,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',9.5,'2F',145,165,21,23,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',9.5,'3F',130,150,20,22,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',9.5,'4F',125,145,20,22,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',12.7,'1F',170,190,22,24,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',12.7,'2F',160,180,22,24,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',12.7,'3F',145,165,21,23,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20),
    ('ER70S6-1_0',12.7,'4F',140,160,21,23,'CC(+)','80% Ar / 20% CO₂ (M21)',15,20)
), inserted as (
  insert into public.weld_recommendations
    (process_id, material_id, consumable_id, position_id, joint_type_id,
     thickness_min_mm, thickness_max_mm, current_min_a, current_max_a,
     voltage_min_v, voltage_max_v, polarity, shielding_gas,
     gas_flow_min_l_min, gas_flow_max_l_min, technique_notes, status)
  select
    p.id, m.id, c.id, pos.id, j.id,
    matrix.thickness_mm, matrix.thickness_mm, matrix.current_min_a, matrix.current_max_a,
    matrix.voltage_min_v, matrix.voltage_max_v, trim(matrix.polarity), matrix.shielding_gas,
    matrix.gas_flow_min_l_min, matrix.gas_flow_max_l_min,
    format('Propuesta de la tabla %s del documento del proyecto para %s, espesor %s mm y posición %s. Pendiente de validación con ficha del fabricante y WPS aplicable; no es una instrucción de soldadura aprobada.',
      case when matrix.consumable_code = 'E6011-1_8' then '4' when matrix.consumable_code = 'E7018-1_8' then '5' else case when matrix.consumable_code = 'ER70S6-0_8' then '6' else '7' end end,
      matrix.consumable_code, matrix.thickness_mm, matrix.position_code),
    'project_reference'
  from matrix
  join public.weld_consumables c on c.code = matrix.consumable_code
  join public.weld_processes p on p.id = c.process_id
  join public.weld_materials m on m.standard = 'ASTM A36'
  join public.weld_positions pos on pos.code = matrix.position_code
  join public.weld_joint_types j on j.code = 'FILLET'
  on conflict (process_id, material_id, consumable_id, position_id, joint_type_id, thickness_min_mm, thickness_max_mm)
    where status = 'project_reference'
    do update set
      current_min_a = excluded.current_min_a,
      current_max_a = excluded.current_max_a,
      voltage_min_v = excluded.voltage_min_v,
      voltage_max_v = excluded.voltage_max_v,
      polarity = excluded.polarity,
      shielding_gas = excluded.shielding_gas,
      gas_flow_min_l_min = excluded.gas_flow_min_l_min,
      gas_flow_max_l_min = excluded.gas_flow_max_l_min,
      technique_notes = excluded.technique_notes,
      updated_at = now()
  returning id, process_id, consumable_id
)
insert into public.weld_recommendation_sources (recommendation_id, source_id)
select inserted.id, selected_document_source.id
from inserted
cross join selected_document_source
on conflict do nothing;

insert into public.weld_recommendation_sources (recommendation_id, source_id)
select r.id, gs.id
from public.weld_recommendations r
join public.weld_processes p on p.id = r.process_id and p.code = 'GMAW'
cross join (select id from public.weld_sources where title = 'Gas M21 80Ar/20CO₂ para ER70S-6') gs
where r.status = 'project_reference'
on conflict do nothing;
