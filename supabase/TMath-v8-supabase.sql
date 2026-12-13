-- Additive only. Existing question IDs, source, translation and revision history are unchanged.
begin;
create table if not exists public.studio_v8_collections (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 120),
 description text not null default '' check(length(description)<=500),
 question_ids uuid[] not null default '{}' check(cardinality(question_ids)<=10000),
 updated_at timestamptz not null default now()
);
alter table public.studio_v8_collections enable row level security;
revoke all on public.studio_v8_collections from public,anon,authenticated;
grant select,insert,update,delete on public.studio_v8_collections to authenticated;
drop policy if exists admin_only on public.studio_v8_collections;
create policy admin_only on public.studio_v8_collections for all to authenticated using ((select public.studio_is_admin())) with check ((select public.studio_is_admin()));
create or replace function public.studio_v8_touch_collection() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=clock_timestamp();return new;end $$;
drop trigger if exists studio_v8_touch on public.studio_v8_collections;
create trigger studio_v8_touch before update on public.studio_v8_collections for each row execute function public.studio_v8_touch_collection();
create index if not exists studio_v8_question_source on public.studio_questions(source);
commit;
