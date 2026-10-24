create table if not exists public.weld_job_records (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  client_name text not null,
  component_name text not null,
  operator_name text not null,
  process_code text,
  material text,
  thickness_mm numeric(8, 3) check (thickness_mm is null or thickness_mm > 0),
  position_code text,
  consumable text,
  current_a numeric(8, 2) check (current_a is null or current_a > 0),
  voltage_v numeric(8, 2) check (voltage_v is null or voltage_v > 0),
  travel_speed_mm_min numeric(9, 2) check (travel_speed_mm_min is null or travel_speed_mm_min > 0),
  heat_input_kj_mm numeric(9, 4) check (heat_input_kj_mm is null or heat_input_kj_mm > 0),
  outcome text not null,
  notes text
);

create index if not exists weld_job_records_created_at_idx
  on public.weld_job_records (created_at desc);

alter table public.weld_job_records enable row level security;

revoke all on table public.weld_job_records from anon, public;
grant select, insert on table public.weld_job_records to authenticated;

drop policy if exists "Admins manage weld job records" on public.weld_job_records;
create policy "Admins manage weld job records"
  on public.weld_job_records
  for all
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
