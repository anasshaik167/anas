-- =============================================================================
-- AXON Hub — production schema (multi-tenant, RLS-secured)
-- Apply with: supabase db push   (or paste into Supabase SQL Editor)
-- =============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Core tenancy: organizations + profiles (1 profile per auth user)
-- ----------------------------------------------------------------------------
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid,
  plan text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  email text not null,
  full_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('admin','user')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Billing
-- ----------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  provider text,
  provider_subscription_id text,
  plan text not null default 'free',
  status text not null default 'inactive',
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id)
);

-- ----------------------------------------------------------------------------
-- CRM
-- ----------------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  business_name text not null,
  industry text,
  owner_name text,
  email text,
  phone text,
  website text,
  linkedin text,
  country text default 'US',
  revenue_estimate numeric,
  employee_count integer,
  status text default 'Lead',
  deal_size numeric default 10000,
  notes text,
  audit jsonb,
  outreach_sent jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  name text,
  email text,
  phone text,
  title text,
  linkedin text,
  created_at timestamptz default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  name text not null,
  subject text,
  niche text,
  total_leads integer default 0,
  sent integer default 0,
  opens integer default 0,
  clicks integer default 0,
  replies integer default 0,
  meetings_booked integer default 0,
  status text default 'Draft',
  ab_test_version text,
  created_at timestamptz default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  lead_name text,
  business_name text,
  date_time timestamptz,
  status text default 'Scheduled',
  summary text,
  google_calendar_synced boolean default false,
  cal_com_synced boolean default false,
  created_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- Finance
-- ----------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  business_name text,
  amount numeric not null,
  description text,
  method text,
  status text default 'Pending',
  date date default current_date,
  is_upfront_payment boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  transaction_id uuid references public.transactions(id) on delete set null,
  number text not null,
  business_name text,
  amount numeric not null default 0,
  currency text not null default 'USD',
  status text not null default 'draft',
  due_date date,
  issued_at timestamptz not null default now(),
  created_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- Ops: email tracking, tasks, activity log / AI usage, settings
-- ----------------------------------------------------------------------------
create table if not exists public.email_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  lead_id uuid references public.leads(id) on delete set null,
  provider_message_id text,
  event text not null,            -- delivered | opened | clicked | bounced | replied
  recipient text,
  metadata jsonb,
  created_at timestamptz default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  title text not null,
  phase text,
  completed boolean default false,
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  type text not null,             -- e.g. ai.generate, lead.created, payment.captured
  entity text,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz default now()
);

create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  key text not null,
  value jsonb,
  updated_at timestamptz not null default now(),
  unique (organization_id, key)
);

-- Helpful indexes
create index if not exists idx_leads_org on public.leads(organization_id);
create index if not exists idx_leads_email on public.leads(organization_id, lower(email));
create index if not exists idx_tx_org on public.transactions(organization_id);
create index if not exists idx_activities_org on public.activities(organization_id, created_at desc);
create index if not exists idx_email_events_campaign on public.email_events(campaign_id);

-- =============================================================================
-- Helper functions (SECURITY DEFINER to avoid RLS recursion on profiles)
-- =============================================================================
create or replace function public.current_org_id()
returns uuid language sql stable security definer set search_path = public as $$
  select organization_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- updated_at maintenance
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- auto-scope inserts to the caller's org
create or replace function public.set_org_id()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.organization_id is null then new.organization_id := public.current_org_id(); end if;
  return new;
end $$;

-- provision org + profile on signup; org owner becomes admin
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare new_org uuid;
begin
  insert into public.organizations (name, owner_id)
  values (coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)) || '''s Agency', new.id)
  returning id into new_org;

  insert into public.profiles (id, organization_id, email, full_name, avatar_url, role)
  values (
    new.id,
    new_org,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url',
    'admin'
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- attach updated_at + org-scoping triggers
do $$
declare t text;
begin
  foreach t in array array['organizations','profiles','subscriptions','leads','settings'] loop
    execute format('drop trigger if exists trg_updated_%1$s on public.%1$s;', t);
    execute format('create trigger trg_updated_%1$s before update on public.%1$s for each row execute function public.set_updated_at();', t);
  end loop;

  foreach t in array array['leads','contacts','campaigns','appointments','transactions','invoices','email_events','tasks','activities','settings','subscriptions'] loop
    execute format('drop trigger if exists trg_org_%1$s on public.%1$s;', t);
    execute format('create trigger trg_org_%1$s before insert on public.%1$s for each row execute function public.set_org_id();', t);
  end loop;
end $$;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.leads enable row level security;
alter table public.contacts enable row level security;
alter table public.campaigns enable row level security;
alter table public.appointments enable row level security;
alter table public.transactions enable row level security;
alter table public.invoices enable row level security;
alter table public.email_events enable row level security;
alter table public.tasks enable row level security;
alter table public.activities enable row level security;
alter table public.settings enable row level security;

-- organizations: members read; admins update
drop policy if exists org_select on public.organizations;
create policy org_select on public.organizations for select using (id = public.current_org_id());
drop policy if exists org_update on public.organizations;
create policy org_update on public.organizations for update using (id = public.current_org_id() and public.is_admin());

-- profiles: self or same-org read; self-update; admin manages org members
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or organization_id = public.current_org_id());
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert with check (id = auth.uid());
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update using (id = auth.uid());
drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles for update
  using (public.is_admin() and organization_id = public.current_org_id());

-- tenant tables: full access scoped to caller's org
do $$
declare t text;
begin
  foreach t in array array[
    'subscriptions','leads','contacts','campaigns','appointments',
    'transactions','invoices','email_events','tasks','activities','settings'
  ] loop
    execute format('drop policy if exists %1$s_all on public.%1$s;', t);
    execute format(
      'create policy %1$s_all on public.%1$s for all using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());',
      t
    );
  end loop;
end $$;
