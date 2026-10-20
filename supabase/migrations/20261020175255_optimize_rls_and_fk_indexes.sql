-- Tighten the trigger function and keep JWT evaluation outside per-row loops.
create or replace function public.weldtech_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

-- Cover recommendation lookups and foreign-key checks on delete/update.
create index if not exists weld_recommendations_material_idx
  on public.weld_recommendations (material_id);
create index if not exists weld_recommendations_consumable_idx
  on public.weld_recommendations (consumable_id);
create index if not exists weld_recommendations_position_idx
  on public.weld_recommendations (position_id);
create index if not exists weld_recommendations_joint_type_idx
  on public.weld_recommendations (joint_type_id);
create index if not exists weld_recommendation_sources_source_idx
  on public.weld_recommendation_sources (source_id);

-- Public catalog visibility stays limited to active entries. Admins can also
-- inspect inactive/draft rows. Write operations are separate policies so there
-- are no overlapping permissive SELECT policies.
drop policy if exists "Admins manage processes" on public.weld_processes;
drop policy if exists "Admins manage materials" on public.weld_materials;
drop policy if exists "Admins manage consumables" on public.weld_consumables;
drop policy if exists "Admins manage positions" on public.weld_positions;
drop policy if exists "Admins manage joints" on public.weld_joint_types;
drop policy if exists "Admins manage sources" on public.weld_sources;
drop policy if exists "Admins manage recommendations" on public.weld_recommendations;
drop policy if exists "Admins manage recommendation sources" on public.weld_recommendation_sources;

drop policy if exists "Public read active processes" on public.weld_processes;
drop policy if exists "Public read active materials" on public.weld_materials;
drop policy if exists "Public read active consumables" on public.weld_consumables;
drop policy if exists "Public read active positions" on public.weld_positions;
drop policy if exists "Public read active joints" on public.weld_joint_types;
drop policy if exists "Public read active sources" on public.weld_sources;
drop policy if exists "Public read verified recommendations" on public.weld_recommendations;
drop policy if exists "Public read verified recommendation sources" on public.weld_recommendation_sources;

create policy "Read active processes" on public.weld_processes for select to anon, authenticated
  using (active or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Read active materials" on public.weld_materials for select to anon, authenticated
  using (active or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Read active consumables" on public.weld_consumables for select to anon, authenticated
  using (active or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Read active positions" on public.weld_positions for select to anon, authenticated
  using (active or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Read active joints" on public.weld_joint_types for select to anon, authenticated
  using (active or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Read active sources" on public.weld_sources for select to anon, authenticated
  using (active or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Read verified recommendations" on public.weld_recommendations for select to anon, authenticated
  using (status = 'verified' or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Read verified recommendation sources" on public.weld_recommendation_sources for select to anon, authenticated
  using (
    exists (
      select 1 from public.weld_recommendations r
      where r.id = recommendation_id
        and (r.status = 'verified' or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    )
  );

-- Admin writes use the trusted app_metadata JWT claim, never user_metadata.
create policy "Admins insert processes" on public.weld_processes for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update processes" on public.weld_processes for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete processes" on public.weld_processes for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins insert materials" on public.weld_materials for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update materials" on public.weld_materials for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete materials" on public.weld_materials for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins insert consumables" on public.weld_consumables for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update consumables" on public.weld_consumables for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete consumables" on public.weld_consumables for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins insert positions" on public.weld_positions for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update positions" on public.weld_positions for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete positions" on public.weld_positions for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins insert joints" on public.weld_joint_types for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update joints" on public.weld_joint_types for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete joints" on public.weld_joint_types for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins insert sources" on public.weld_sources for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update sources" on public.weld_sources for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete sources" on public.weld_sources for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins insert recommendations" on public.weld_recommendations for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update recommendations" on public.weld_recommendations for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete recommendations" on public.weld_recommendations for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins insert recommendation sources" on public.weld_recommendation_sources for insert to authenticated
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins update recommendation sources" on public.weld_recommendation_sources for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins delete recommendation sources" on public.weld_recommendation_sources for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
