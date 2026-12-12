begin;

alter table public.study_plans
  add column category text not null default 'study'
    check (category in ('study', 'work', 'exam', 'life', 'other')),
  add column color text not null default '#92b04f'
    check (color ~ '^#[0-9A-Fa-f]{6}$');

commit;
