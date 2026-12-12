import { supabase } from '@/services/supabase'
import { readPreviewCalendarEvents, readPreviewCourses, readPreviewRecords, writePreviewCalendarEvents, writePreviewCourses, writePreviewRecords } from '@/services/localPreviewDb'
import { getCache, putCache } from '@/services/cacheDb'
import type { Course } from '@/types/domain'

export async function listCourses(): Promise<Course[]> {
  if (!supabase) return readPreviewCourses().sort((a, b) => a.sortOrder - b.sortOrder)
  try {
    const [{ data: courses, error: courseError }, { data: sessions, error: sessionError }] = await Promise.all([
      supabase.from('courses').select('id, name, sort_order, archived_at').order('sort_order').order('created_at'),
      supabase.from('study_sessions').select('course_id, total_duration_seconds').eq('status', 'completed'),
    ])
    if (courseError) throw courseError
    if (sessionError) throw sessionError
    const totals = new Map<string, number>()
    for (const session of sessions ?? []) totals.set(session.course_id, (totals.get(session.course_id) ?? 0) + Number(session.total_duration_seconds))
    const result = (courses ?? []).map((course) => ({ id: course.id, name: course.name, sortOrder: course.sort_order, archivedAt: course.archived_at, totalDurationSeconds: totals.get(course.id) ?? 0 }))
    await putCache('courses', result)
    return result
  } catch (error) {
    const cached = await getCache<Course[]>('courses')
    if (!navigator.onLine && cached) return cached
    throw error
  }
}

export async function createCourse(name: string): Promise<void> {
  const trimmed = name.trim()
  if (!supabase) {
    const courses = readPreviewCourses()
    if (courses.some((course) => course.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase())) throw new Error('课程名称不能重复。')
    courses.push({ id: crypto.randomUUID(), name: trimmed, sortOrder: courses.length, archivedAt: null, totalDurationSeconds: 0 })
    writePreviewCourses(courses)
    return
  }
  const userId = (await supabase.auth.getUser()).data.user?.id
  if (!userId) throw new Error('请先登录。')
  const { error } = await supabase.from('courses').insert({ name: trimmed, user_id: userId })
  if (error) throw error
}

export async function renameCourse(id: string, name: string): Promise<void> {
  const trimmed = name.trim()
  if (!supabase) {
    const courses = readPreviewCourses()
    if (courses.some((course) => course.id !== id && course.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase())) throw new Error('课程名称不能重复。')
    writePreviewCourses(courses.map((course) => course.id === id ? { ...course, name: trimmed } : course))
    return
  }
  const { error } = await supabase.from('courses').update({ name: trimmed }).eq('id', id)
  if (error) throw error
}

export async function setCourseArchived(id: string, archived: boolean): Promise<void> {
  if (!supabase) {
    writePreviewCourses(readPreviewCourses().map((course) => course.id === id ? { ...course, archivedAt: archived ? new Date().toISOString() : null } : course))
    return
  }
  const { error } = await supabase.from('courses').update({ archived_at: archived ? new Date().toISOString() : null }).eq('id', id)
  if (error) throw error
}

export async function deleteUnusedCourse(id: string): Promise<void> {
  if (!supabase) {
    const courses = readPreviewCourses()
    const course = courses.find((item) => item.id === id)
    if (course?.totalDurationSeconds) throw new Error('已有学习记录的课程只能归档。')
    writePreviewCourses(courses.filter((item) => item.id !== id))
    return
  }
  const { error } = await supabase.from('courses').delete().eq('id', id)
  if (error) throw error
}

export async function permanentlyDeleteCourse(id: string): Promise<void> {
  if (!supabase) {
    const course = readPreviewCourses().find((item) => item.id === id)
    if (!course) throw new Error('课程不存在。')
    if (!course.archivedAt) throw new Error('请先归档课程，再永久删除。')
    writePreviewRecords(readPreviewRecords().filter((record) => record.courseId !== id))
    writePreviewCalendarEvents(readPreviewCalendarEvents().map((event) => event.courseId === id ? { ...event, courseId: null, courseName: null } : event))
    writePreviewCourses(readPreviewCourses().filter((item) => item.id !== id))
    return
  }
  const { error } = await supabase.rpc('delete_course_permanently', { p_course_id: id })
  if (error) throw error
}
