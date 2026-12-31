-- Payment உறுதியானதும் Premium-ஐ ஒரே transaction-ல் செயல்படுத்துதல் (server மட்டும்)
create function public.activate_premium(p_order text, p_payment text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare uid uuid; base timestamptz; until timestamptz;
begin
  update public.payment_history set status = 'paid', razorpay_payment_id = p_payment
    where razorpay_order_id = p_order and status <> 'paid' returning user_id into uid;
  if uid is null then
    -- ஏற்கனவே paid: இரண்டாவது முறை நாட்கள் சேர்க்கக் கூடாது
    select max(s.expires_at) into until from public.subscriptions s
      join public.payment_history h on h.user_id = s.user_id where h.razorpay_order_id = p_order;
    return until;
  end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  select greatest(now(), coalesce(max(expires_at), now())) into base
    from public.subscriptions where user_id = uid and status = 'active';
  until := base + interval '30 days';
  insert into public.subscriptions (user_id, status, starts_at, expires_at) values (uid, 'active', base, until);
  return until;
end $$;
revoke execute on function public.activate_premium(text, text) from public, anon, authenticated;
grant execute on function public.activate_premium(text, text) to service_role;

-- Admin பட்டியல்: SQL editor-ல் கையால் மட்டும் சேர்க்கலாம்
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
grant all on public.admins to service_role;

create function public.admin_stats() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins where user_id = (select auth.uid())) then
    raise exception 'NOT_ADMIN';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'premium', (select count(distinct user_id) from public.subscriptions where status = 'active' and expires_at > now()),
    'revenue', (select coalesce(sum(amount_paise), 0) / 100.0 from public.payment_history where status = 'paid'),
    'files', (select count(*) from public.user_documents),
    'payments', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select u.email, h.amount_paise / 100.0 as amount, h.status, h.created_at
      from public.payment_history h left join auth.users u on u.id = h.user_id
      order by h.created_at desc limit 20) x)
  );
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;
