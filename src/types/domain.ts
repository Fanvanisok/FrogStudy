export type TimerStatus = 'running' | 'paused' | 'completed'

export interface Course {
  id: string
  name: string
  sortOrder: number
  archivedAt: string | null
  totalDurationSeconds: number
}

export interface TimerSession {
  id: string
  courseId: string
  courseName: string
  status: TimerStatus
  startedAt: string
  endedAt: string | null
  totalDurationSeconds: number
  note: string | null
  activeSegmentStartedAt: string | null
}

export interface StudySegment {
  id: string
  startedAt: string
  endedAt: string | null
  durationSeconds: number | null
}

export interface StudyRecord extends TimerSession {
  segments: StudySegment[]
}

export interface CalendarEvent {
  id: string
  title: string
  courseId: string | null
  courseName: string | null
  startsAt: string
  endsAt: string
  note: string | null
  category: 'study' | 'work' | 'exam' | 'life' | 'other'
  color: string
}

export type CalendarEventDraft = Omit<CalendarEvent, 'id' | 'courseName'>
