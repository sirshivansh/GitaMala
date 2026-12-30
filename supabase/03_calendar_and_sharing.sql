-- ============================================================
-- GitaMala — Migration 03: Sadhana Calendar, Streaks,
-- Soft-Delete Recalculation & Public Day-Share RPCs
--
-- Run this AFTER supabase/01_schema.sql and supabase/02_seed.sql.
-- Safe to re-run (idempotent).
-- ============================================================

-- 1. Extend public.profiles with public_handle, public_calendar_enabled, timezone
alter table public.profiles
  add column if not exists public_handle text,
  add column if not exists public_calendar_enabled boolean not null default true,
  add column if not exists timezone text not null default 'UTC';

-- Helper to generate a clean URL-safe public handle from display_name + user id suffix
create or replace function public.generate_public_handle(p_name text, p_user_id uuid)
returns text
language sql
immutable
as $$
  select lower(
    coalesce(
      nullif(
        trim(both '-' from regexp_replace(coalesce(p_name, 'devotee'), '[^a-zA-Z0-9]+', '-', 'g')),
        ''
      ),
      'devotee'
    )
  ) || '-' || substr(replace(p_user_id::text, '-', ''), 1, 6);
$$;

-- Backfill any existing profiles lacking a handle
update public.profiles
set public_handle = public.generate_public_handle(display_name, id)
where public_handle is null or trim(public_handle) = '';

create unique index if not exists idx_profiles_public_handle_unique
  on public.profiles (lower(public_handle));

-- Update handle_new_user() so every new signup receives a clean handle automatically
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    'Devotee'
  );

  insert into public.profiles (id, display_name, avatar_url, public_handle)
  values (
    new.id,
    v_name,
    new.raw_user_meta_data ->> 'avatar_url',
    public.generate_public_handle(v_name, new.id)
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 2. Extend public.japa_sessions for local_date, naam_count, public notes & soft-delete
alter table public.japa_sessions
  add column if not exists local_date date,
  add column if not exists naam_count integer not null default 0,
  add column if not exists note_is_public boolean not null default false,
  add column if not exists deleted_at timestamptz;

-- Allow partial naam japa entries (e.g., 54 naam = 0 whole rounds, 54 naam_count)
alter table public.japa_sessions
  drop constraint if exists japa_sessions_rounds_chanted_check;
alter table public.japa_sessions
  add constraint japa_sessions_rounds_chanted_check check (rounds_chanted >= 0);

alter table public.japa_sessions
  drop constraint if exists japa_sessions_amount_positive;
alter table public.japa_sessions
  add constraint japa_sessions_amount_positive check (rounds_chanted > 0 or naam_count > 0);

alter table public.japa_sessions
  drop constraint if exists japa_sessions_naam_count_check;
alter table public.japa_sessions
  add constraint japa_sessions_naam_count_check check (naam_count >= 0);

-- Backfill local_date and naam_count on existing rows
update public.japa_sessions
set
  local_date = coalesce(local_date, (coalesce(ended_at, created_at) at time zone 'UTC')::date),
  naam_count = case when naam_count = 0 then rounds_chanted * beads_per_round else naam_count end
where local_date is null or naam_count = 0;

create index if not exists idx_japa_sessions_user_local_date
  on public.japa_sessions (user_id, local_date desc)
  where deleted_at is null;

create index if not exists idx_japa_sessions_active
  on public.japa_sessions (created_at desc)
  where deleted_at is null and integrity_flag = false;

-- Allow owners to soft-delete or hard-delete their own sessions
drop policy if exists "Users can update their own japa sessions (24h window)" on public.japa_sessions;
drop policy if exists "Users can update their own japa sessions" on public.japa_sessions;
create policy "Users can update their own japa sessions"
  on public.japa_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own japa sessions" on public.japa_sessions;
create policy "Users can delete their own japa sessions"
  on public.japa_sessions for delete
  using (auth.uid() = user_id);

-- 3. Before-insert/update normalization + integrity trigger
create or replace function public.enforce_japa_session_integrity()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_min_seconds integer;
  v_tz text;
begin
  -- Ensure naam_count always matches at least rounds * beads_per_round
  if coalesce(new.naam_count, 0) <= 0 and new.rounds_chanted > 0 then
    new.naam_count := new.rounds_chanted * new.beads_per_round;
  elsif new.rounds_chanted = 0 and new.naam_count >= new.beads_per_round then
    new.rounds_chanted := floor(new.naam_count::numeric / new.beads_per_round::numeric)::integer;
  end if;

  -- Ensure local_date is always populated (avoids UTC drift on streaks/calendar)
  if new.local_date is null then
    select coalesce(nullif(p.timezone, ''), 'UTC')
    into v_tz
    from public.profiles p
    where p.id = new.user_id;

    new.local_date := (coalesce(new.ended_at, new.created_at, now()) at time zone coalesce(v_tz, 'UTC'))::date;
  end if;

  if new.is_manual_log = false and new.rounds_chanted > 0 then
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

-- 4. Authoritative Profile Totals & Streaks Recalculation (No Stale Totals!)
create or replace function public.recompute_profile_stats(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tz text := 'UTC';
  v_today date;
  v_total_rounds integer := 0;
  v_last_chanted timestamptz;
  v_current_streak integer := 0;
  v_longest_streak integer := 0;
  v_prev_date date;
  v_run integer := 0;
  v_latest_active date;
  v_rec record;
begin
  select coalesce(nullif(p.timezone, ''), 'UTC')
  into v_tz
  from public.profiles p
  where p.id = p_user_id;

  if not found then
    return;
  end if;

  begin
    v_today := (now() at time zone v_tz)::date;
  exception when others then
    v_tz := 'UTC';
    v_today := (now() at time zone 'UTC')::date;
  end;

  select
    coalesce(sum(js.rounds_chanted), 0)::integer,
    max(coalesce(js.ended_at, js.created_at))
  into v_total_rounds, v_last_chanted
  from public.japa_sessions js
  where js.user_id = p_user_id
    and js.deleted_at is null
    and js.integrity_flag = false;

  -- Compute longest streak and latest active date from distinct local dates
  for v_rec in
    select distinct coalesce(js.local_date, (coalesce(js.ended_at, js.created_at) at time zone v_tz)::date) as d
    from public.japa_sessions js
    where js.user_id = p_user_id
      and js.deleted_at is null
      and js.integrity_flag = false
      and (js.rounds_chanted > 0 or js.naam_count > 0)
    order by d asc
  loop
    if v_prev_date is not null and v_rec.d = v_prev_date + 1 then
      v_run := v_run + 1;
    else
      v_run := 1;
    end if;
    if v_run > v_longest_streak then
      v_longest_streak := v_run;
    end if;
    v_prev_date := v_rec.d;
    v_latest_active := v_rec.d;
  end loop;

  -- Current streak stays alive if the latest active date is today or yesterday
  if v_latest_active is not null and (v_latest_active = v_today or v_latest_active = v_today - 1) then
    v_current_streak := v_run;
  else
    v_current_streak := 0;
  end if;

  update public.profiles
  set
    total_rounds = v_total_rounds,
    current_streak = v_current_streak,
    longest_streak = v_longest_streak,
    last_chanted_at = v_last_chanted,
    updated_at = now()
  where id = p_user_id;
end;
$$;

-- Replace the old insert-only trigger with a full INSERT/UPDATE/DELETE recalculation trigger
drop trigger if exists trg_update_profile_rounds_after_session on public.japa_sessions;
create or replace function public.trg_fn_recompute_profile_after_session()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recompute_profile_stats(old.user_id);
    return old;
  elsif tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id then
      perform public.recompute_profile_stats(old.user_id);
    end if;
    perform public.recompute_profile_stats(new.user_id);
    return new;
  else
    perform public.recompute_profile_stats(new.user_id);
    return new;
  end if;
end;
$$;

create trigger trg_update_profile_rounds_after_session
  after insert or update of deleted_at, rounds_chanted, naam_count, integrity_flag, local_date or delete
  on public.japa_sessions
  for each row execute function public.trg_fn_recompute_profile_after_session();

-- 5. Update existing RPCs to exclude soft-deleted rows (deleted_at is null)
drop function if exists public.get_period_leaderboard(text, text, uuid, int, int);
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
  personal_devotional_mode boolean,
  public_handle text,
  public_calendar_enabled boolean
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
    where js.deleted_at is null
      and js.integrity_flag = false
      and (v_window_start is null or js.created_at >= v_window_start)
    group by js.user_id
    having sum(js.rounds_chanted) > 0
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
      p.personal_devotional_mode as agg_private_mode,
      p.public_handle as agg_public_handle,
      p.public_calendar_enabled as agg_public_calendar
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
    r.agg_private_mode,
    case when r.agg_private_mode then null else r.agg_public_handle end,
    case when r.agg_private_mode then false else r.agg_public_calendar end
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
      and js.deleted_at is null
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
  where gt.gt_period_rounds > 0
  order by gt.gt_period_rounds desc, gt.gt_member_count desc, gt.gt_name asc
  limit greatest(1, least(p_limit, 200))
  offset greatest(0, p_offset);
end;
$$;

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
    and js.deleted_at is null
    and js.integrity_flag = false
    and coalesce(js.local_date, (js.created_at at time zone p_timezone)::date) = p_date;

  return v_sum;
end;
$$;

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
        where coalesce(js.local_date, (js.created_at at time zone 'utc')::date) = (now() at time zone 'utc')::date
      ),
      0
    )::bigint as today_rounds,
    coalesce(sum(js.rounds_chanted), 0)::bigint as all_time_rounds,
    (select count(*)::bigint from public.profiles) as total_devotees,
    (select count(*)::bigint from public.chant_rooms where is_active = true) as active_chant_rooms
  from public.japa_sessions js
  where js.deleted_at is null
    and js.integrity_flag = false;
$$;

-- 6. New RPCs for Monthly Calendar, Day Entries, Soft-Delete & Public Day Sharing

-- A. Signed-in user's soft-delete RPC with immediate recalculated totals
create or replace function public.delete_japa_session(p_session_id uuid)
returns table (
  deleted_id uuid,
  total_rounds integer,
  current_streak integer,
  longest_streak integer,
  today_rounds integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text := 'UTC';
  v_today date;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  update public.japa_sessions
  set deleted_at = now()
  where id = p_session_id
    and user_id = v_uid
    and deleted_at is null;

  if not found then
    raise exception 'Session not found or already deleted';
  end if;

  perform public.recompute_profile_stats(v_uid);

  select coalesce(nullif(p.timezone, ''), 'UTC')
  into v_tz
  from public.profiles p
  where p.id = v_uid;

  begin
    v_today := (now() at time zone v_tz)::date;
  exception when others then
    v_tz := 'UTC';
    v_today := (now() at time zone 'UTC')::date;
  end;

  return query
  select
    p_session_id,
    p.total_rounds,
    p.current_streak,
    p.longest_streak,
    coalesce((
      select sum(js.rounds_chanted)::int
      from public.japa_sessions js
      where js.user_id = v_uid
        and js.deleted_at is null
        and js.integrity_flag = false
        and coalesce(js.local_date, (js.created_at at time zone v_tz)::date) = v_today
    ), 0)
  from public.profiles p
  where p.id = v_uid;
end;
$$;

-- B. Signed-in user's own entries for a specific local date
create or replace function public.get_user_day_entries(
  p_date date,
  p_timezone text default 'UTC'
)
returns table (
  id uuid,
  mode text,
  rounds_chanted integer,
  naam_count integer,
  beads_per_round integer,
  duration_seconds integer,
  note text,
  note_is_public boolean,
  is_manual_log boolean,
  integrity_flag boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  return query
  select
    js.id,
    js.mode,
    js.rounds_chanted,
    case when js.naam_count > 0 then js.naam_count else js.rounds_chanted * js.beads_per_round end,
    js.beads_per_round,
    js.duration_seconds,
    js.note,
    js.note_is_public,
    js.is_manual_log,
    js.integrity_flag,
    js.created_at
  from public.japa_sessions js
  where js.user_id = v_uid
    and js.deleted_at is null
    and coalesce(js.local_date, (js.created_at at time zone p_timezone)::date) = p_date
  order by js.created_at desc;
end;
$$;

-- C. Monthly calendar aggregation (owner OR public profile)
create or replace function public.get_user_month_calendar(
  p_user_id uuid,
  p_year int,
  p_month int,
  p_timezone text default 'UTC'
)
returns table (
  day_date date,
  rounds integer,
  naam_count integer,
  duration_seconds integer,
  entry_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_start date := make_date(p_year, p_month, 1);
  v_end date := (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date;
begin
  if auth.uid() is distinct from p_user_id then
    if not exists (
      select 1 from public.profiles p
      where p.id = p_user_id
        and p.personal_devotional_mode = false
        and p.public_calendar_enabled = true
    ) then
      return;
    end if;
  end if;

  return query
  select
    coalesce(js.local_date, (js.created_at at time zone p_timezone)::date) as day_date,
    coalesce(sum(js.rounds_chanted), 0)::integer as rounds,
    coalesce(sum(case when js.naam_count > 0 then js.naam_count else js.rounds_chanted * js.beads_per_round end), 0)::integer as naam_count,
    coalesce(sum(coalesce(js.duration_seconds, 0)), 0)::integer as duration_seconds,
    count(*)::bigint as entry_count
  from public.japa_sessions js
  where js.user_id = p_user_id
    and js.deleted_at is null
    and js.integrity_flag = false
    and coalesce(js.local_date, (js.created_at at time zone p_timezone)::date) between v_start and v_end
  group by 1
  order by 1 asc;
end;
$$;

-- D. Anonymous-safe Public Day Share Snapshot (for /share/[handle]/[YYYY-MM-DD])
--    STRICTLY respects personal_devotional_mode = false AND public_calendar_enabled = true.
--    Only exposes notes explicitly marked note_is_public = true.
create or replace function public.get_public_day_share(
  p_handle text,
  p_date date
)
returns table (
  display_name text,
  public_handle text,
  day_date date,
  rounds integer,
  naam_count integer,
  duration_seconds integer,
  current_streak integer,
  longest_streak integer,
  daily_sankalpa_goal integer,
  public_notes text[]
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
begin
  select p.*
  into v_profile
  from public.profiles p
  where lower(p.public_handle) = lower(trim(p_handle))
    and p.personal_devotional_mode = false
    and p.public_calendar_enabled = true
  limit 1;

  if not found then
    return;
  end if;

  return query
  select
    v_profile.display_name,
    v_profile.public_handle,
    p_date,
    coalesce(sum(js.rounds_chanted), 0)::integer,
    coalesce(sum(case when js.naam_count > 0 then js.naam_count else js.rounds_chanted * js.beads_per_round end), 0)::integer,
    coalesce(sum(coalesce(js.duration_seconds, 0)), 0)::integer,
    v_profile.current_streak,
    v_profile.longest_streak,
    v_profile.daily_sankalpa_goal,
    coalesce(
      array_agg(js.note order by js.created_at asc) filter (
        where js.note_is_public = true and js.note is not null and trim(js.note) <> ''
      ),
      array[]::text[]
    )
  from public.japa_sessions js
  where js.user_id = v_profile.id
    and js.deleted_at is null
    and js.integrity_flag = false
    and coalesce(js.local_date, (js.created_at at time zone coalesce(nullif(v_profile.timezone, ''), 'UTC'))::date) = p_date;
end;
$$;

-- E. Anonymous-safe Public Member Monthly Calendar (for Sangha Board member preview)
create or replace function public.get_public_member_calendar(
  p_handle text,
  p_year int,
  p_month int
)
returns table (
  display_name text,
  public_handle text,
  current_streak integer,
  longest_streak integer,
  total_rounds integer,
  daily_sankalpa_goal integer,
  day_date date,
  rounds integer,
  naam_count integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_start date := make_date(p_year, p_month, 1);
  v_end date := (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date;
begin
  select p.*
  into v_profile
  from public.profiles p
  where lower(p.public_handle) = lower(trim(p_handle))
    and p.personal_devotional_mode = false
    and p.public_calendar_enabled = true
  limit 1;

  if not found then
    return;
  end if;

  return query
  with days as (
    select
      coalesce(js.local_date, (js.created_at at time zone coalesce(nullif(v_profile.timezone, ''), 'UTC'))::date) as d_date,
      coalesce(sum(js.rounds_chanted), 0)::integer as d_rounds,
      coalesce(sum(case when js.naam_count > 0 then js.naam_count else js.rounds_chanted * js.beads_per_round end), 0)::integer as d_naam
    from public.japa_sessions js
    where js.user_id = v_profile.id
      and js.deleted_at is null
      and js.integrity_flag = false
      and coalesce(js.local_date, (js.created_at at time zone coalesce(nullif(v_profile.timezone, ''), 'UTC'))::date) between v_start and v_end
    group by 1
  )
  select
    v_profile.display_name,
    v_profile.public_handle,
    v_profile.current_streak,
    v_profile.longest_streak,
    v_profile.total_rounds,
    v_profile.daily_sankalpa_goal,
    d.d_date,
    d.d_rounds,
    d.d_naam
  from days d
  order by d.d_date asc;
end;
$$;

grant execute on function public.get_period_leaderboard(text, text, uuid, int, int) to anon, authenticated;
grant execute on function public.get_sangha_group_leaderboard(text, text, int, int) to anon, authenticated;
grant execute on function public.get_user_daily_rounds(uuid, date, text) to anon, authenticated;
grant execute on function public.get_global_stats() to anon, authenticated;
grant execute on function public.get_user_month_calendar(uuid, int, int, text) to anon, authenticated;
grant execute on function public.get_public_day_share(text, date) to anon, authenticated;
grant execute on function public.get_public_member_calendar(text, int, int) to anon, authenticated;
grant execute on function public.delete_japa_session(uuid) to authenticated;
grant execute on function public.get_user_day_entries(date, text) to authenticated;
