begin;

create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_plans_end_after_start check (ends_at > starts_at)
);

create index study_plans_user_starts_idx on public.study_plans (user_id, starts_at);
create trigger study_plans_set_updated_at before update on public.study_plans
for each row execute function public.set_updated_at();

alter table public.study_plans enable row level security;
create policy "study_plans_select_own" on public.study_plans for select using (user_id = auth.uid());
create policy "study_plans_insert_own" on public.study_plans for insert with check (user_id = auth.uid());
create policy "study_plans_update_own" on public.study_plans for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "study_plans_delete_own" on public.study_plans for delete using (user_id = auth.uid());

commit;
