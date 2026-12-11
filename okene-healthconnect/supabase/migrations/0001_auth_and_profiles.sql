-- ============================================================================
-- Okene HealthConnect — Stage 02: Authentication, User Onboarding & RBAC
-- Run this script in the Supabase SQL Editor (or via `supabase db push`).
-- ============================================================================

-- 1. Role enumeration matching the 6 platform roles
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum (
      'patient',
      'doctor',
      'nurse',
      'healthcare_worker',
      'facility_admin',
      'super_admin'
    );
  end if;
end
$$;

-- 2. Profiles table linked 1:1 with auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'patient',
  first_name text not null default '',
  last_name text not null default '',
  email text,
  phone text,
  date_of_birth date,
  gender text check (gender is null or gender in ('female', 'male', 'prefer_not_to_say')),
  preferred_ward text,
  emergency_contact_name text,
  emergency_contact_phone text,
  onboarding_completed boolean not null default false,
  facility_id uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_phone_idx on public.profiles (phone);

-- 3. Keep updated_at current
create or replace function public.set_profiles_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_profiles_updated_at();

-- 4. Security trigger: block privilege escalation via client profile updates.
-- Only service_role (backend admin scripts / Supabase dashboard) or an active super_admin
-- can change `role`, `facility_id`, or `is_active`.
create or replace function public.prevent_unauthorized_profile_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_is_super_admin boolean := false;
begin
  if (
    new.role is distinct from old.role
    or new.facility_id is distinct from old.facility_id
    or new.is_active is distinct from old.is_active
  ) then
    if current_setting('request.jwt.claim.role', true) = 'service_role' or auth.uid() is null then
      return new;
    end if;

    select exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'super_admin'
        and p.is_active = true
    ) into caller_is_super_admin;

    if not caller_is_super_admin then
      raise exception 'Unauthorized attempt to modify protected role or facility fields.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_escalation on public.profiles;
create trigger trg_prevent_profile_escalation
  before update on public.profiles
  for each row
  execute function public.prevent_unauthorized_profile_escalation();

-- 5. Auto-provision patient profile on sign-up.
-- Self-registration ALWAYS creates a 'patient' profile regardless of raw_user_meta_data.
-- Staff roles must be provisioned/promoted by an authorized administrator.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_gender text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'gender', '')), '');
  raw_dob text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'date_of_birth', '')), '');
  parsed_dob date := null;
begin
  if raw_gender is not null and raw_gender not in ('female', 'male', 'prefer_not_to_say') then
    raw_gender := null;
  end if;

  if raw_dob is not null and raw_dob ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      parsed_dob := raw_dob::date;
    exception when others then
      parsed_dob := null;
    end;
  end if;

  insert into public.profiles (
    id,
    role,
    first_name,
    last_name,
    email,
    phone,
    date_of_birth,
    gender
  )
  values (
    new.id,
    'patient',
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'first_name'), ''), ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'last_name'), ''), ''),
    coalesce(new.email, nullif(trim(new.raw_user_meta_data ->> 'email'), '')),
    coalesce(new.phone, nullif(trim(new.raw_user_meta_data ->> 'phone'), '')),
    parsed_dob,
    raw_gender
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

-- 6. Helper function for RLS policies without recursive self-select issues
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
    and is_active = true
  limit 1;
$$;

-- 7. Row Level Security
alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Admins can read profiles" on public.profiles;
create policy "Admins can read profiles"
  on public.profiles
  for select
  to authenticated
  using (public.current_user_role() in ('facility_admin', 'super_admin'));

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Super admins can manage profiles" on public.profiles;
create policy "Super admins can manage profiles"
  on public.profiles
  for all
  to authenticated
  using (public.current_user_role() = 'super_admin')
  with check (public.current_user_role() = 'super_admin');
