begin;

create or replace function public.delete_study_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  delete from public.study_sessions where id = p_session_id and user_id = v_user_id;
  if not found then raise exception 'Session not found'; end if;
end;
$$;

revoke all on function public.delete_study_session(uuid) from public;
grant execute on function public.delete_study_session(uuid) to authenticated;

commit;
