-- ============================================================================
-- OffCampus — Cross-College Student Matching & Cafe Meetup Schema (Supabase)
-- Run this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- Storage: Create a PRIVATE bucket named `college-ids` (Dashboard -> Storage).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (extends auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'student' check (role in ('student', 'event_manager', 'admin')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),

  -- Identity
  full_name text not null default '',
  display_name text not null default '',
  college_name text not null default '',
  branch_degree text not null default '',
  graduation_year integer check (graduation_year between 2020 and 2035),
  city_area text not null default 'Pune',

  -- Demographics & Preferences
  gender text check (gender in ('woman', 'man', 'non_binary', 'prefer_not_to_say')),
  preferred_match_mix text not null default 'open_to_all'
    check (preferred_match_mix in ('open_to_all', 'same_gender', 'mixed_cohort')),
  languages text[] not null default array['English']::text[],

  -- Personality & Social Vibe
  social_scale integer not null default 3 check (social_scale between 1 and 5),
  conversation_style text not null default 'deep_talks'
    check (conversation_style in ('deep_talks', 'banter_memes', 'quiet_coworking')),
  energy_timing text not null default 'evening_chai'
    check (energy_timing in ('morning_coffee', 'evening_chai')),

  -- Interests & Cafe Preferences
  interests text[] not null default array[]::text[],
  drink_preference text not null default 'coffee',
  budget_band text not null default '300-500',
  cafe_vibe text not null default 'quiet_corner'
    check (cafe_vibe in ('quiet_corner', 'lively_cafe')),
  preferred_group_size integer not null default 4 check (preferred_group_size in (0, 4, 6)),
  cross_college_diversity boolean not null default true,

  -- Onboarding & Verification Summary
  onboarding_completed boolean not null default false,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'approved', 'rejected')),
  verification_rejection_reason text,
  bio text not null default '',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_city on public.profiles(city_area);
create index if not exists idx_profiles_college on public.profiles(college_name);
create index if not exists idx_profiles_verification on public.profiles(verification_status);

-- Keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile row on Supabase Auth signup & honor pending invites
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite record;
  v_role text := 'student';
  v_verified text := 'unverified';
  v_onboarded boolean := false;
begin
  select id, intended_role
    into v_invite
    from public.admin_invites
   where lower(email) = lower(new.email)
     and status = 'pending'
   limit 1;

  if found and v_invite.intended_role in ('admin', 'event_manager') then
    v_role := v_invite.intended_role;
    v_verified := 'approved';
    v_onboarded := true;
    update public.admin_invites set status = 'accepted' where id = v_invite.id;
  end if;

  insert into public.profiles (
    id, email, full_name, display_name, role, verification_status, onboarding_completed
  )
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    v_role,
    v_verified,
    v_onboarded
  )
  on conflict (id) do nothing;

  -- Link any previously submitted cafe application matching this verified email
  if new.email_confirmed_at is not null then
    update public.cafe_applications
       set user_id = new.id
     where lower(contact_email) = lower(new.email)
       and user_id is null;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. ID VERIFICATIONS (private `college-ids` storage bucket object paths)
-- ----------------------------------------------------------------------------
create table if not exists public.id_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  college_name_snapshot text not null default '',
  reviewed_by uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_id_verifications_user on public.id_verifications(user_id);
create index if not exists idx_id_verifications_status on public.id_verifications(status, submitted_at desc);

-- ----------------------------------------------------------------------------
-- 3. EVENTS (Cafe meetup slots managed by Event Managers & Admins)
-- ----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  cafe_name text not null,
  cafe_address text not null default '',
  city_area text not null default 'Pune',
  event_date timestamptz not null,
  duration_minutes integer not null default 90,
  capacity integer not null default 24 check (capacity > 0),
  budget_band text not null default '300-500'
    check (budget_band in ('150-300', '300-500', '500+')),
  vibe_tag text not null default 'quiet_corner'
    check (vibe_tag in ('quiet_corner', 'lively_cafe')),
  status text not null default 'open' check (status in ('open', 'full', 'closed', 'cancelled')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_events_date on public.events(event_date);
create index if not exists idx_events_city_status on public.events(city_area, status);

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. REGISTRATIONS (Event RSVPs + Check-in status)
-- ----------------------------------------------------------------------------
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rsvp_status text not null default 'confirmed' check (rsvp_status in ('confirmed', 'waitlisted', 'cancelled')),
  checkin_code text unique,
  checked_in boolean not null default false,
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists idx_registrations_event on public.registrations(event_id);
create index if not exists idx_registrations_user on public.registrations(user_id);

-- ----------------------------------------------------------------------------
-- 5. MATCH GROUPS (Cross-college cohorts of 4–6 students)
-- ----------------------------------------------------------------------------
create table if not exists public.match_groups (
  id uuid primary key default gen_random_uuid(),
  cohort_code text not null unique, -- e.g. OC-PNQ-2026-01
  name text not null,
  city_area text not null default 'Pune',
  cafe_suggestion text not null default '',
  meetup_slot text not null default '',
  icebreaker_prompt text not null default '',
  compatibility_score numeric(5,2) not null default 0,
  match_reason text not null default '',
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_match_groups_city on public.match_groups(city_area, status);

-- ----------------------------------------------------------------------------
-- 6. MATCH GROUP MEMBERS (with meetup attendance poll)
-- ----------------------------------------------------------------------------
create table if not exists public.match_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.match_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  poll_response text not null default 'pending'
    check (poll_response in ('pending', 'going', 'maybe', 'cant_make_it')),
  member_reason text not null default '',
  left_at timestamptz,
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create index if not exists idx_group_members_group on public.match_group_members(group_id);
create index if not exists idx_group_members_user on public.match_group_members(user_id);

-- ----------------------------------------------------------------------------
-- 7. GROUP MESSAGES (Online Group Chat; enable Supabase Realtime if desired)
-- ----------------------------------------------------------------------------
create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.match_groups(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  body text not null,
  message_type text not null default 'text' check (message_type in ('text', 'icebreaker', 'system')),
  created_at timestamptz not null default now()
);

create index if not exists idx_group_messages_group_time on public.group_messages(group_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 8. MODERATION REPORTS & USER BLOCKS
-- ----------------------------------------------------------------------------
create table if not exists public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  reported_user_id uuid references public.profiles(id) on delete set null,
  group_id uuid references public.match_groups(id) on delete set null,
  category text not null check (category in ('harassment', 'spam', 'fake_id', 'no_show', 'safety', 'other')),
  reason text not null,
  action_type text not null default 'report' check (action_type in ('report', 'block')),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  admin_notes text,
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_moderation_reports_status on public.moderation_reports(status, created_at desc);

create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id)
);

-- ----------------------------------------------------------------------------
-- 9. CAFE APPLICATIONS (Approval-gated Organizer / Cafe Partner onboarding)
-- ----------------------------------------------------------------------------
create table if not exists public.cafe_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  cafe_name text not null,
  area_address text not null,
  city text not null default 'Pune',
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null default '',
  notes text not null default '',
  source text not null default 'self_apply' check (source in ('self_apply', 'admin_provisioned')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_cafe_applications_status on public.cafe_applications(status, created_at desc);
create index if not exists idx_cafe_applications_email on public.cafe_applications(contact_email);
create index if not exists idx_cafe_applications_user on public.cafe_applications(user_id);

-- ----------------------------------------------------------------------------
-- 10. ADMIN INVITES (Pending partner / cafe role grants before first signup)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  intended_role text not null default 'admin' check (intended_role in ('admin', 'event_manager')),
  invited_by uuid references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_invites_status on public.admin_invites(status);

-- ----------------------------------------------------------------------------
-- 11. AUDIT LOGS (Immutable record of role, partner & authority changes)
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null default '',
  target_id text,
  target_email text not null default '',
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_action on public.audit_logs(action);

-- ----------------------------------------------------------------------------
-- 12. COMMUNITIES (User-created cross-campus interest circles)
-- ----------------------------------------------------------------------------
create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Culture & Arts'
    check (category in ('Tech & Startups', 'Culture & Arts', 'Creative', 'Wellness & Play', 'Academics', 'Other')),
  description text not null default '',
  cadence text not null default '',
  tags text[] not null default array[]::text[],
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (community_id, user_id)
);

create index if not exists idx_communities_created on public.communities(created_at desc);
create index if not exists idx_community_members_comm on public.community_members(community_id);
create index if not exists idx_community_members_user on public.community_members(user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) GUIDANCE & POLICIES
-- Note: The Flask backend uses the Supabase SERVICE_ROLE_KEY server-side and
-- enforces RBAC (`student`, `event_manager`, `admin`) explicitly. These RLS
-- policies protect direct client access via the anon key (e.g., Realtime/Storage).
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.id_verifications enable row level security;
alter table public.events enable row level security;
alter table public.registrations enable row level security;
alter table public.match_groups enable row level security;
alter table public.match_group_members enable row level security;
alter table public.group_messages enable row level security;
alter table public.moderation_reports enable row level security;
alter table public.user_blocks enable row level security;
alter table public.cafe_applications enable row level security;
alter table public.admin_invites enable row level security;
alter table public.audit_logs enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;

-- Helper function to check active role without recursive RLS reads
create or replace function public.current_user_role()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select case when account_status = 'active' then role else null end
    from public.profiles
   where id = auth.uid();
$$;

-- Profiles: users read/update own profile (role & verification_status locked via backend/admin)
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (
    id = auth.uid()
    or public.current_user_role() in ('admin', 'event_manager')
    or exists (
      select 1 from public.match_group_members m1
      join public.match_group_members m2 on m1.group_id = m2.group_id
      where m1.user_id = auth.uid() and m2.user_id = profiles.id
        and m1.left_at is null and m2.left_at is null
    )
  );

-- Prevent direct client-side edits to privileged profile columns via anon/auth keys.
-- Service-role (Flask backend) and postgres superuser remain allowed to update them.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('role', true) in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.created_at is distinct from old.created_at
       or new.role is distinct from old.role
       or new.account_status is distinct from old.account_status
       or new.verification_status is distinct from old.verification_status
       or new.verification_rejection_reason is distinct from old.verification_rejection_reason
       or new.email is distinct from old.email then
      raise exception 'Restricted profile fields can only be modified by an administrator.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_privileges on public.profiles;
create trigger trg_profiles_guard_privileges
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- ID Verifications: own rows or admin
drop policy if exists "id_verifications_select" on public.id_verifications;
create policy "id_verifications_select" on public.id_verifications
  for select using (user_id = auth.uid() or public.current_user_role() = 'admin');

drop policy if exists "id_verifications_insert_own" on public.id_verifications;
create policy "id_verifications_insert_own" on public.id_verifications
  for insert with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and rejection_reason is null
  );

-- Events: publicly readable; writable by active event_manager/admin
drop policy if exists "events_select_all" on public.events;
create policy "events_select_all" on public.events
  for select using (true);

drop policy if exists "events_manage_staff" on public.events;
create policy "events_manage_staff" on public.events
  for all
  using (public.current_user_role() in ('event_manager', 'admin'))
  with check (public.current_user_role() in ('event_manager', 'admin'));

-- Registrations: own rows or staff
drop policy if exists "registrations_select" on public.registrations;
create policy "registrations_select" on public.registrations
  for select using (user_id = auth.uid() or public.current_user_role() in ('event_manager', 'admin'));

-- Match groups & members: group members or admin
drop policy if exists "match_groups_select" on public.match_groups;
create policy "match_groups_select" on public.match_groups
  for select using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.match_group_members m
      where m.group_id = match_groups.id and m.user_id = auth.uid() and m.left_at is null
    )
  );

drop policy if exists "match_group_members_select" on public.match_group_members;
create policy "match_group_members_select" on public.match_group_members
  for select using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.match_group_members m
      where m.group_id = match_group_members.group_id and m.user_id = auth.uid() and m.left_at is null
    )
  );

-- Group messages: members of the group or admin
drop policy if exists "group_messages_select" on public.group_messages;
create policy "group_messages_select" on public.group_messages
  for select using (
    public.current_user_role() = 'admin'
    or exists (
      select 1 from public.match_group_members m
      where m.group_id = group_messages.group_id and m.user_id = auth.uid() and m.left_at is null
    )
  );

drop policy if exists "group_messages_insert" on public.group_messages;
create policy "group_messages_insert" on public.group_messages
  for insert with check (
    sender_id = auth.uid()
    and message_type in ('text', 'icebreaker')
    and char_length(body) between 1 and 1500
    and exists (
      select 1 from public.match_group_members m
      where m.group_id = group_messages.group_id and m.user_id = auth.uid() and m.left_at is null
    )
  );

-- Moderation reports: reporter sees own, admin sees all
drop policy if exists "reports_select" on public.moderation_reports;
create policy "reports_select" on public.moderation_reports
  for select using (reporter_id = auth.uid() or public.current_user_role() = 'admin');

drop policy if exists "reports_insert_own" on public.moderation_reports;
create policy "reports_insert_own" on public.moderation_reports
  for insert with check (
    reporter_id = auth.uid()
    and status = 'open'
    and resolved_by is null
    and resolved_at is null
    and admin_notes is null
  );

-- Blocks: own rows or admin
drop policy if exists "blocks_manage_own" on public.user_blocks;
create policy "blocks_manage_own" on public.user_blocks
  for all
  using (blocker_id = auth.uid() or public.current_user_role() = 'admin')
  with check (blocker_id = auth.uid() or public.current_user_role() = 'admin');

-- Cafe applications: applicant sees own row, admin manages all
drop policy if exists "cafe_applications_select" on public.cafe_applications;
create policy "cafe_applications_select" on public.cafe_applications
  for select using (user_id = auth.uid() or public.current_user_role() = 'admin');

drop policy if exists "cafe_applications_insert" on public.cafe_applications;
create policy "cafe_applications_insert" on public.cafe_applications
  for insert with check (
    (user_id = auth.uid() or user_id is null)
    and status = 'pending'
    and source = 'self_apply'
    and reviewed_by is null
    and reviewed_at is null
  );

drop policy if exists "cafe_applications_admin_manage" on public.cafe_applications;
create policy "cafe_applications_admin_manage" on public.cafe_applications
  for update
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Admin invites & audit logs: strictly admin only
drop policy if exists "admin_invites_admin_only" on public.admin_invites;
create policy "admin_invites_admin_only" on public.admin_invites
  for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read" on public.audit_logs
  for select using (public.current_user_role() = 'admin');

drop policy if exists "audit_logs_admin_insert" on public.audit_logs;
create policy "audit_logs_admin_insert" on public.audit_logs
  for insert with check (public.current_user_role() = 'admin');

-- Communities: authenticated users read, create own, and manage own membership
drop policy if exists "communities_select_auth" on public.communities;
create policy "communities_select_auth" on public.communities
  for select to authenticated using (true);

drop policy if exists "communities_insert_own" on public.communities;
create policy "communities_insert_own" on public.communities
  for insert to authenticated
  with check (created_by = auth.uid() and char_length(name) between 2 and 120);

drop policy if exists "communities_delete_own_or_admin" on public.communities;
create policy "communities_delete_own_or_admin" on public.communities
  for delete to authenticated
  using (created_by = auth.uid() or public.current_user_role() = 'admin');

drop policy if exists "community_members_select_auth" on public.community_members;
create policy "community_members_select_auth" on public.community_members
  for select to authenticated using (true);

drop policy if exists "community_members_insert_own" on public.community_members;
create policy "community_members_insert_own" on public.community_members
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "community_members_delete_own" on public.community_members;
create policy "community_members_delete_own" on public.community_members
  for delete to authenticated
  using (user_id = auth.uid() or public.current_user_role() = 'admin');

-- Least-privilege SQL grants (defense in depth alongside RLS)
grant usage on schema public to anon, authenticated, service_role;
revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;
grant select on public.events to anon;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- Optional: Enable Realtime on group_messages for live chat
-- alter publication supabase_realtime add table public.group_messages;

-- ============================================================================
-- STORAGE BUCKET POLICIES FOR PRIVATE `college-ids` BUCKET
-- First create bucket `college-ids` with Public = OFF in Supabase Dashboard.
-- Users can upload only inside their own `<auth.uid()>/...` prefix.
-- Admins review via backend-generated short-lived Signed URLs (15 min TTL).
-- ============================================================================
-- insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- values (
--   'college-ids',
--   'college-ids',
--   false,
--   8388608,
--   array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
-- )
-- on conflict (id) do update
--   set public = false,
--       file_size_limit = 8388608,
--       allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
--
-- create policy "students_upload_own_id" on storage.objects
--   for insert to authenticated
--   with check (bucket_id = 'college-ids' and (storage.foldername(name))[1] = auth.uid()::text);
--
-- create policy "students_read_own_id" on storage.objects
--   for select to authenticated
--   using (bucket_id = 'college-ids' and (storage.foldername(name))[1] = auth.uid()::text);
