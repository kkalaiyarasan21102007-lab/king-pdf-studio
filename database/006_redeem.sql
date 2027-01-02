-- King Redeem: code / gift card போட்டால் Premium. Code-களை இந்த file-ல் எழுதாதீர்கள் (repo public).
-- புதிய code: insert into public.redeem_codes (code, hours) values ('உங்கள்-CODE', 24);
create table public.redeem_codes (
  code text primary key check (code = upper(code)),
  hours int not null default 24 check (hours > 0),
  max_uses int check (max_uses > 0),      -- null = வரம்பு இல்லை (account-க்கு ஒருமுறை மட்டும்)
  expires_at timestamptz,
  active boolean not null default true
);
create table public.redemptions (
  code text not null references public.redeem_codes(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);
create table public.redeem_failures (user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now());
create index on public.redeem_failures (user_id, at);
create index on public.redemptions (user_id);
alter table public.redeem_codes enable row level security;
alter table public.redemptions enable row level security;
alter table public.redeem_failures enable row level security;
revoke all on public.redeem_codes, public.redemptions, public.redeem_failures from anon, authenticated;
grant all on public.redeem_codes, public.redemptions, public.redeem_failures to service_role;

-- பிழை raise செய்தால் தவறான முயற்சிப் பதிவும் அழியும்; அதனால் {error} திருப்புகிறோம்
create function public.redeem_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); c public.redeem_codes; base timestamptz; until timestamptz;
begin
  if uid is null then return jsonb_build_object('error', 'LOGIN'); end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if (select count(*) from public.redeem_failures where user_id = uid and at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object('error', 'TOO_MANY');
  end if;
  select * into c from public.redeem_codes where code = upper(trim(p_code)) for update;
  if c.code is null or not c.active or c.expires_at <= now() then
    insert into public.redeem_failures (user_id) values (uid);
    return jsonb_build_object('error', 'BAD_CODE');
  end if;
  if exists (select 1 from public.redemptions where code = c.code and user_id = uid) then
    return jsonb_build_object('error', 'USED');
  end if;
  if c.max_uses is not null and (select count(*) from public.redemptions where code = c.code) >= c.max_uses then
    return jsonb_build_object('error', 'FINISHED');
  end if;
  select greatest(now(), coalesce(max(expires_at), now())) into base
    from public.subscriptions where user_id = uid and status = 'active';
  until := base + make_interval(hours => c.hours);
  insert into public.redemptions (code, user_id) values (c.code, uid);
  insert into public.subscriptions (user_id, status, starts_at, expires_at) values (uid, 'active', base, until);
  return jsonb_build_object('until', until);
end $$;
revoke execute on function public.redeem_code(text) from public, anon;
grant execute on function public.redeem_code(text) to authenticated;
