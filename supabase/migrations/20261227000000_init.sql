-- 허용된 친구만 쓰는 공유 저장소.
-- 가입 여부가 아니라 members 등록 여부로 접근을 결정한다.

create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null
);

-- data에는 앱의 Trip / PlaceList 객체를 그대로 담는다 (src/components/trip/types.ts)
create table public.trips (
  id text primary key,
  data jsonb not null check (data ->> 'id' is not distinct from id),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.place_lists (
  id text primary key,
  data jsonb not null check (data ->> 'id' is not distinct from id),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 동시 편집을 알아채기 위한 version은 DB가 직접 올린다
create function public.bump_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;

create trigger trips_bump before update on public.trips
  for each row execute function public.bump_version();
create trigger place_lists_bump before update on public.place_lists
  for each row execute function public.bump_version();

-- members는 클라이언트에 열지 않으므로 security definer로 확인
create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = auth.uid());
$$;

alter table public.members enable row level security;
alter table public.trips enable row level security;
alter table public.place_lists enable row level security;

create policy "members only" on public.trips for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));
create policy "members only" on public.place_lists for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));

-- 기본 권한을 모두 거두고 필요한 것만 연다
revoke all on public.members, public.trips, public.place_lists from public, anon, authenticated;
revoke all on function public.is_member(), public.bump_version() from public, anon, authenticated;

grant select, delete, insert (id, data), update (data) on public.trips, public.place_lists to authenticated;
grant execute on function public.is_member() to authenticated;
