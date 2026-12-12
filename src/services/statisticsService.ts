import { supabase } from '@/services/supabase'
import { readPreviewRecords } from '@/services/localPreviewDb'
import { getCurrentTimerSession } from '@/services/timerService'
import type { StudyRecord, StudySegment, TimerSession } from '@/types/domain'

export interface DailyCourseTotal { date: string; courseId: string; courseName: string; seconds: number }
export interface StatisticsSnapshot {
  dailyCourseTotals: DailyCourseTotal[]
  completedSessionCount: number
  completedSessionDates: string[]
}

function localDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function splitSegmentByLocalDate(startIso: string, endIso: string) {
  const parts: Array<{ date: string; seconds: number }> = []
  let cursor = new Date(startIso)
  const end = new Date(endIso)
  if (!Number.isFinite(cursor.getTime()) || !Number.isFinite(end.getTime()) || end <= cursor) return parts
  while (cursor < end) {
    const nextMidnight = new Date(cursor)
    nextMidnight.setHours(24, 0, 0, 0)
    const sliceEnd = nextMidnight < end ? nextMidnight : end
    parts.push({ date: localDateKey(cursor), seconds: Math.max(0, Math.floor((sliceEnd.getTime() - cursor.getTime()) / 1000)) })
    cursor = sliceEnd
  }
  return parts
}

function sessionSegments(session: TimerSession, nowIso: string): StudySegment[] {
  if (session.status === 'running' && session.activeSegmentStartedAt) {
    const priorEnd = session.activeSegmentStartedAt
    const priorStart = new Date(Date.parse(priorEnd) - session.totalDurationSeconds * 1000).toISOString()
    return [
      ...(session.totalDurationSeconds ? [{ id: `${session.id}-prior`, startedAt: priorStart, endedAt: priorEnd, durationSeconds: session.totalDurationSeconds }] : []),
      { id: `${session.id}-active`, startedAt: session.activeSegmentStartedAt, endedAt: nowIso, durationSeconds: null },
    ]
  }
  if (session.totalDurationSeconds) {
    const end = session.endedAt ?? nowIso
    return [{ id: `${session.id}-total`, startedAt: new Date(Date.parse(end) - session.totalDurationSeconds * 1000).toISOString(), endedAt: end, durationSeconds: session.totalDurationSeconds }]
  }
  return []
}

export function buildStatisticsSnapshot(records: StudyRecord[], current: TimerSession | null, now = new Date()): StatisticsSnapshot {
  const totals = new Map<string, DailyCourseTotal>()
  const allSessions: Array<StudyRecord | (TimerSession & { segments: StudySegment[] })> = [...records]
  if (current && current.status !== 'completed') allSessions.push({ ...current, segments: sessionSegments(current, now.toISOString()) })
  for (const session of allSessions) {
    for (const segment of session.segments) {
      const end = segment.endedAt ?? now.toISOString()
      for (const part of splitSegmentByLocalDate(segment.startedAt, end)) {
        const key = `${part.date}:${session.courseId}`
        const existing = totals.get(key)
        if (existing) existing.seconds += part.seconds
        else totals.set(key, { date: part.date, courseId: session.courseId, courseName: session.courseName, seconds: part.seconds })
      }
    }
  }
  const completed = records.filter((record) => record.status === 'completed')
  return { dailyCourseTotals: [...totals.values()], completedSessionCount: completed.length, completedSessionDates: completed.map((record) => localDateKey(new Date(record.startedAt))) }
}

export async function loadStatisticsSnapshot(now = new Date()): Promise<StatisticsSnapshot> {
  if (!supabase) return buildStatisticsSnapshot(readPreviewRecords(), await getCurrentTimerSession(), now)
  const { data, error } = await supabase
    .from('study_sessions')
    .select('*, study_segments(id, started_at, ended_at, duration_seconds)')
    .order('started_at', { ascending: false })
  if (error) throw error
  const records: StudyRecord[] = []
  for (const row of data ?? []) {
    const segments: StudySegment[] = (row.study_segments ?? []).map((segment: { id: string; started_at: string; ended_at: string | null; duration_seconds: number | string | null }) => ({
      id: segment.id, startedAt: segment.started_at, endedAt: segment.ended_at,
      durationSeconds: segment.duration_seconds === null ? null : Number(segment.duration_seconds),
    }))
    const base: TimerSession = {
      id: row.id, courseId: row.course_id, courseName: row.course_name_snapshot, status: row.status,
      startedAt: row.started_at, endedAt: row.ended_at, totalDurationSeconds: Number(row.total_duration_seconds),
      note: row.note, activeSegmentStartedAt: segments.find((segment) => !segment.endedAt)?.startedAt ?? null,
    }
    records.push({ ...base, segments })
  }
  return buildStatisticsSnapshot(records, null, now)
}

export function startOfWeek(date: Date) {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)
  const day = result.getDay() || 7
  result.setDate(result.getDate() - day + 1)
  return result
}

export function dateKey(date: Date) { return localDateKey(date) }
