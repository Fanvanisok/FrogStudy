import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('initial Supabase migration', () => {
  it('contains the required schema, isolation, and transactional timer functions', async () => {
    const sql = await readFile(join(process.cwd(), 'supabase/migrations/202612110001_initial_schema.sql'), 'utf8')

    for (const table of ['profiles', 'courses', 'study_sessions', 'study_segments']) {
      expect(sql).toContain(`create table public.${table}`)
      expect(sql).toContain(`alter table public.${table} enable row level security`)
    }
    expect(sql).toContain('study_sessions_one_running_per_user_idx')
    expect(sql).toContain('create or replace function public.start_study_session')
    expect(sql).toContain('create or replace function public.pause_study_session')
    expect(sql).toContain('create or replace function public.resume_study_session')
    expect(sql).toContain('create or replace function public.complete_study_session')
    expect(sql).toContain('pg_advisory_xact_lock')
  })

  it('contains offline-safe replay functions and realtime publication', async () => {
    const sql = await readFile(join(process.cwd(), 'supabase/migrations/202612110002_offline_sync.sql'), 'utf8')
    expect(sql).toContain('pause_study_session_at')
    expect(sql).toContain('resume_study_session_at')
    expect(sql).toContain('complete_study_session_at')
    expect(sql).toContain('validate_offline_event_time')
    expect(sql).toContain('alter publication supabase_realtime add table')
  })

  it('contains an authenticated session deletion RPC for timer reset', async () => {
    const sql = await readFile(join(process.cwd(), 'supabase/migrations/202612110003_delete_session.sql'), 'utf8')
    expect(sql).toContain('delete_study_session')
    expect(sql).toContain('user_id = v_user_id')
    expect(sql).toContain('grant execute')
  })

  it('contains user-isolated calendar plans', async () => {
    const sql = await readFile(join(process.cwd(), 'supabase/migrations/202612110004_calendar_plans.sql'), 'utf8')
    expect(sql).toContain('create table public.study_plans')
    expect(sql).toContain('study_plans_end_after_start')
    expect(sql).toContain('alter table public.study_plans enable row level security')
    expect(sql).toContain('user_id = auth.uid()')
  })

  it('adds calendar categories and color labels', async () => {
    const sql = await readFile(join(process.cwd(), 'supabase/migrations/202612110005_calendar_categories.sql'), 'utf8')
    expect(sql).toContain('add column category')
    expect(sql).toContain("'study', 'work', 'exam', 'life', 'other'")
    expect(sql).toContain('add column color')
  })

  it('contains a user-isolated permanent course deletion RPC', async () => {
    const sql = await readFile(join(process.cwd(), 'supabase/migrations/202612110006_permanent_course_delete.sql'), 'utf8')
    expect(sql).toContain('delete_course_permanently')
    expect(sql).toContain('user_id = v_user_id')
    expect(sql).toContain('delete from public.study_sessions')
    expect(sql).toContain('delete from public.courses')
    expect(sql).toContain('grant execute')
  })
})
