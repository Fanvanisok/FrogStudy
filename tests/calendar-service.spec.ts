import { beforeEach, describe, expect, it } from 'vitest'
import { createCalendarEvent, deleteCalendarEvent, listCalendarEvents } from '@/services/calendarService'

describe('local calendar service', () => {
  beforeEach(() => localStorage.clear())

  it('creates, lists, and deletes a study plan', async () => {
    const event = await createCalendarEvent({
      title: '复习高等数学',
      courseId: 'math',
      startsAt: '2026-12-12T11:00:00.000Z',
      endsAt: '2026-12-12T12:00:00.000Z',
      note: '第三章',
      category: 'study',
      color: '#92b04f',
    })
    const listed = await listCalendarEvents('2026-12-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z')
    expect(listed).toHaveLength(1)
    expect(listed[0]).toMatchObject({ id: event.id, title: '复习高等数学', courseName: '高等数学', category: 'study', color: '#92b04f' })
    await deleteCalendarEvent(event.id)
    expect(await listCalendarEvents('2026-12-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z')).toHaveLength(0)
  })

  it('rejects an event that ends before it starts', async () => {
    await expect(createCalendarEvent({
      title: '无效日程', courseId: null,
      startsAt: '2026-12-12T12:00:00.000Z', endsAt: '2026-12-12T11:00:00.000Z', note: null,
      category: 'other', color: '#8d75c9',
    })).rejects.toThrow('结束时间必须晚于开始时间')
  })
})
