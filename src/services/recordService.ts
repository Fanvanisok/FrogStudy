import { supabase } from '@/services/supabase'
import { readPreviewRecords, writePreviewRecords } from '@/services/localPreviewDb'
import { getCache, putCache } from '@/services/cacheDb'
import type { StudyRecord } from '@/types/domain'

export async function listStudyRecords(): Promise<StudyRecord[]> {
  if (!supabase) return readPreviewRecords().sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
  try {
    const { data, error } = await supabase
      .from('study_sessions')
      .select('*, study_segments(id, started_at, ended_at, duration_seconds)')
      .eq('status', 'completed')
      .order('started_at', { ascending: false })
    if (error) throw error
    const result = (data ?? []).map((row) => ({
    id: row.id,
    courseId: row.course_id,
    courseName: row.course_name_snapshot,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    totalDurationSeconds: Number(row.total_duration_seconds),
    note: row.note,
    activeSegmentStartedAt: null,
    segments: (row.study_segments ?? []).map((segment: { id: string; started_at: string; ended_at: string | null; duration_seconds: number | string | null }) => ({
      id: segment.id,
      startedAt: segment.started_at,
      endedAt: segment.ended_at,
      durationSeconds: segment.duration_seconds === null ? null : Number(segment.duration_seconds),
    })).sort((a: { startedAt: string }, b: { startedAt: string }) => Date.parse(a.startedAt) - Date.parse(b.startedAt)),
    })) as StudyRecord[]
    await putCache('records', result)
    return result
  } catch (error) {
    const cached = await getCache<StudyRecord[]>('records')
    if (!navigator.onLine && cached) return cached
    throw error
  }
}

export async function updateRecordNote(id: string, note: string): Promise<void> {
  if (!supabase) {
    writePreviewRecords(readPreviewRecords().map((record) => record.id === id ? { ...record, note: note.trim() || null } : record))
    return
  }
  const { error } = await supabase.from('study_sessions').update({ note: note.trim() || null }).eq('id', id).eq('status', 'completed')
  if (error) throw error
}

export async function deleteStudyRecord(id: string): Promise<void> {
  if (!supabase) {
    writePreviewRecords(readPreviewRecords().filter((record) => record.id !== id))
    return
  }
  const { error } = await supabase.from('study_sessions').delete().eq('id', id).eq('status', 'completed')
  if (error) throw error
}
