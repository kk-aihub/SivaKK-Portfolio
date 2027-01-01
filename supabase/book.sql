-- Run once in a NEW/private Supabase project, then use only the server service role.
-- No anonymous or authenticated browser access is granted to any of these tables.
begin;
create table if not exists public.book_readers (
  id uuid primary key default gen_random_uuid(),
  shares smallint not null default 0 check (shares between 0 and 3),
  page smallint not null default 1 check (page between 1 and 115),
  furthest smallint not null default 0 check (furthest between 0 and 115),
  completed boolean not null default false,
  referred_by uuid references public.book_readers(id),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  active_seconds integer not null default 0 check (active_seconds>=0),
  last_heartbeat timestamptz
);
create table if not exists public.book_pages (
  page smallint primary key check (page between 1 and 115),
  text text not null,
  path text not null
);
create table if not exists public.book_views (
  reader_id uuid not null references public.book_readers(id) on delete cascade,
  page smallint not null check (page between 1 and 115),
  created_at timestamptz not null default now(),
  primary key (reader_id,page)
);
create table if not exists public.book_reviews (
  id uuid primary key default gen_random_uuid(),
  reader_id uuid not null unique references public.book_readers(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  rating smallint not null check (rating between 1 and 5),
  review text not null check (char_length(review) between 1 and 1000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table if not exists public.book_rate (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);
alter table public.book_readers enable row level security;
alter table public.book_pages enable row level security;
alter table public.book_views enable row level security;
alter table public.book_reviews enable row level security;
alter table public.book_rate enable row level security;
revoke all on public.book_readers, public.book_pages, public.book_views, public.book_reviews, public.book_rate from anon, authenticated;
grant all on public.book_readers, public.book_pages, public.book_views, public.book_reviews, public.book_rate to service_role;
insert into storage.buckets(id,name,public) values('vaazhkai-private','vaazhkai-private',false)
on conflict(id) do update set public=false;

create or replace function public.book_rate_hit(p_key text,p_limit integer,p_seconds integer)
returns boolean language plpgsql security invoker set search_path=public as $$
declare n integer;
begin
  insert into book_rate(key,window_start,hits) values(p_key,now(),1)
  on conflict(key) do update set
    hits=case when book_rate.window_start < now()-make_interval(secs=>p_seconds) then 1 else book_rate.hits+1 end,
    window_start=case when book_rate.window_start < now()-make_interval(secs=>p_seconds) then now() else book_rate.window_start end
  returning hits into n;
  return n<=p_limit;
end $$;
create or replace function public.book_confirm(p_id uuid)
returns void language sql security invoker set search_path=public as $$
  update book_readers set shares=least(shares+1,3),last_seen=now() where id=p_id
$$;
create or replace function public.book_progress(p_id uuid,p_page integer,p_viewed integer)
returns void language plpgsql security invoker set search_path=public as $$
begin
  if p_page<1 or p_page>115 or p_viewed<p_page or p_viewed>least(115,p_page+1) then raise exception 'Invalid page'; end if;
  update book_readers set page=p_page,furthest=greatest(furthest,p_viewed),last_seen=now() where id=p_id and shares=3;
  if found then
    insert into book_views(reader_id,page) select p_id,i from generate_series(p_page,p_viewed) i on conflict do nothing;
  end if;
end $$;
create or replace function public.book_heartbeat(p_id uuid)
returns void language sql security invoker set search_path=public as $$
  update book_readers set
    active_seconds=active_seconds+case when last_heartbeat is null or last_heartbeat<now()-interval '65 seconds' then 0 else least(30,greatest(0,extract(epoch from now()-last_heartbeat)::integer)) end,
    last_heartbeat=now()
  where id=p_id and shares=3
$$;
create or replace function public.book_metrics()
returns jsonb language sql stable security invoker set search_path=public as $$
select jsonb_build_object(
 'visitors',(select count(*) from book_readers),
 'unlocked',(select count(*) from book_readers where shares=3),
 'completed',(select count(*) from book_readers where completed),
 'referrals',(select count(*) from book_readers where referred_by is not null),
 'shares',(select coalesce(sum(shares),0) from book_readers),
 'reading_seconds',(select coalesce(sum(active_seconds),0) from book_readers),
 'pending',(select count(*) from book_reviews where status='pending'),
 'average',(select round(avg(rating),1) from book_reviews where status='approved'),
 'pages',coalesce((select jsonb_agg(row_to_json(t) order by t.page) from (select page,count(*) views from book_views group by page) t),'[]'::jsonb)
)
$$;
revoke execute on function public.book_rate_hit(text,integer,integer),public.book_confirm(uuid),public.book_progress(uuid,integer,integer),public.book_metrics(),public.book_heartbeat(uuid) from public,anon,authenticated;
grant execute on function public.book_rate_hit(text,integer,integer),public.book_confirm(uuid),public.book_progress(uuid,integer,integer),public.book_metrics(),public.book_heartbeat(uuid) to service_role;
commit;
