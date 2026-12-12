begin;

create or replace function public.validate_offline_event_time(p_occurred_at timestamptz)
returns timestamptz
language plpgsql
stable
set search_path = public
as $$
begin
  if p_occurred_at is null or p_occurred_at > now() + interval '5 minutes' or p_occurred_at < now() - interval '30 days' then
    raise exception 'Offline event time is outside the accepted range';
  end if;
  return p_occurred_at;
end;
$$;

create or replace function public.pause_study_session_at(p_session_id uuid, p_occurred_at timestamptz)
returns public.study_sessions
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid(); v_at timestamptz := public.validate_offline_event_time(p_occurred_at); v_session public.study_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_session.status = 'paused' then return v_session; end if;
  if v_session.status <> 'running' then raise exception 'Only a running session can be paused'; end if;
  if exists (select 1 from public.study_segments where session_id = p_session_id and ended_at is null and started_at > v_at) then raise exception 'Pause time precedes active segment'; end if;
  update public.study_segments set ended_at = v_at, duration_seconds = greatest(0, floor(extract(epoch from (v_at - started_at)))::bigint)
    where session_id = p_session_id and user_id = v_user_id and ended_at is null;
  update public.study_sessions set status = 'paused', total_duration_seconds = coalesce((select sum(duration_seconds) from public.study_segments where session_id = p_session_id), 0)
    where id = p_session_id returning * into v_session;
  return v_session;
end;
$$;

create or replace function public.resume_study_session_at(p_session_id uuid, p_occurred_at timestamptz)
returns public.study_sessions
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid(); v_at timestamptz := public.validate_offline_event_time(p_occurred_at); v_session public.study_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_session.status = 'running' then return v_session; end if;
  if v_session.status <> 'paused' then raise exception 'Only a paused session can be resumed'; end if;
  if exists (select 1 from public.study_sessions where user_id = v_user_id and status = 'running' and id <> p_session_id) then raise exception 'Another study session is already running'; end if;
  if exists (select 1 from public.study_segments where session_id = p_session_id and ended_at is not null and ended_at > v_at) then raise exception 'Resume time precedes a saved segment'; end if;
  insert into public.study_segments (user_id, session_id, started_at) values (v_user_id, p_session_id, v_at);
  update public.study_sessions set status = 'running' where id = p_session_id returning * into v_session;
  return v_session;
end;
$$;

create or replace function public.complete_study_session_at(p_session_id uuid, p_occurred_at timestamptz, p_note text default null)
returns public.study_sessions
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid(); v_at timestamptz := public.validate_offline_event_time(p_occurred_at); v_session public.study_sessions;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_note is not null and char_length(p_note) > 2000 then raise exception 'Note is too long'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user_id for update;
  if not found then raise exception 'Session not found'; end if;
  if v_session.status = 'completed' then return v_session; end if;
  if exists (select 1 from public.study_segments where session_id = p_session_id and ended_at is null and started_at > v_at) then raise exception 'Completion time precedes active segment'; end if;
  update public.study_segments set ended_at = v_at, duration_seconds = greatest(0, floor(extract(epoch from (v_at - started_at)))::bigint)
    where session_id = p_session_id and user_id = v_user_id and ended_at is null;
  update public.study_sessions set status = 'completed', ended_at = v_at, note = nullif(btrim(p_note), ''),
    total_duration_seconds = coalesce((select sum(duration_seconds) from public.study_segments where session_id = p_session_id), 0)
    where id = p_session_id returning * into v_session;
  return v_session;
end;
$$;

revoke all on function public.validate_offline_event_time(timestamptz) from public;
revoke all on function public.pause_study_session_at(uuid, timestamptz) from public;
revoke all on function public.resume_study_session_at(uuid, timestamptz) from public;
revoke all on function public.complete_study_session_at(uuid, timestamptz, text) from public;
grant execute on function public.pause_study_session_at(uuid, timestamptz) to authenticated;
grant execute on function public.resume_study_session_at(uuid, timestamptz) to authenticated;
grant execute on function public.complete_study_session_at(uuid, timestamptz, text) to authenticated;

alter publication supabase_realtime add table public.courses, public.study_sessions, public.study_segments;

commit;
