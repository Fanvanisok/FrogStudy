import { ref } from 'vue'
import { defineStore } from 'pinia'
import { outboxCount } from '@/services/cacheDb'
import { flushSyncOutbox, subscribeToCloudChanges, type SyncState } from '@/services/syncService'
import { isSupabaseConfigured } from '@/services/supabase'
import { useCoursesStore } from '@/stores/courses'
import { useRecordsStore } from '@/stores/records'
import { useTimerStore } from '@/stores/timer'

export const useSyncStore = defineStore('sync', () => {
  const state = ref<SyncState>(navigator.onLine ? 'synced' : 'offline')
  const pendingCount = ref(0)
  const started = ref(false)
  let unsubscribeRealtime: (() => void) | null = null

  async function refreshAll() {
    const courses = useCoursesStore(), records = useRecordsStore(), timer = useTimerStore()
    await Promise.allSettled([courses.load(), records.load(), timer.refresh()])
  }
  async function syncNow() {
    if (!navigator.onLine) { state.value = 'offline'; pendingCount.value = await outboxCount(); return }
    if (!isSupabaseConfigured) { state.value = 'synced'; return }
    state.value = 'syncing'
    try { await flushSyncOutbox(); pendingCount.value = await outboxCount(); await refreshAll(); state.value = 'synced' }
    catch { state.value = 'error'; pendingCount.value = await outboxCount() }
  }
  function start() {
    if (started.value) return
    started.value = true
    const online = () => void syncNow()
    const offline = () => { state.value = 'offline' }
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    unsubscribeRealtime = subscribeToCloudChanges(() => void refreshAll())
    void syncNow()
  }
  function stop() { unsubscribeRealtime?.(); unsubscribeRealtime = null; started.value = false }

  return { state, pendingCount, started, start, stop, syncNow }
})
