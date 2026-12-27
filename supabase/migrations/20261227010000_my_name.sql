-- 화면 상단에 보여 줄 본인 이름. members는 열지 않고 자기 이름만 돌려준다
create function public.my_name() returns text
language sql stable security definer set search_path = '' as $$
  select name from public.members where user_id = auth.uid();
$$;

revoke all on function public.my_name() from public, anon, authenticated;
grant execute on function public.my_name() to authenticated;
