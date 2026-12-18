begin;
create table if not exists public.studio_hsg_chapters(
 id uuid primary key default gen_random_uuid(), grade integer not null check(grade between 10 and 12),
 name text not null check(length(btrim(name)) between 1 and 300), position integer not null,
 unique(grade,name)
);
create table if not exists public.studio_hsg_lessons(
 id uuid primary key default gen_random_uuid(), chapter_id uuid not null references public.studio_hsg_chapters,
 name text not null check(length(btrim(name)) between 1 and 300), position integer not null,
 source_id text unique, unique(chapter_id,name)
);
-- Copy once, never overwrite independent edits when the migration is replayed.
do $$
declare g jsonb;c jsonb;l jsonb;chapter uuid;i int;j int;
begin
 lock table public.studio_hsg_chapters in share row exclusive mode;
 if not exists(select from public.studio_hsg_chapters) then
  for g in select value from public.studio_catalog,jsonb_array_elements(tree->'grades') where id=1 loop
   if (g->>'grade')::int not between 10 and 12 then continue;end if;
   i:=0;
   for c in select value from jsonb_array_elements(g->'chapters') loop
    i:=i+1;
    insert into public.studio_hsg_chapters(grade,name,position) values((g->>'grade')::int,c->>'name',i) returning id into chapter;
    j:=0;
    for l in select value from jsonb_array_elements(c->'lessons') loop
     j:=j+1;
     insert into public.studio_hsg_lessons(chapter_id,name,position,source_id) values(chapter,l->>'name',j,l->>'id');
    end loop;
   end loop;
  end loop;
  if not exists(select from public.studio_hsg_lessons) then raise exception 'Thiếu danh mục THPT';end if;
 end if;
end $$;
do $$
declare t text;
begin
 foreach t in array array['studio_hsg_chapters','studio_hsg_lessons'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to anon,authenticated',t);
  execute format('grant insert,update(name) on public.%I to authenticated',t);
  execute format('drop policy if exists hsg_read on public.%I',t);
  execute format('create policy hsg_read on public.%I for select to anon,authenticated using(true)',t);
  execute format('drop policy if exists hsg_manage on public.%I',t);
  execute format('create policy hsg_manage on public.%I for all to authenticated using(public.studio_is_admin()) with check(public.studio_is_admin())',t);
 end loop;
end $$;
commit;
