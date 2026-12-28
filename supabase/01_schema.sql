-- ============================================================
-- GitaMala — Complete Supabase PostgreSQL Schema
-- Run this file FIRST in the Supabase SQL Editor, then run
-- supabase/02_seed.sql.
-- ============================================================

-- ============================================================
-- 0. Extensions
-- ============================================================
create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";

-- ============================================================
-- 1. sangha_groups (Temple / Community Groups)
-- ============================================================
create table if not exists public.sangha_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  city text,
  country_code char(2),
  temple_name text,
  description text,
  logo_url text,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 2. profiles (Devotee Accounts — strictly inherits auth.users.id)
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Devotee',
  avatar_url text,
  country_code char(2),
  city text,
  temple_group_id uuid references public.sangha_groups(id) on delete set null,
  personal_devotional_mode boolean not null default false,
  daily_sankalpa_goal integer not null default 16
    check (daily_sankalpa_goal > 0),
  total_rounds integer not null default 0
    check (total_rounds >= 0),
  current_streak integer not null default 0
    check (current_streak >= 0),
  longest_streak integer not null default 0
    check (longest_streak >= 0),
  last_chanted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 3. sangha_memberships
-- ============================================================
create table if not exists public.sangha_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid not null references public.sangha_groups(id) on delete cascade,
  role text not null default 'member'
    check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  unique (user_id, group_id)
);

-- ============================================================
-- 4. japa_sessions (Live Mala + Quick Manual Logs)
-- ============================================================
create table if not exists public.japa_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null
    check (mode in ('live_mala', 'quick_manual')),
  rounds_chanted integer not null
    check (rounds_chanted > 0),
  beads_per_round integer not null default 108
    check (beads_per_round >= 9 and beads_per_round <= 216),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer,
  device_info jsonb,
  note text,
  is_manual_log boolean not null default false,
  integrity_flag boolean not null default false,
  integrity_reason text,
  created_at timestamptz not null default now(),

  -- Relaxed duration constraint (paired with enforce_japa_session_integrity trigger)
  -- so unusually fast live sessions are flagged quietly instead of throwing 23514.
  constraint japa_sessions_duration_logic check (
    (is_manual_log = true)
    or (
      is_manual_log = false
      and ended_at is not null
      and duration_seconds is not null
      and duration_seconds > 0
    )
  )
);

-- ============================================================
-- 5. gita_chapters_meta (18 chapters, 700 verses)
-- ============================================================
create table if not exists public.gita_chapters_meta (
  chapter_number integer primary key
    check (chapter_number between 1 and 18),
  sanskrit_name text not null,
  english_title text not null,
  subtitle text not null,
  verse_count integer not null check (verse_count > 0),
  themes text[],
  order_index integer not null default 1
);

-- ============================================================
-- 6. gita_verse_progress
-- ============================================================
create table if not exists public.gita_verse_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  chapter_number integer not null
    references public.gita_chapters_meta(chapter_number),
  verse_id text not null, -- e.g. "1.1", "2.47", "1.16-18"
  status text not null default 'not_started'
    check (status in ('not_started', 'read', 'studied', 'memorized')),
  is_bookmarked boolean not null default false,
  personal_notes text,
  last_read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, verse_id)
);

-- ============================================================
-- 7. chant_rooms (Live Chant Together)
-- ============================================================
create table if not exists public.chant_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  description text,
  host_id uuid references public.profiles(id) on delete set null,
  audio_url text,
  is_active boolean not null default false,
  current_round integer not null default 1
    check (current_round > 0),
  settings jsonb not null default
    '{"beads_per_round":108,"playback_speed":1.0,"auto_pace_seconds":null}'::jsonb,
  started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 8. user_milestones
-- ============================================================
create table if not exists public.user_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  milestone_key text not null,
  title text not null,
  description text,
  badge_icon text not null,
  earned_at timestamptz not null default now(),
  unique (user_id, milestone_key)
);

-- ============================================================
-- 9. Indexes
-- ============================================================
create index if not exists idx_sangha_groups_country on public.sangha_groups(country_code);
create index if not exists idx_sangha_groups_public on public.sangha_groups(is_public);

create index if not exists idx_profiles_temple_group on public.profiles(temple_group_id);
create index if not exists idx_profiles_country on public.profiles(country_code);
create index if not exists idx_profiles_total_rounds on public.profiles(total_rounds desc);
create index if not exists idx_profiles_last_chanted on public.profiles(last_chanted_at desc);

create index if not exists idx_sangha_memberships_user on public.sangha_memberships(user_id);
create index if not exists idx_sangha_memberships_group on public.sangha_memberships(group_id);

create index if not exists idx_japa_sessions_user on public.japa_sessions(user_id);
create index if not exists idx_japa_sessions_created on public.japa_sessions(created_at desc);
create index if not exists idx_japa_sessions_user_created on public.japa_sessions(user_id, created_at desc);
create index if not exists idx_japa_sessions_integrity on public.japa_sessions(integrity_flag) where integrity_flag = true;

create index if not exists idx_gita_verse_progress_user on public.gita_verse_progress(user_id);
create index if not exists idx_gita_verse_progress_chapter on public.gita_verse_progress(chapter_number);
create index if not exists idx_gita_verse_progress_status on public.gita_verse_progress(status);

create index if not exists idx_chant_rooms_active on public.chant_rooms(is_active) where is_active = true;
create index if not exists idx_chant_rooms_slug on public.chant_rooms(slug);

create index if not exists idx_user_milestones_user on public.user_milestones(user_id);

-- ============================================================
-- 10. Row Level Security (RLS)
-- ============================================================
alter table public.profiles enable row level security;
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select using (true);
drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id);

alter table public.sangha_groups enable row level security;
drop policy if exists "Sangha groups are viewable by everyone" on public.sangha_groups;
create policy "Sangha groups are viewable by everyone"
  on public.sangha_groups for select using (true);
drop policy if exists "Authenticated users can create sangha groups" on public.sangha_groups;
create policy "Authenticated users can create sangha groups"
  on public.sangha_groups for insert with check (auth.role() = 'authenticated');

alter table public.sangha_memberships enable row level security;
drop policy if exists "Sangha memberships are viewable by everyone" on public.sangha_memberships;
create policy "Sangha memberships are viewable by everyone"
  on public.sangha_memberships for select using (true);
drop policy if exists "Users can manage their own memberships" on public.sangha_memberships;
create policy "Users can manage their own memberships"
  on public.sangha_memberships for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.japa_sessions enable row level security;
drop policy if exists "Users can view their own japa sessions" on public.japa_sessions;
create policy "Users can view their own japa sessions"
  on public.japa_sessions for select using (auth.uid() = user_id);
drop policy if exists "Users can insert their own japa sessions" on public.japa_sessions;
create policy "Users can insert their own japa sessions"
  on public.japa_sessions for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own japa sessions (24h window)" on public.japa_sessions;
create policy "Users can update their own japa sessions (24h window)"
  on public.japa_sessions for update
  using (auth.uid() = user_id and created_at > now() - interval '24 hours');

alter table public.gita_chapters_meta enable row level security;
drop policy if exists "Gita chapters are viewable by everyone" on public.gita_chapters_meta;
create policy "Gita chapters are viewable by everyone"
  on public.gita_chapters_meta for select using (true);

alter table public.gita_verse_progress enable row level security;
drop policy if exists "Users can manage their own Gita progress" on public.gita_verse_progress;
create policy "Users can manage their own Gita progress"
  on public.gita_verse_progress for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.chant_rooms enable row level security;
drop policy if exists "Chant rooms are viewable by everyone" on public.chant_rooms;
create policy "Chant rooms are viewable by everyone"
  on public.chant_rooms for select using (true);
drop policy if exists "Authenticated users can create chant rooms" on public.chant_rooms;
create policy "Authenticated users can create chant rooms"
  on public.chant_rooms for insert with check (auth.role() = 'authenticated');
drop policy if exists "Room hosts can update their own rooms" on public.chant_rooms;
create policy "Room hosts can update their own rooms"
  on public.chant_rooms for update using (auth.uid() = host_id);

alter table public.user_milestones enable row level security;
drop policy if exists "Users can view their own milestones" on public.user_milestones;
create policy "Users can view their own milestones"
  on public.user_milestones for select using (auth.uid() = user_id);
drop policy if exists "Service role can insert milestones" on public.user_milestones;
create policy "Service role can insert milestones"
  on public.user_milestones for insert with check (auth.role() = 'service_role');

-- ============================================================
-- 11. Triggers: timestamps, profile creation, integrity & stats
-- ============================================================
create or replace function public.update_updated_at_column()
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
  for each row execute function public.update_updated_at_column();

drop trigger if exists trg_chant_rooms_updated_at on public.chant_rooms;
create trigger trg_chant_rooms_updated_at
  before update on public.chant_rooms
  for each row execute function public.update_updated_at_column();

drop trigger if exists trg_gita_verse_progress_updated_at on public.gita_verse_progress;
create trigger trg_gita_verse_progress_updated_at
  before update on public.gita_verse_progress
  for each row execute function public.update_updated_at_column();

-- Auto-create a public.profiles row whenever a user signs up (Google / Email / Anonymous)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      'Devotee'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Server-side pace validation proportional to beads_per_round.
create or replace function public.enforce_japa_session_integrity()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_min_seconds integer;
begin
  if new.is_manual_log = false then
    v_min_seconds := greatest(
      15,
      round((new.beads_per_round::numeric / 108.0) * 180 * new.rounds_chanted)::integer
    );
    if coalesce(new.duration_seconds, 0) < v_min_seconds then
      new.integrity_flag := true;
      new.integrity_reason := coalesce(
        new.integrity_reason,
        format('server_pace_below_threshold_%ss_min_%ss', coalesce(new.duration_seconds, 0), v_min_seconds)
      );
    end if;
  elsif new.rounds_chanted > 32 then
    new.integrity_flag := true;
    new.integrity_reason := coalesce(new.integrity_reason, 'manual_bulk_log_above_32');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_japa_integrity on public.japa_sessions;
create trigger trg_enforce_japa_integrity
  before insert on public.japa_sessions
  for each row execute function public.enforce_japa_session_integrity();

-- Roll valid (unflagged) japa rounds into the devotee's profile total.
create or replace function public.update_profile_rounds_after_session()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.integrity_flag = false then
    update public.profiles
    set
      total_rounds = total_rounds + new.rounds_chanted,
      last_chanted_at = coalesce(new.ended_at, now()),
      updated_at = now()
    where id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_update_profile_rounds_after_session on public.japa_sessions;
create trigger trg_update_profile_rounds_after_session
  after insert on public.japa_sessions
  for each row execute function public.update_profile_rounds_after_session();

-- ============================================================
-- 12. Aggregated Leaderboard & Global Stats RPCs (Security Definer)
-- ============================================================

-- A. Individual period leaderboard (daily / weekly / monthly / all_time)
--    Respects personal_devotional_mode: hides private devotees from public view
--    (while letting a signed-in private devotee still see their own unranked row).
create or replace function public.get_period_leaderboard(
  p_period text default 'daily',
  p_country_code text default null,
  p_group_id uuid default null,
  p_limit int default 50,
  p_offset int default 0
)
returns table (
  rank bigint,
  user_id uuid,
  display_name text,
  avatar_url text,
  country_code text,
  city text,
  temple_group_name text,
  period_rounds bigint,
  total_rounds integer,
  current_streak integer,
  personal_devotional_mode boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_window_start timestamptz;
begin
  case lower(coalesce(p_period, 'daily'))
    when 'daily' then
      v_window_start := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
    when 'weekly' then
      v_window_start := (date_trunc('day', now() at time zone 'utc') - interval '6 days') at time zone 'utc';
    when 'monthly' then
      v_window_start := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
    when 'all_time' then
      v_window_start := null;
    else
      v_window_start := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  end case;

  return query
  with session_totals as (
    select
      js.user_id as st_user_id,
      sum(js.rounds_chanted)::bigint as st_period_sum
    from public.japa_sessions js
    where js.integrity_flag = false
      and (v_window_start is null or js.created_at >= v_window_start)
    group by js.user_id
  ),
  aggregated as (
    select
      p.id as agg_user_id,
      p.display_name as agg_display_name,
      p.avatar_url as agg_avatar_url,
      p.country_code::text as agg_country_code,
      p.city as agg_city,
      sg.name as agg_group_name,
      coalesce(st.st_period_sum, 0)::bigint as agg_period_rounds,
      p.total_rounds as agg_total_rounds,
      p.current_streak as agg_current_streak,
      p.personal_devotional_mode as agg_private_mode
    from public.profiles p
    inner join session_totals st on st.st_user_id = p.id
    left join public.sangha_groups sg on sg.id = p.temple_group_id
    where (p.personal_devotional_mode = false or p.id = auth.uid())
      and (
        p_country_code is null
        or upper(trim(p.country_code::text)) = upper(trim(p_country_code))
      )
      and (
        p_group_id is null
        or p.temple_group_id = p_group_id
        or exists (
          select 1
          from public.sangha_memberships sm
          where sm.user_id = p.id
            and sm.group_id = p_group_id
        )
      )
  ),
  ranked as (
    select
      case
        when agg.agg_private_mode then null::bigint
        else rank() over (
          partition by agg.agg_private_mode
          order by agg.agg_period_rounds desc, agg.agg_total_rounds desc
        )
      end as r_rank,
      agg.*
    from aggregated agg
  )
  select
    r.r_rank,
    r.agg_user_id,
    r.agg_display_name,
    r.agg_avatar_url,
    r.agg_country_code,
    r.agg_city,
    r.agg_group_name,
    r.agg_period_rounds,
    r.agg_total_rounds,
    r.agg_current_streak,
    r.agg_private_mode
  from ranked r
  order by
    r.agg_private_mode asc,
    r.agg_period_rounds desc,
    r.agg_total_rounds desc,
    r.agg_user_id asc
  limit greatest(1, least(p_limit, 200))
  offset greatest(0, p_offset);
end;
$$;

-- B. Temple / Sangha group leaderboard
--    Includes contributions from ALL group members (even those in private mode)
--    without exposing any individual identity.
create or replace function public.get_sangha_group_leaderboard(
  p_period text default 'daily',
  p_country_code text default null,
  p_limit int default 50,
  p_offset int default 0
)
returns table (
  group_rank bigint,
  group_id uuid,
  group_name text,
  temple_name text,
  city text,
  country_code text,
  member_count bigint,
  period_rounds bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_window_start timestamptz;
begin
  case lower(coalesce(p_period, 'daily'))
    when 'daily' then
      v_window_start := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
    when 'weekly' then
      v_window_start := (date_trunc('day', now() at time zone 'utc') - interval '6 days') at time zone 'utc';
    when 'monthly' then
      v_window_start := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
    when 'all_time' then
      v_window_start := null;
    else
      v_window_start := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  end case;

  return query
  with distinct_members as (
    select p.temple_group_id as dm_group_id, p.id as dm_user_id
    from public.profiles p
    where p.temple_group_id is not null
    union
    select sm.group_id as dm_group_id, sm.user_id as dm_user_id
    from public.sangha_memberships sm
  ),
  group_totals as (
    select
      sg.id as gt_group_id,
      sg.name as gt_name,
      sg.temple_name as gt_temple_name,
      sg.city as gt_city,
      sg.country_code::text as gt_country_code,
      count(distinct dm.dm_user_id)::bigint as gt_member_count,
      coalesce(sum(js.rounds_chanted), 0)::bigint as gt_period_rounds
    from public.sangha_groups sg
    left join distinct_members dm on dm.dm_group_id = sg.id
    left join public.japa_sessions js
      on js.user_id = dm.dm_user_id
      and js.integrity_flag = false
      and (v_window_start is null or js.created_at >= v_window_start)
    where sg.is_public = true
      and (
        p_country_code is null
        or upper(trim(sg.country_code::text)) = upper(trim(p_country_code))
      )
    group by sg.id, sg.name, sg.temple_name, sg.city, sg.country_code
  )
  select
    rank() over (order by gt.gt_period_rounds desc, gt.gt_member_count desc) as group_rank,
    gt.gt_group_id,
    gt.gt_name,
    gt.gt_temple_name,
    gt.gt_city,
    gt.gt_country_code,
    gt.gt_member_count,
    gt.gt_period_rounds
  from group_totals gt
  order by gt.gt_period_rounds desc, gt.gt_member_count desc, gt.gt_name asc
  limit greatest(1, least(p_limit, 200))
  offset greatest(0, p_offset);
end;
$$;

-- C. Single devotee's daily rounds (timezone-aware & privacy-guarded)
create or replace function public.get_user_daily_rounds(
  p_user_id uuid,
  p_date date default current_date,
  p_timezone text default 'UTC'
)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sum integer;
begin
  if auth.uid() is distinct from p_user_id then
    if not exists (
      select 1
      from public.profiles p
      where p.id = p_user_id
        and p.personal_devotional_mode = false
    ) then
      return 0;
    end if;
  end if;

  select coalesce(sum(js.rounds_chanted), 0)::int
  into v_sum
  from public.japa_sessions js
  where js.user_id = p_user_id
    and js.integrity_flag = false
    and (js.created_at at time zone p_timezone)::date = p_date;

  return v_sum;
end;
$$;

-- D. Hero Live Global Stats (anonymous aggregate across all valid sessions)
create or replace function public.get_global_stats()
returns table (
  today_rounds bigint,
  all_time_rounds bigint,
  total_devotees bigint,
  active_chant_rooms bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(
      sum(js.rounds_chanted) filter (
        where js.created_at >= (date_trunc('day', now() at time zone 'utc') at time zone 'utc')
      ),
      0
    )::bigint as today_rounds,
    coalesce(sum(js.rounds_chanted), 0)::bigint as all_time_rounds,
    (select count(*)::bigint from public.profiles) as total_devotees,
    (select count(*)::bigint from public.chant_rooms where is_active = true) as active_chant_rooms
  from public.japa_sessions js
  where js.integrity_flag = false;
$$;

grant execute on function public.get_period_leaderboard(text, text, uuid, int, int) to anon, authenticated;
grant execute on function public.get_sangha_group_leaderboard(text, text, int, int) to anon, authenticated;
grant execute on function public.get_user_daily_rounds(uuid, date, text) to anon, authenticated;
grant execute on function public.get_global_stats() to anon, authenticated;
