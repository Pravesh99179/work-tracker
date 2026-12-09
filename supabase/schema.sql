-- Work Tracker cloud sync schema. Run once in the Supabase SQL editor.
-- One row per project, note, reminder, goal, person, call, or the settings object, per user.

create table if not exists public.records (
  user_id    uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text    not null check (kind in ('project', 'note', 'reminder', 'goal', 'person', 'call', 'settings')),
  id         text    not null,
  data       jsonb,
  deleted    boolean not null default false,
  updated_at bigint  not null,                 -- client edit time (ms), used for last-write-wins
  synced_at  timestamptz not null default now(), -- server time, used as the pull cursor
  primary key (user_id, kind, id)
);

-- Already set up before goals or user research existed? Run these two lines once to allow the new kinds:
alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check check (kind in ('project', 'note', 'reminder', 'goal', 'person', 'call', 'settings'));

create index if not exists records_user_synced_idx on public.records (user_id, synced_at);

-- Bump synced_at on every write so other devices pick the change up.
create or replace function public.records_touch() returns trigger
language plpgsql as $$
begin
  new.synced_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.records_touch();

-- Each user can only see and change their own rows.
alter table public.records enable row level security;

drop policy if exists "own records" on public.records;
create policy "own records" on public.records
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Live updates between devices.
alter publication supabase_realtime add table public.records;
