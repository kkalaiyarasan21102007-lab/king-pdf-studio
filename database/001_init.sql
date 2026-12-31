-- King PDF Studio: tables + Row Level Security
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  created_at timestamptz not null default now()
);
create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  language text not null default 'en',
  theme text not null default 'light' check (theme in ('light','dark')),
  notifications boolean not null default true
);
create table public.user_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  kind text not null check (kind in ('pdf','docx','txt','image')),
  storage_path text not null,
  size_bytes bigint not null check (size_bytes between 0 and 26214400),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create table public.scanned_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  page_count int not null default 1 check (page_count > 0),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create table public.extracted_text (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  scan_id uuid not null,
  page_number int not null check (page_number > 0),
  content jsonb not null,
  unique (scan_id, page_number),
  foreign key (scan_id, user_id) references public.scanned_documents(id, user_id) on delete cascade
);
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null default '',
  category text not null default 'General',
  pinned boolean not null default false,
  updated_at timestamptz not null default now()
);
-- கீழே உள்ள இரண்டையும் server (service role) மட்டுமே எழுதும்
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending','active','expired','cancelled')),
  starts_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.payment_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  amount_paise int not null check (amount_paise > 0),
  status text not null check (status in ('created','paid','failed')),
  created_at timestamptz not null default now()
);
create table public.activity_logs (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now()
);

create index on public.user_documents (user_id);
create index on public.scanned_documents (user_id);
create index on public.extracted_text (user_id);
create index on public.notes (user_id);
create index on public.subscriptions (user_id);
create index on public.payment_history (user_id);
create index on public.activity_logs (user_id);

do $$
declare t text;
begin
  foreach t in array array['profiles','user_settings','user_documents','scanned_documents','extracted_text','notes','subscriptions','payment_history','activity_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['user_documents','scanned_documents','extracted_text','notes'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
  foreach t in array array['subscriptions','payment_history','activity_logs'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy read_own on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

grant select, update (full_name) on public.profiles to authenticated;
create policy own_profile on public.profiles for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, update (language, theme, notifications) on public.user_settings to authenticated;
create policy own_settings on public.user_settings for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name) values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name',''), 100));
  insert into public.user_settings (user_id) values (new.id);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
