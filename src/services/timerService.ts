import { isSupabaseConfigured, supabase } from '@/services/supabase'
import { appendPreviewRecord, removePreviewRecord } from '@/services/localPreviewDb'
import { getCache, putCache } from '@/services/cacheDb'
import { enqueueSyncOperation } from '@/services/syncService'
import type { Course, TimerSession } from '@/types/domain'

const LOCAL_KEY = 'frog-study.preview.timer-session.v1'
const TIMER_CACHE_KEY = 'cloud-current-timer'

interface SessionRow {
  id: string
  course_id: string
  course_name_snapshot: string
  status: 'running' | 'paused' | 'completed'
  started_at: string
  ended_at: string | null
  total_duration_seconds: number | string
  note: string | null
}

function mapSession(row: SessionRow, activeSegmentStartedAt: string | null): TimerSession {
  return {
    id: row.id,
    courseId: row.course_id,
    courseName: row.course_name_snapshot,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    totalDurationSeconds: Number(row.total_duration_seconds),
    note: row.note,
    activeSegmentStartedAt,
  }
}

function readLocal(): TimerSession | null {
  const raw = localStorage.getItem(LOCAL_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as TimerSession
  } catch {
    localStorage.removeItem(LOCAL_KEY)
    return null
  }
}

function writeLocal(session: TimerSession | null) {
  if (!session) localStorage.removeItem(LOCAL_KEY)
  else localStorage.setItem(LOCAL_KEY, JSON.stringify(session))
}

function closeLocalSegment(session: TimerSession, nowIso: string) {
  if (session.status !== 'running' || !session.activeSegmentStartedAt) return session
  const duration = Math.max(0, Math.floor((Date.parse(nowIso) - Date.parse(session.activeSegmentStartedAt)) / 1000))
  return { ...session, totalDurationSeconds: session.totalDurationSeconds + duration, activeSegmentStartedAt: null }
}

async function hydrateCloudSession(row: SessionRow): Promise<TimerSession> {
  if (!supabase || row.status !== 'running') return mapSession(row, null)
  const { data, error } = await supabase
    .from('study_segments')
    .select('started_at')
    .eq('session_id', row.id)
    .is('ended_at', null)
    .maybeSingle()
  if (error) throw error
  return mapSession(row, data?.started_at ?? null)
}

export async function getCurrentTimerSession(): Promise<TimerSession | null> {
  if (!supabase) {
    const session = readLocal()
    return session?.status === 'completed' ? null : session
  }

  try {
    const { data: running, error: runningError } = await supabase.from('study_sessions').select('*').eq('status', 'running').maybeSingle()
    if (runningError) throw runningError
    if (running) { const session = await hydrateCloudSession(running as SessionRow); await putCache(TIMER_CACHE_KEY, session); return session }
    const { data: paused, error: pausedError } = await supabase.from('study_sessions').select('*').eq('status', 'paused').order('updated_at', { ascending: false }).limit(1).maybeSingle()
    if (pausedError) throw pausedError
    const session = paused ? await hydrateCloudSession(paused as SessionRow) : null
    await putCache(TIMER_CACHE_KEY, session)
    return session
  } catch (error) {
    const cached = await getCache<TimerSession>(TIMER_CACHE_KEY)
    if (!navigator.onLine) return cached
    throw error
  }
}

async function getCloudSessionById(id: string): Promise<TimerSession> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase.from('study_sessions').select('*').eq('id', id).single()
  if (error) throw error
  return hydrateCloudSession(data as SessionRow)
}

export async function startTimerSession(course: Course): Promise<TimerSession> {
  if (!supabase) {
    const now = new Date().toISOString()
    const session: TimerSession = {
      id: crypto.randomUUID(), courseId: course.id, courseName: course.name, status: 'running',
      startedAt: now, endedAt: null, totalDurationSeconds: 0, note: null, activeSegmentStartedAt: now,
    }
    writeLocal(session)
    return session
  }
  if (!navigator.onLine) throw new Error('离线状态无法确认云端是否已有计时，请联网后再开始。')
  const { data, error } = await supabase.rpc('start_study_session', { p_course_id: course.id })
  if (error) throw error
  const row = (Array.isArray(data) ? data[0] : data) as SessionRow
  const session = await getCloudSessionById(row.id)
  await putCache(TIMER_CACHE_KEY, session)
  return session
}

export async function pauseTimerSession(session: TimerSession): Promise<TimerSession> {
  if (!supabase) {
    const updated = { ...closeLocalSegment(session, new Date().toISOString()), status: 'paused' as const }
    writeLocal(updated)
    return updated
  }
  const occurredAt = new Date().toISOString()
  try {
    const { data, error } = await supabase.rpc('pause_study_session', { p_session_id: session.id })
    if (error) throw error
    const updated = await hydrateCloudSession((Array.isArray(data) ? data[0] : data) as SessionRow)
    await putCache(TIMER_CACHE_KEY, updated)
    return updated
  } catch (error) {
    if (navigator.onLine) throw error
    const updated = { ...closeLocalSegment(session, occurredAt), status: 'paused' as const }
    await enqueueSyncOperation({ kind: 'pause', sessionId: session.id, occurredAt })
    await putCache(TIMER_CACHE_KEY, updated)
    return updated
  }
}

export async function resumeTimerSession(session: TimerSession): Promise<TimerSession> {
  if (!supabase) {
    const updated = { ...session, status: 'running' as const, activeSegmentStartedAt: new Date().toISOString() }
    writeLocal(updated)
    return updated
  }
  const occurredAt = new Date().toISOString()
  try {
    const { data, error } = await supabase.rpc('resume_study_session', { p_session_id: session.id })
    if (error) throw error
    const row = (Array.isArray(data) ? data[0] : data) as SessionRow
    const updated = await getCloudSessionById(row.id)
    await putCache(TIMER_CACHE_KEY, updated)
    return updated
  } catch (error) {
    if (navigator.onLine) throw error
    const updated = { ...session, status: 'running' as const, activeSegmentStartedAt: occurredAt }
    await enqueueSyncOperation({ kind: 'resume', sessionId: session.id, occurredAt })
    await putCache(TIMER_CACHE_KEY, updated)
    return updated
  }
}

export async function completeTimerSession(session: TimerSession, note: string): Promise<TimerSession> {
  if (!supabase) {
    const now = new Date().toISOString()
    const updated: TimerSession = {
      ...closeLocalSegment(session, now), status: 'completed', endedAt: now, note: note.trim() || null,
    }
    writeLocal(updated)
    appendPreviewRecord(updated)
    return updated
  }
  const occurredAt = new Date().toISOString()
  try {
    const { data, error } = await supabase.rpc('complete_study_session', { p_session_id: session.id, p_note: note.trim() || null })
    if (error) throw error
    const updated = await hydrateCloudSession((Array.isArray(data) ? data[0] : data) as SessionRow)
    await putCache(TIMER_CACHE_KEY, updated)
    return updated
  } catch (error) {
    if (navigator.onLine) throw error
    const updated: TimerSession = { ...closeLocalSegment(session, occurredAt), status: 'completed', endedAt: occurredAt, note: note.trim() || null }
    await enqueueSyncOperation({ kind: 'complete', sessionId: session.id, occurredAt, note })
    await putCache(TIMER_CACHE_KEY, updated)
    return updated
  }
}

export function dismissCompletedPreviewSession() {
  if (!isSupabaseConfigured) writeLocal(null)
}

export async function deleteTimerSession(session: TimerSession): Promise<void> {
  if (!supabase) {
    writeLocal(null)
    removePreviewRecord(session.id)
    return
  }
  if (!navigator.onLine) throw new Error('删除实际记录需要连接网络，请联网后重试。')
  const { error } = await supabase.rpc('delete_study_session', { p_session_id: session.id })
  if (error) throw error
  await putCache(TIMER_CACHE_KEY, null)
}

export function calculateElapsedSeconds(session: TimerSession | null, nowMs = Date.now()) {
  if (!session) return 0
  if (session.status !== 'running' || !session.activeSegmentStartedAt) return session.totalDurationSeconds
  return session.totalDurationSeconds + Math.max(0, Math.floor((nowMs - Date.parse(session.activeSegmentStartedAt)) / 1000))
}
