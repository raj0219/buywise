-- BUYWISE schema. Idempotent: safe to run on a project that already has some of these objects.
-- Never drops tables or user data.

create extension if not exists pgcrypto;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  preferred_currency text not null default 'INR',
  theme_preference text not null default 'system' check (theme_preference in ('light','dark','system')),
  default_collection_id uuid,
  onboarding_completed boolean not null default false,
  notify_price_changes boolean not null default true,
  notify_reminders boolean not null default false,
  notify_budget boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- collections ----------
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text check (char_length(description) <= 500),
  cover_image text,
  is_inbox boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists collections_one_inbox on public.collections(user_id) where is_inbox;
create index if not exists collections_user on public.collections(user_id);

do $$ begin
  alter table public.profiles add constraint profiles_default_collection_fk
    foreign key (default_collection_id) references public.collections(id) on delete set null;
exception when duplicate_object then null; end $$;

-- ---------- products ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  collection_id uuid references public.collections(id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  product_url text check (product_url ~* '^https?://'),
  normalized_url text,
  image_url text,
  store_name text,
  category text check (category in ('Fashion','Tech','Home','Lifestyle','Beauty','Travel','Other')),
  description text,
  original_price numeric(14,2) check (original_price >= 0),
  original_currency text check (original_currency in ('INR','USD','EUR','GBP','AED','CAD','AUD','SGD','JPY','CHF')),
  quantity integer not null default 1 check (quantity between 1 and 999),
  shipping_cost numeric(14,2) check (shipping_cost >= 0),
  shipping_currency text,
  estimated_tax numeric(14,2) check (estimated_tax >= 0),
  tax_currency text,
  status text not null default 'want_to_buy' check (status in ('want_to_buy','planned','purchased','removed')),
  notes text check (char_length(notes) <= 2000),
  is_favourite boolean not null default false,
  sort_order double precision not null default extract(epoch from now()),
  purchased_at timestamptz,
  purchase_price numeric(14,2) check (purchase_price >= 0),
  purchase_currency text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (original_price is null or original_currency is not null)
);
-- One product per normalized URL per user (duplicate protection, including races).
create unique index if not exists products_user_url_unique on public.products(user_id, normalized_url) where normalized_url is not null;
create index if not exists products_user_created on public.products(user_id, created_at desc);
create index if not exists products_collection on public.products(collection_id);

-- ---------- budgets ----------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  collection_id uuid references public.collections(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists budgets_one_per_scope on public.budgets(user_id, coalesce(collection_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- ---------- exchange_rates (server-managed, readable by signed-in users) ----------
create table if not exists public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  base_currency text not null,
  target_currency text not null,
  rate numeric(20,10) not null check (rate > 0),
  provider text not null,
  updated_at timestamptz not null default now(),
  unique (base_currency, target_currency)
);

-- ---------- price_history ----------
create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  price numeric(14,2) not null,
  currency text not null,
  recorded_at timestamptz not null default now(),
  source text not null default 'user'
);
create index if not exists price_history_product on public.price_history(product_id, recorded_at);

-- ---------- share_events ----------
create table if not exists public.share_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  normalized_url text,
  product_id uuid references public.products(id) on delete set null,
  source_platform text,
  processing_status text not null,
  error_message text,
  created_at timestamptz not null default now()
);
create index if not exists share_events_user on public.share_events(user_id, created_at desc);

-- ---------- save_keys (iPhone Shortcut; hash only) ----------
create table if not exists public.save_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

-- ---------- rate limits ----------
create table if not exists public.rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (user_id, bucket)
);

-- ================= Row Level Security =================
alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.budgets enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.price_history enable row level security;
alter table public.share_events enable row level security;
alter table public.save_keys enable row level security;   -- no policies: service role only
alter table public.rate_limits enable row level security; -- no policies: service role only

do $$ begin
  -- profiles: own row only; inserted by trigger
  create policy profiles_select on public.profiles for select using (id = auth.uid());
  create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

  create policy collections_all on public.collections for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  create policy budgets_all on public.budgets for all using (user_id = auth.uid()) with check (user_id = auth.uid());

  create policy products_select on public.products for select using (user_id = auth.uid());
  create policy products_insert on public.products for insert with check (
    user_id = auth.uid() and (collection_id is null or exists (select 1 from public.collections c where c.id = collection_id and c.user_id = auth.uid())));
  create policy products_update on public.products for update using (user_id = auth.uid()) with check (
    user_id = auth.uid() and (collection_id is null or exists (select 1 from public.collections c where c.id = collection_id and c.user_id = auth.uid())));
  create policy products_delete on public.products for delete using (user_id = auth.uid());

  create policy price_history_select on public.price_history for select using (
    exists (select 1 from public.products p where p.id = product_id and p.user_id = auth.uid()));
  create policy share_events_select on public.share_events for select using (user_id = auth.uid());
  create policy exchange_rates_read on public.exchange_rates for select to authenticated using (true);
exception when duplicate_object then null; end $$;

-- Users must not flip protected profile fields directly.
revoke update (id, email, onboarding_completed) on public.profiles from authenticated;

-- ================= Triggers & functions =================
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','collections','products','budgets'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- Default collection must belong to the same user.
create or replace function public.check_default_collection() returns trigger language plpgsql as $$
begin
  if new.default_collection_id is not null and not exists (select 1 from public.collections where id = new.default_collection_id and user_id = new.id) then
    raise exception 'Invalid default collection';
  end if;
  return new;
end $$;
drop trigger if exists profiles_default_collection on public.profiles;
create trigger profiles_default_collection before insert or update of default_collection_id on public.profiles for each row execute function public.check_default_collection();

create or replace function public.ensure_inbox(p_user uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select id into cid from collections where user_id = p_user and is_inbox;
  if cid is null then
    insert into collections (user_id, title, description, is_inbox) values (p_user, 'Inbox', 'Everything you share lands here first.', true)
      on conflict do nothing returning id into cid;
    if cid is null then select id into cid from collections where user_id = p_user and is_inbox; end if;
  end if;
  update profiles set default_collection_id = cid where id = p_user and default_collection_id is null;
  return cid;
end $$;
revoke execute on function public.ensure_inbox(uuid) from public, anon, authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, avatar_url)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  perform ensure_inbox(new.id);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Record price history whenever a product's price is set or changes.
create or replace function public.record_price() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.original_price is not null and (tg_op = 'INSERT' or new.original_price is distinct from old.original_price or new.original_currency is distinct from old.original_currency) then
    insert into price_history (product_id, price, currency, source) values (new.id, new.original_price, new.original_currency, case when tg_op = 'INSERT' then 'saved' else 'user' end);
  end if;
  return new;
end $$;
drop trigger if exists products_price_history on public.products;
create trigger products_price_history after insert or update of original_price, original_currency on public.products for each row execute function public.record_price();

-- ---------- RPCs used by the app (all scoped to auth.uid()) ----------
create or replace function public.complete_onboarding(p_currency text, p_theme text, p_budget numeric) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cid uuid;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_currency not in ('INR','USD','EUR','GBP','AED','CAD','AUD','SGD','JPY','CHF') then raise exception 'bad currency'; end if;
  cid := ensure_inbox(uid);
  update profiles set preferred_currency = p_currency, theme_preference = p_theme, onboarding_completed = true,
    default_collection_id = coalesce(default_collection_id, cid) where id = uid;
  if p_budget is not null and p_budget > 0 then perform set_budget(null, p_budget, p_currency); end if;
end $$;

create or replace function public.set_budget(p_collection_id uuid, p_amount numeric, p_currency text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_collection_id is not null and not exists (select 1 from collections where id = p_collection_id and user_id = uid) then raise exception 'not found'; end if;
  delete from budgets where user_id = uid and collection_id is not distinct from p_collection_id;
  if p_amount is not null and p_amount > 0 then
    insert into budgets (user_id, collection_id, amount, currency) values (uid, p_collection_id, p_amount, p_currency);
  end if;
end $$;

create or replace function public.delete_collection(p_collection_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); inbox uuid;
begin
  if exists (select 1 from collections where id = p_collection_id and user_id = uid and is_inbox) then raise exception 'Inbox can’t be deleted.'; end if;
  if not exists (select 1 from collections where id = p_collection_id and user_id = uid) then return; end if;
  inbox := ensure_inbox(uid);
  update products set collection_id = inbox where collection_id = p_collection_id and user_id = uid; -- nothing is lost
  update profiles set default_collection_id = inbox where id = uid and default_collection_id = p_collection_id;
  delete from collections where id = p_collection_id and user_id = uid;
end $$;

create or replace function public.reorder_products(p_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare n int := coalesce(array_length(p_ids, 1), 0);
begin
  update products p set sort_order = n - x.ord + 1
  from unnest(p_ids) with ordinality as x(id, ord)
  where p.id = x.id and p.user_id = auth.uid();
end $$;

create or replace function public.hit_rate_limit(p_user uuid, p_bucket text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = public as $$
declare h int;
begin
  insert into rate_limits as r (user_id, bucket, window_start, hits) values (p_user, p_bucket, now(), 1)
  on conflict (user_id, bucket) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into h;
  return h <= p_max;
end $$;
revoke execute on function public.hit_rate_limit(uuid, text, int, int) from public, anon, authenticated;

grant execute on function public.complete_onboarding(text, text, numeric), public.set_budget(uuid, numeric, text),
  public.delete_collection(uuid), public.reorder_products(uuid[]) to authenticated;

-- ================= Storage: private, per-user folders =================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-images', 'user-images', false, 10485760, array['image/jpeg','image/png','image/webp','image/gif','image/heic'])
on conflict (id) do nothing;

do $$ begin
  create policy "user-images read own" on storage.objects for select to authenticated
    using (bucket_id = 'user-images' and (storage.foldername(name))[1] = auth.uid()::text);
  create policy "user-images insert own" on storage.objects for insert to authenticated
    with check (bucket_id = 'user-images' and (storage.foldername(name))[1] = auth.uid()::text);
  create policy "user-images update own" on storage.objects for update to authenticated
    using (bucket_id = 'user-images' and (storage.foldername(name))[1] = auth.uid()::text);
  create policy "user-images delete own" on storage.objects for delete to authenticated
    using (bucket_id = 'user-images' and (storage.foldername(name))[1] = auth.uid()::text);
exception when duplicate_object then null; end $$;
