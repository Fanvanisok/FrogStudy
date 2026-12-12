begin;

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 50),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 30),
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete restrict,
  course_name_snapshot text not null check (char_length(course_name_snapshot) between 1 and 30),
  status text not null check (status in ('running', 'paused', 'completed')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  total_duration_seconds bigint not null default 0 check (total_duration_seconds >= 0),
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_sessions_end_after_start check (ended_at is null or ended_at >= started_at),
  constraint study_sessions_completed_has_end check (status <> 'completed' or ended_at is not null)
);

create table public.study_segments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds bigint check (duration_seconds is null or duration_seconds >= 0),
  created_at timestamptz not null default now(),
  constraint study_segments_end_after_start check (ended_at is null or ended_at >= started_at),
  constraint study_segments_closed_has_duration check (
    (ended_at is null and duration_seconds is null)
    or (ended_at is not null and duration_seconds is not null)
  )
);

create unique index courses_user_normalized_name_idx
  on public.courses (user_id, lower(btrim(name)));
create index courses_user_sort_idx on public.courses (user_id, archived_at, sort_order, created_at);
create index study_sessions_user_started_idx on public.study_sessions (user_id, started_at desc);
create index study_sessions_user_course_started_idx on public.study_sessions (user_id, course_id, started_at desc);
create index study_sessions_user_status_idx on public.study_sessions (user_id, status);
create unique index study_sessions_one_running_per_user_idx
  on public.study_sessions (user_id) where status = 'running';
create index study_segments_session_started_idx on public.study_segments (session_id, started_at);
create index study_segments_user_started_idx on public.study_segments (user_id, started_at desc);
create unique index study_segments_one_open_per_session_idx
  on public.study_segments (session_id) where ended_at is null;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger courses_set_updated_at before update on public.courses
for each row execute function public.set_updated_at();
create trigger study_sessions_set_updated_at before update on public.study_sessions
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'timezone', ''), 'UTC')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_segments enable row level security;

create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "courses_select_own" on public.courses for select using (user_id = auth.uid());
create policy "courses_insert_own" on public.courses for insert with check (user_id = auth.uid());
create policy "courses_update_own" on public.courses for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "courses_delete_unused_own" on public.courses for delete using (
  user_id = auth.uid()
  and not exists (
    select 1 from public.study_sessions s
    where s.course_id = courses.id and s.user_id = auth.uid()
  )
);

create policy "sessions_select_own" on public.study_sessions for select using (user_id = auth.uid());
create policy "sessions_insert_own" on public.study_sessions for insert with check (user_id = auth.uid());
create policy "sessions_update_own" on public.study_sessions for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "sessions_delete_own" on public.study_sessions for delete using (user_id = auth.uid());

create policy "segments_select_own" on public.study_segments for select using (user_id = auth.uid());
create policy "segments_insert_own" on public.study_segments for insert with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.study_sessions s
    where s.id = session_id and s.user_id = auth.uid()
  )
);
create policy "segments_update_own" on public.study_segments for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "segments_delete_own" on public.study_segments for delete using (user_id = auth.uid());

create or replace function public.start_study_session(p_course_id uuid)
returns public.study_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_course_name text;
  v_now timestamptz := now();
  v_session public.study_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  select name into v_course_name
  from public.courses
  where id = p_course_id and user_id = v_user_id and archived_at is null;
  if v_course_name is null then raise exception 'Course not found or archived'; end if;
  if exists (select 1 from public.study_sessions where user_id = v_user_id and status = 'running') then
    raise exception 'A study session is already running';
  end if;

  insert into public.study_sessions (user_id, course_id, course_name_snapshot, status, started_at)
  values (v_user_id, p_course_id, v_course_name, 'running', v_now)
  returning * into v_session;

  insert into public.study_segments (user_id, session_id, started_at)
  values (v_user_id, v_session.id, v_now);
  return v_session;
end;
$$;

create or replace function public.pause_study_session(p_session_id uuid)
returns public.study_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_session public.study_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  select * into v_session from public.study_sessions
  where id = p_session_id and user_id = v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_session.status <> 'running' then raise exception 'Only a running session can be paused'; end if;

  update public.study_segments
  set ended_at = v_now,
      duration_seconds = greatest(0, floor(extract(epoch from (v_now - started_at)))::bigint)
  where session_id = p_session_id and user_id = v_user_id and ended_at is null;

  update public.study_sessions
  set status = 'paused',
      total_duration_seconds = coalesce((select sum(duration_seconds) from public.study_segments where session_id = p_session_id), 0)
  where id = p_session_id
  returning * into v_session;
  return v_session;
end;
$$;

create or replace function public.resume_study_session(p_session_id uuid)
returns public.study_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_session public.study_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  select * into v_session from public.study_sessions
  where id = p_session_id and user_id = v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_session.status <> 'paused' then raise exception 'Only a paused session can be resumed'; end if;
  if exists (select 1 from public.study_sessions where user_id = v_user_id and status = 'running' and id <> p_session_id) then
    raise exception 'Another study session is already running';
  end if;

  insert into public.study_segments (user_id, session_id, started_at)
  values (v_user_id, p_session_id, v_now);
  update public.study_sessions set status = 'running' where id = p_session_id returning * into v_session;
  return v_session;
end;
$$;

create or replace function public.complete_study_session(p_session_id uuid, p_note text default null)
returns public.study_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_session public.study_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_note is not null and char_length(p_note) > 2000 then raise exception 'Note is too long'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  select * into v_session from public.study_sessions
  where id = p_session_id and user_id = v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_session.status = 'completed' then return v_session; end if;

  update public.study_segments
  set ended_at = v_now,
      duration_seconds = greatest(0, floor(extract(epoch from (v_now - started_at)))::bigint)
  where session_id = p_session_id and user_id = v_user_id and ended_at is null;

  update public.study_sessions
  set status = 'completed',
      ended_at = v_now,
      note = nullif(btrim(p_note), ''),
      total_duration_seconds = coalesce((select sum(duration_seconds) from public.study_segments where session_id = p_session_id), 0)
  where id = p_session_id
  returning * into v_session;
  return v_session;
end;
$$;

revoke all on function public.start_study_session(uuid) from public;
revoke all on function public.pause_study_session(uuid) from public;
revoke all on function public.resume_study_session(uuid) from public;
revoke all on function public.complete_study_session(uuid, text) from public;
grant execute on function public.start_study_session(uuid) to authenticated;
grant execute on function public.pause_study_session(uuid) to authenticated;
grant execute on function public.resume_study_session(uuid) to authenticated;
grant execute on function public.complete_study_session(uuid, text) to authenticated;

commit;
