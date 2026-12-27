-- Authentication > Users에서 계정을 먼저 만든 뒤, 이메일과 이름을 바꿔 SQL Editor에서 실행.
insert into public.members (user_id, name)
select u.id, v.name
from (values
  ('me@example.com', '나'),
  ('friend@example.com', '친구')
) as v (email, name)
join auth.users u on lower(u.email) = lower(v.email)
on conflict (user_id) do update set name = excluded.name
returning name;

-- 접근 차단: 로그인 중이어도 바로 데이터를 볼 수 없게 됨
-- delete from public.members where user_id = (select id from auth.users where email = 'friend@example.com');
