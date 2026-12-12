begin;

create or replace function public.delete_course_permanently(p_course_id uuid)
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

  if not exists (
    select 1 from public.courses
    where id = p_course_id and user_id = v_user_id and archived_at is not null
  ) then
    raise exception 'Archived course not found';
  end if;

  update public.study_plans
  set course_id = null
  where course_id = p_course_id and user_id = v_user_id;

  delete from public.study_sessions
  where course_id = p_course_id and user_id = v_user_id;

  delete from public.courses
  where id = p_course_id and user_id = v_user_id and archived_at is not null;
end;
$$;

revoke all on function public.delete_course_permanently(uuid) from public;
grant execute on function public.delete_course_permanently(uuid) to authenticated;

commit;
