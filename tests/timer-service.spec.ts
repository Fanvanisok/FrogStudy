import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  calculateElapsedSeconds,
  completeTimerSession,
  deleteTimerSession,
  getCurrentTimerSession,
  pauseTimerSession,
  resumeTimerSession,
  startTimerSession,
} from '@/services/timerService'
import { listStudyRecords } from '@/services/recordService'
import type { Course } from '@/types/domain'

afterEach(() => vi.useRealTimers())

describe('local timestamp timer adapter', () => {
  it('persists and excludes paused time from elapsed duration', async () => {
    vi.useFakeTimers()
    localStorage.clear()
    const course: Course = { id: 'math', name: '高等数学', sortOrder: 0, archivedAt: null, totalDurationSeconds: 0 }
    vi.setSystemTime('2026-12-11T00:00:00.000Z')

    let session = await startTimerSession(course)
    vi.setSystemTime('2026-12-11T00:00:05.000Z')
    expect(calculateElapsedSeconds(session)).toBe(5)
    session = await pauseTimerSession(session)
    vi.setSystemTime('2026-12-11T00:00:08.000Z')
    expect(calculateElapsedSeconds(session)).toBe(5)
    expect((await getCurrentTimerSession())?.status).toBe('paused')

    session = await resumeTimerSession(session)
    vi.setSystemTime('2026-12-11T00:00:10.000Z')
    expect(calculateElapsedSeconds(session)).toBe(7)
    session = await completeTimerSession(session, '复习完成')
    expect(session.totalDurationSeconds).toBe(7)
    expect(session.note).toBe('复习完成')
    expect(await getCurrentTimerSession()).toBeNull()
    expect((await listStudyRecords()).some((record) => record.id === session.id)).toBe(true)
    await deleteTimerSession(session)
    expect((await listStudyRecords()).some((record) => record.id === session.id)).toBe(false)
  })
})
