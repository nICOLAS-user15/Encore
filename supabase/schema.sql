-- Encore sync: the whole server side. Run it once in the Supabase SQL editor.
--
-- One generic table holds every synced record as JSON. The shape of the records is
-- defined (and validated) by the app, so a new optional field needs no change here.
-- The server only does what `SyncServer` (src/features/sync/syncTypes.ts) asks:
--   1. keep a pushed row only if its `updatedAt` is newer than the stored one;
--   2. number every kept row with a growing sequence, which devices page through;
--   3. answer with the rows it REFUSED (too large, or dated too far ahead), so the device
--      keeps them marked as waiting instead of believing they were saved.

create sequence if not exists public.sync_seq;
-- Supabase grants new objects to the API roles by default. Only sync_push uses this one.
revoke all on sequence public.sync_seq from public, anon, authenticated;

create table if not exists public.sync_rows (
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null check (
    table_name in (
      'exercises', 'splits', 'routines', 'routineExercises',
      'workouts', 'setEntries', 'settings', 'bodyWeights'
    )
  ),
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  updated_at bigint not null check (updated_at >= 0),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  seq bigint not null,
  primary key (user_id, table_name, id)
);

-- "What changed for me after sequence N?"
create index if not exists sync_rows_user_seq on public.sync_rows (user_id, seq);

-- Each person reads only their own rows. There is no insert/update/delete policy on
-- purpose: writes happen only through sync_push below, which enforces rule 1.
alter table public.sync_rows enable row level security;

drop policy if exists "read own rows" on public.sync_rows;
create policy "read own rows" on public.sync_rows
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.sync_rows from anon, authenticated;
grant select on public.sync_rows to authenticated;

-- `rows`: [{ "table": "...", "id": "...", "updatedAt": 123, "data": { ... } }, ...]
create or replace function public.sync_push(rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  -- A device clock set far ahead would otherwise win every later edit.
  latest bigint := (extract(epoch from now()) * 1000)::bigint + 2 * 24 * 60 * 60 * 1000;
  refused jsonb;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 1000 then
    raise exception 'invalid request';
  end if;

  -- One push at a time per person: sequence numbers are then committed in order, so a
  -- device reading "after N" can never skip a row that was numbered but not yet visible.
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  insert into public.sync_rows (user_id, table_name, id, updated_at, data, seq)
  select
    uid,
    r ->> 'table',
    r ->> 'id',
    (r ->> 'updatedAt')::bigint,
    r -> 'data',
    nextval('public.sync_seq')
  from jsonb_array_elements(rows) as r
  -- coalesce: a row with no date or no data gives null, which must count as "refused".
  where coalesce(
    (r ->> 'updatedAt')::bigint <= latest and pg_column_size(r -> 'data') <= 65536,
    false
  )
  on conflict (user_id, table_name, id) do update
    set updated_at = excluded.updated_at,
        data = excluded.data,
        seq = excluded.seq
    where excluded.updated_at > public.sync_rows.updated_at;

  -- The same test, negated: every row is either tried above or named here.
  select coalesce(
    jsonb_agg(jsonb_build_object('table', r ->> 'table', 'id', r ->> 'id')),
    '[]'::jsonb
  )
  into refused
  from jsonb_array_elements(rows) as r
  where not coalesce(
    (r ->> 'updatedAt')::bigint <= latest and pg_column_size(r -> 'data') <= 65536,
    false
  );

  return jsonb_build_object('refused', refused);
end;
$$;

revoke all on function public.sync_push(jsonb) from public, anon;
grant execute on function public.sync_push(jsonb) to authenticated;
