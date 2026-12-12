import { previewCourses } from '@/data/preview'
import type { CalendarEvent, Course, StudyRecord, TimerSession } from '@/types/domain'

const COURSES_KEY = 'frog-study.preview.courses.v1'
const RECORDS_KEY = 'frog-study.preview.records.v1'
const CALENDAR_KEY = 'frog-study.preview.calendar.v1'

function parseOrDefault<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key)
  if (!raw) return fallback
  try { return JSON.parse(raw) as T }
  catch { localStorage.removeItem(key); return fallback }
}

function initialCourses(): Course[] {
  return previewCourses.map((course, index) => ({
    id: course.id, name: course.name, sortOrder: index, archivedAt: null,
    totalDurationSeconds: course.totalMinutes * 60,
  }))
}

export function readPreviewCourses() { return parseOrDefault(COURSES_KEY, initialCourses()) }
export function writePreviewCourses(courses: Course[]) { localStorage.setItem(COURSES_KEY, JSON.stringify(courses)) }
export function readPreviewRecords() {
  const stored = parseOrDefault<StudyRecord[]>(RECORDS_KEY, [])
  const realRecords = stored.filter((record) => !record.id.startsWith('preview-'))
  if (realRecords.length !== stored.length) writePreviewRecords(realRecords)
  return realRecords
}
export function writePreviewRecords(records: StudyRecord[]) { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)) }
export function removePreviewRecord(id: string) { writePreviewRecords(readPreviewRecords().filter((record) => record.id !== id)) }
export function readPreviewCalendarEvents() { return parseOrDefault<CalendarEvent[]>(CALENDAR_KEY, []) }
export function writePreviewCalendarEvents(events: CalendarEvent[]) { localStorage.setItem(CALENDAR_KEY, JSON.stringify(events)) }

export function appendPreviewRecord(session: TimerSession) {
  const records = readPreviewRecords().filter((record) => record.id !== session.id)
  const endedAt = session.endedAt ?? new Date().toISOString()
  const segmentStart = new Date(Date.parse(endedAt) - session.totalDurationSeconds * 1000).toISOString()
  records.unshift({
    ...session, activeSegmentStartedAt: null,
    segments: [{ id: crypto.randomUUID(), startedAt: segmentStart, endedAt, durationSeconds: session.totalDurationSeconds }],
  })
  writePreviewRecords(records)
}
