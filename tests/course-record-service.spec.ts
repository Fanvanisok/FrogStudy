import { beforeEach, describe, expect, it } from 'vitest'
import { createCourse, deleteUnusedCourse, listCourses, permanentlyDeleteCourse, renameCourse, setCourseArchived } from '@/services/courseService'
import { deleteStudyRecord, listStudyRecords, updateRecordNote } from '@/services/recordService'
import { writePreviewRecords } from '@/services/localPreviewDb'
import type { StudyRecord } from '@/types/domain'

beforeEach(() => localStorage.clear())

describe('local course repository', () => {
  it('creates, renames, archives, restores, and deletes an unused course', async () => {
    await createCourse('线性代数')
    let course = (await listCourses()).find((item) => item.name === '线性代数')!
    expect(course).toBeTruthy()
    await renameCourse(course.id, '概率论')
    course = (await listCourses()).find((item) => item.id === course.id)!
    expect(course.name).toBe('概率论')
    await setCourseArchived(course.id, true)
    expect((await listCourses()).find((item) => item.id === course.id)?.archivedAt).not.toBeNull()
    await setCourseArchived(course.id, false)
    await deleteUnusedCourse(course.id)
    expect((await listCourses()).some((item) => item.id === course.id)).toBe(false)
  })

  it('permanently deletes an archived course and all of its study records', async () => {
    await createCourse('离散数学')
    const course = (await listCourses()).find((item) => item.name === '离散数学')!
    writePreviewRecords([{
      id: 'real-discrete-record', courseId: course.id, courseName: course.name, status: 'completed',
      startedAt: '2026-12-11T01:00:00.000Z', endedAt: '2026-12-11T02:00:00.000Z',
      totalDurationSeconds: 3600, note: null, activeSegmentStartedAt: null, segments: [],
    }])
    await setCourseArchived(course.id, true)
    await permanentlyDeleteCourse(course.id)
    expect((await listCourses()).some((item) => item.id === course.id)).toBe(false)
    expect((await listStudyRecords()).some((item) => item.courseId === course.id)).toBe(false)
  })
})

describe('local record repository', () => {
  it('updates notes and deletes only the selected record', async () => {
    const makeRecord = (id: string): StudyRecord => ({
      id, courseId: 'math', courseName: '高等数学', status: 'completed',
      startedAt: '2026-12-11T01:00:00.000Z', endedAt: '2026-12-11T02:00:00.000Z',
      totalDurationSeconds: 3600, note: null, activeSegmentStartedAt: null,
      segments: [{ id: `segment-${id}`, startedAt: '2026-12-11T01:00:00.000Z', endedAt: '2026-12-11T02:00:00.000Z', durationSeconds: 3600 }],
    })
    writePreviewRecords([makeRecord('real-record-1'), makeRecord('real-record-2')])
    const records = await listStudyRecords()
    const target = records[0]!
    await updateRecordNote(target.id, '更新后的备注')
    expect((await listStudyRecords()).find((item) => item.id === target.id)?.note).toBe('更新后的备注')
    await deleteStudyRecord(target.id)
    expect((await listStudyRecords()).some((item) => item.id === target.id)).toBe(false)
    expect(await listStudyRecords()).toHaveLength(1)
  })

  it('does not expose seeded preview records as real study history', async () => {
    writePreviewRecords([{
      id: 'preview-demo', courseId: 'math', courseName: '高等数学', status: 'completed',
      startedAt: '2026-12-11T01:00:00.000Z', endedAt: '2026-12-11T02:00:00.000Z',
      totalDurationSeconds: 3600, note: null, activeSegmentStartedAt: null, segments: [],
    }])
    expect(await listStudyRecords()).toEqual([])
  })
})
