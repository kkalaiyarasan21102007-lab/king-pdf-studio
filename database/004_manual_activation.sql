-- razorpay.me மூலம் பணம் வந்ததை Razorpay dashboard-ல் பார்த்தபின் admin செயல்படுத்துதல்
create function public.admin_activate(p_email text, p_payment text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare uid uuid; base timestamptz; until timestamptz;
begin
  if not exists (select 1 from public.admins where user_id = (select auth.uid())) then raise exception 'NOT_ADMIN'; end if;
  if p_payment is null or p_payment !~ '^pay_[A-Za-z0-9]{10,30}$' then raise exception 'BAD_PAYMENT'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'NO_USER'; end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  -- ஒரு payment id-ஐ ஒருமுறை மட்டுமே பயன்படுத்த முடியும்
  begin
    insert into public.payment_history (user_id, razorpay_order_id, razorpay_payment_id, amount_paise, status)
      values (uid, 'manual_' || p_payment, p_payment, 500, 'paid');
  exception when unique_violation then raise exception 'USED';
  end;
  select greatest(now(), coalesce(max(expires_at), now())) into base
    from public.subscriptions where user_id = uid and status = 'active';
  until := base + interval '30 days';
  insert into public.subscriptions (user_id, status, starts_at, expires_at) values (uid, 'active', base, until);
  return until;
end $$;
revoke execute on function public.admin_activate(text, text) from public, anon;
grant execute on function public.admin_activate(text, text) to authenticated;
