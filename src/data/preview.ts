export interface CoursePreview {
  id: string
  name: string
  todayMinutes: number
  totalMinutes: number
  color: string
}

export interface SessionPreview {
  id: string
  course: string
  dateLabel: string
  timeRange: string
  minutes: number
  note?: string
}

// Stage 1 visual fixtures only. Stage 2 replaces these with authenticated Supabase data.
export const previewCourses: CoursePreview[] = [
  { id: 'math', name: '高等数学', todayMinutes: 80, totalMinutes: 2180, color: '#586c3c' },
  { id: 'data', name: '数据结构', todayMinutes: 50, totalMinutes: 1450, color: '#f0c95e' },
  { id: 'english', name: '英语', todayMinutes: 40, totalMinutes: 1120, color: '#c8d982' },
  { id: 'os', name: '操作系统', todayMinutes: 60, totalMinutes: 725, color: '#8ca956' },
]

export const previewSessions: SessionPreview[] = [
  { id: '1', course: '高等数学', dateLabel: '今天', timeRange: '09:00–10:20', minutes: 80, note: '复习极限与连续。' },
  { id: '2', course: '英语', dateLabel: '今天', timeRange: '10:30–11:10', minutes: 40 },
  { id: '3', course: '数据结构', dateLabel: '今天', timeRange: '14:00–14:50', minutes: 50, note: '完成二叉树遍历练习。' },
  { id: '4', course: '操作系统', dateLabel: '昨天', timeRange: '19:20–20:20', minutes: 60 },
]

export const heatmapLevels = Array.from({ length: 84 }, (_, index) => {
  if ([3, 14, 29, 41, 55, 74].includes(index)) return 4
  if (index % 11 === 0) return 3
  if (index % 5 === 0) return 2
  if (index % 3 === 0) return 1
  return 0
})
