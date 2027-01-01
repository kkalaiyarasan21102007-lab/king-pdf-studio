alter table public.subscriptions add column amazon_receipt text unique;

-- Server RVS மூலம் சரிபார்த்தபின் மட்டும். ஒரு Amazon receipt ஒரே app account-க்கு.
create function public.activate_amazon(p_user uuid, p_receipt text, p_expires timestamptz) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  insert into public.subscriptions (user_id, status, starts_at, expires_at, amazon_receipt)
    values (p_user, case when p_expires > now() then 'active' else 'expired' end, now(), p_expires, p_receipt)
  on conflict (amazon_receipt) do update
    set expires_at = excluded.expires_at, status = excluded.status
    where subscriptions.user_id = excluded.user_id
  returning user_id into owner;
  if owner is null then raise exception 'OTHER_ACCOUNT'; end if;
  return p_expires;
end $$;
revoke execute on function public.activate_amazon(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.activate_amazon(uuid, text, timestamptz) to service_role;
