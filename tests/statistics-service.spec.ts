import { describe, expect, it } from 'vitest'
import { buildStatisticsSnapshot, splitSegmentByLocalDate, startOfWeek } from '@/services/statisticsService'
import type { StudyRecord } from '@/types/domain'

describe('statistics calculations', () => {
  it('splits a segment across local midnight', () => {
    const parts = splitSegmentByLocalDate('2026-12-11T23:30:00+08:00', '2026-12-12T00:30:00+08:00')
    expect(parts).toHaveLength(2)
    expect(parts.map((part) => part.seconds)).toEqual([1800, 1800])
  })

  it('aggregates only effective study segments by course and date', () => {
    const record: StudyRecord = {
      id: 's1', courseId: 'math', courseName: '高等数学', status: 'completed',
      startedAt: '2026-12-11T23:30:00+08:00', endedAt: '2026-12-12T00:30:00+08:00',
      totalDurationSeconds: 3600, note: null, activeSegmentStartedAt: null,
      segments: [{ id: 'g1', startedAt: '2026-12-11T23:30:00+08:00', endedAt: '2026-12-12T00:30:00+08:00', durationSeconds: 3600 }],
    }
    const snapshot = buildStatisticsSnapshot([record], null, new Date('2026-12-12T01:00:00+08:00'))
    expect(snapshot.dailyCourseTotals.map((item) => item.seconds)).toEqual([1800, 1800])
    expect(snapshot.completedSessionCount).toBe(1)
  })

  it('uses Monday as the first day of the week', () => {
    expect(startOfWeek(new Date('2026-12-13T12:00:00+08:00')).getDay()).toBe(1)
  })
})
