import { supabase } from '@/services/supabase'
import { readPreviewCalendarEvents, readPreviewCourses, writePreviewCalendarEvents } from '@/services/localPreviewDb'
import type { CalendarEvent, CalendarEventDraft } from '@/types/domain'

export async function listCalendarEvents(from: string, to: string): Promise<CalendarEvent[]> {
  if (!supabase) {
    return readPreviewCalendarEvents().map((event) => ({
      ...event,
      category: event.category ?? 'study',
      color: event.color ?? '#92b04f',
    }))
      .filter((event) => event.startsAt < to && event.endsAt > from)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
  }
  const { data, error } = await supabase
    .from('study_plans')
    .select('id,title,course_id,starts_at,ends_at,note,category,color,courses(name)')
    .lt('starts_at', to)
    .gt('ends_at', from)
    .order('starts_at')
  if (error) throw error
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    courseId: row.course_id,
    courseName: Array.isArray(row.courses) ? row.courses[0]?.name ?? null : (row.courses as { name?: string } | null)?.name ?? null,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    note: row.note,
    category: row.category ?? 'study',
    color: row.color ?? '#92b04f',
  }))
}

export async function createCalendarEvent(draft: CalendarEventDraft): Promise<CalendarEvent> {
  if (Date.parse(draft.endsAt) <= Date.parse(draft.startsAt)) throw new Error('结束时间必须晚于开始时间')
  if (!supabase) {
    const courseName = readPreviewCourses().find((course) => course.id === draft.courseId)?.name ?? null
    const event: CalendarEvent = { ...draft, id: crypto.randomUUID(), courseName }
    writePreviewCalendarEvents([...readPreviewCalendarEvents(), event])
    return event
  }
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user) throw userError ?? new Error('请先登录')
  const { data, error } = await supabase.from('study_plans').insert({
    user_id: userData.user.id,
    title: draft.title.trim(),
    course_id: draft.courseId,
    starts_at: draft.startsAt,
    ends_at: draft.endsAt,
    note: draft.note?.trim() || null,
    category: draft.category,
    color: draft.color,
  }).select('id,title,course_id,starts_at,ends_at,note,category,color,courses(name)').single()
  if (error) throw error
  return {
    id: data.id,
    title: data.title,
    courseId: data.course_id,
    courseName: Array.isArray(data.courses) ? data.courses[0]?.name ?? null : (data.courses as { name?: string } | null)?.name ?? null,
    startsAt: data.starts_at,
    endsAt: data.ends_at,
    note: data.note,
    category: data.category ?? 'study',
    color: data.color ?? '#92b04f',
  }
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  if (!supabase) {
    writePreviewCalendarEvents(readPreviewCalendarEvents().filter((event) => event.id !== id))
    return
  }
  const { error } = await supabase.from('study_plans').delete().eq('id', id)
  if (error) throw error
}
