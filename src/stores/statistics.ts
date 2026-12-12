import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { dateKey, loadStatisticsSnapshot, startOfWeek, type StatisticsSnapshot } from '@/services/statisticsService'

export type StatisticsPeriod = 'day' | 'week' | 'month'

export const useStatisticsStore = defineStore('statistics', () => {
  const snapshot = ref<StatisticsSnapshot>({ dailyCourseTotals: [], completedSessionCount: 0, completedSessionDates: [] })
  const period = ref<StatisticsPeriod>('day')
  const now = ref(new Date())
  const loading = ref(false)
  const errorMessage = ref('')

  const periodRange = computed(() => {
    const start = new Date(now.value)
    start.setHours(0, 0, 0, 0)
    let end = new Date(start)
    if (period.value === 'week') { start.setTime(startOfWeek(now.value).getTime()); end = new Date(start); end.setDate(end.getDate() + 7) }
    else if (period.value === 'month') { start.setDate(1); end = new Date(start.getFullYear(), start.getMonth() + 1, 1) }
    else end.setDate(end.getDate() + 1)
    return { start, end }
  })
  const filteredTotals = computed(() => snapshot.value.dailyCourseTotals.filter((item) => {
    const date = new Date(`${item.date}T00:00:00`)
    return date >= periodRange.value.start && date < periodRange.value.end
  }))
  const totalSeconds = computed(() => filteredTotals.value.reduce((sum, item) => sum + item.seconds, 0))
  const courseTotals = computed(() => {
    const map = new Map<string, { id: string; name: string; seconds: number }>()
    for (const item of filteredTotals.value) {
      const current = map.get(item.courseId) ?? { id: item.courseId, name: item.courseName, seconds: 0 }
      current.seconds += item.seconds
      map.set(item.courseId, current)
    }
    return [...map.values()].sort((a, b) => b.seconds - a.seconds)
  })
  const dailyTotals = computed(() => {
    const map = new Map<string, number>()
    for (const item of snapshot.value.dailyCourseTotals) map.set(item.date, (map.get(item.date) ?? 0) + item.seconds)
    return map
  })
  const weekBars = computed(() => {
    const start = startOfWeek(now.value)
    return Array.from({ length: 7 }, (_, index) => { const day = new Date(start); day.setDate(day.getDate() + index); return { date: dateKey(day), seconds: dailyTotals.value.get(dateKey(day)) ?? 0 } })
  })
  const sessionCount = computed(() => snapshot.value.completedSessionDates.filter((key) => {
    const date = new Date(`${key}T00:00:00`)
    return date >= periodRange.value.start && date < periodRange.value.end
  }).length)

  async function load() {
    loading.value = true; errorMessage.value = ''; now.value = new Date()
    try { snapshot.value = await loadStatisticsSnapshot(now.value) }
    catch (error) { errorMessage.value = error instanceof Error ? error.message : '统计加载失败。' }
    finally { loading.value = false }
  }

  return { snapshot, period, now, loading, errorMessage, totalSeconds, courseTotals, dailyTotals, weekBars, sessionCount, load }
})
