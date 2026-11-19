-- Expose the existing GMAW project matrix for ASTM A500 1.2 mm and 1.5 mm.
-- This is a project-reference proposal copied at the user's request, not a
-- material-specific WPS or an independently validated welding procedure.
with templates as (
  select
    r.id as template_id,
    r.process_id,
    target_material.id as material_id,
    r.consumable_id,
    r.position_id,
    r.joint_type_id,
    r.thickness_min_mm,
    r.thickness_max_mm,
    r.current_min_a,
    r.current_max_a,
    r.voltage_min_v,
    r.voltage_max_v,
    r.polarity,
    r.shielding_gas,
    r.gas_flow_min_l_min,
    r.gas_flow_max_l_min,
    concat_ws(
      ' ',
      r.technique_notes,
      'Esta propuesta de la matriz del proyecto también se muestra para ASTM A500 a solicitud del usuario; la equivalencia debe validarse con el certificado del material, el alcance del código aplicable y el WPS.'
    ) as technique_notes
  from public.weld_recommendations r
  join public.weld_materials source_material on source_material.id = r.material_id
  join public.weld_materials target_material on target_material.code = 'ASTM-A500'
  join public.weld_processes process on process.id = r.process_id and process.code = 'GMAW'
  join public.weld_consumables consumable on consumable.id = r.consumable_id
  join public.weld_joint_types joint on joint.id = r.joint_type_id and joint.code = 'FILLET'
  where source_material.code = 'ASTM-A36'
    and consumable.code in ('ER70S6-0_8', 'ER70S6-1_0')
    and r.thickness_min_mm = r.thickness_max_mm
    and r.thickness_min_mm in (1.2, 1.5)
    and r.status = 'project_reference'
), upserted as (
  insert into public.weld_recommendations (
    process_id, material_id, consumable_id, position_id, joint_type_id,
    thickness_min_mm, thickness_max_mm,
    current_min_a, current_max_a, voltage_min_v, voltage_max_v,
    polarity, shielding_gas, gas_flow_min_l_min, gas_flow_max_l_min,
    technique_notes, status
  )
  select
    process_id, material_id, consumable_id, position_id, joint_type_id,
    thickness_min_mm, thickness_max_mm,
    current_min_a, current_max_a, voltage_min_v, voltage_max_v,
    polarity, shielding_gas, gas_flow_min_l_min, gas_flow_max_l_min,
    technique_notes, 'project_reference'
  from templates
  on conflict (
    process_id, material_id, consumable_id, position_id,
    joint_type_id, thickness_min_mm, thickness_max_mm
  ) where status = 'project_reference'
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
  returning id, process_id, material_id, consumable_id, position_id,
            joint_type_id, thickness_min_mm, thickness_max_mm
)
insert into public.weld_recommendation_sources (recommendation_id, source_id)
select upserted.id, template_source.source_id
from upserted
join templates
  on templates.process_id = upserted.process_id
  and templates.material_id = upserted.material_id
  and templates.consumable_id = upserted.consumable_id
  and templates.position_id = upserted.position_id
  and templates.joint_type_id = upserted.joint_type_id
  and templates.thickness_min_mm = upserted.thickness_min_mm
  and templates.thickness_max_mm = upserted.thickness_max_mm
join public.weld_recommendation_sources template_source
  on template_source.recommendation_id = templates.template_id
on conflict do nothing;

