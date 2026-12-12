import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { createCourse, deleteUnusedCourse, listCourses, permanentlyDeleteCourse, renameCourse, setCourseArchived } from '@/services/courseService'
import type { Course } from '@/types/domain'

export const useCoursesStore = defineStore('courses', () => {
  const courses = ref<Course[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const errorMessage = ref('')
  const activeCourses = computed(() => courses.value.filter((course) => !course.archivedAt))
  const archivedCourses = computed(() => courses.value.filter((course) => course.archivedAt))

  async function run(operation: () => Promise<void>) {
    loading.value = true
    errorMessage.value = ''
    try { await operation() }
    catch (error) { errorMessage.value = error instanceof Error ? error.message : '课程操作失败。'; throw error }
    finally { loading.value = false }
  }
  async function load() { await run(async () => { courses.value = await listCourses(); loaded.value = true }) }
  async function create(name: string) { await run(() => createCourse(name)); await load() }
  async function rename(id: string, name: string) { await run(() => renameCourse(id, name)); await load() }
  async function archive(id: string) { await run(() => setCourseArchived(id, true)); await load() }
  async function restore(id: string) { await run(() => setCourseArchived(id, false)); await load() }
  async function remove(id: string) { await run(() => deleteUnusedCourse(id)); await load() }
  async function destroy(id: string) { await run(() => permanentlyDeleteCourse(id)); await load() }

  return { courses, activeCourses, archivedCourses, loading, loaded, errorMessage, load, create, rename, archive, restore, remove, destroy }
})
