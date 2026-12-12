import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  calculateElapsedSeconds,
  completeTimerSession,
  deleteTimerSession,
  dismissCompletedPreviewSession,
  getCurrentTimerSession,
  pauseTimerSession,
  resumeTimerSession,
  startTimerSession,
} from '@/services/timerService'
import type { Course, TimerSession } from '@/types/domain'

export const useTimerStore = defineStore('timer', () => {
  const session = ref<TimerSession | null>(null)
  const nowMs = ref(Date.now())
  const loading = ref(false)
  const initialized = ref(false)
  const errorMessage = ref('')
  let ticker: number | null = null

  const status = computed(() => session.value?.status ?? 'idle')
  const elapsedSeconds = computed(() => calculateElapsedSeconds(session.value, nowMs.value))

  function syncTicker() {
    if (ticker !== null) window.clearInterval(ticker)
    ticker = null
    nowMs.value = Date.now()
    if (session.value?.status === 'running') {
      ticker = window.setInterval(() => { nowMs.value = Date.now() }, 250)
    }
  }

  async function run<T>(operation: () => Promise<T>) {
    loading.value = true
    errorMessage.value = ''
    try { return await operation() }
    catch (error) {
      errorMessage.value = error instanceof Error ? error.message : '计时操作失败，请重试。'
      throw error
    } finally { loading.value = false }
  }

  async function initialize() {
    if (initialized.value) return
    await run(async () => { session.value = await getCurrentTimerSession() })
    initialized.value = true
    syncTicker()
  }

  async function refresh() {
    await run(async () => { session.value = await getCurrentTimerSession() })
    syncTicker()
  }

  async function start(course: Course) {
    session.value = await run(() => startTimerSession(course))
    syncTicker()
  }

  async function pause() {
    if (!session.value) return
    session.value = await run(() => pauseTimerSession(session.value!))
    syncTicker()
  }

  async function resume() {
    if (!session.value) return
    session.value = await run(() => resumeTimerSession(session.value!))
    syncTicker()
  }

  async function complete(note = '') {
    if (!session.value) return
    session.value = await run(() => completeTimerSession(session.value!, note))
    syncTicker()
  }

  function dismissCompleted() {
    if (session.value?.status !== 'completed') return
    dismissCompletedPreviewSession()
    session.value = null
    syncTicker()
  }

  async function resetAndDelete() {
    if (!session.value) return
    await run(() => deleteTimerSession(session.value!))
    session.value = null
    syncTicker()
  }

  function dispose() {
    if (ticker !== null) window.clearInterval(ticker)
    ticker = null
  }

  return { session, status, elapsedSeconds, loading, initialized, errorMessage, initialize, refresh, start, pause, resume, complete, dismissCompleted, resetAndDelete, dispose }
})
