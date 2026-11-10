-- Add ASTM A500 as a selectable material. No welding recommendations are seeded.
-- ASTM A500 is a product specification for cold-formed structural tubing.
insert into public.weld_materials (code, name, material_group, standard)
values (
  'ASTM-A500',
  'Acero estructural tubular ASTM A500',
  'Acero al carbono',
  'ASTM A500/A500M-23'
)
on conflict (code) do nothing;
