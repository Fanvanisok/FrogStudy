import type { RealtimeChannel } from '@supabase/supabase-js'
import { addOutboxOperation, listOutbox, removeOutboxEntry, type OutboxOperation } from '@/services/cacheDb'
import { supabase } from '@/services/supabase'

export type SyncState = 'synced' | 'syncing' | 'offline' | 'error'

export async function enqueueSyncOperation(operation: OutboxOperation) { await addOutboxOperation(operation) }

export async function flushSyncOutbox() {
  if (!supabase || !navigator.onLine) return 0
  let processed = 0
  for (const entry of await listOutbox()) {
    const operation = entry.operation
    let error: unknown = null
    if (operation.kind === 'pause') ({ error } = await supabase.rpc('pause_study_session_at', { p_session_id: operation.sessionId, p_occurred_at: operation.occurredAt }))
    if (operation.kind === 'resume') ({ error } = await supabase.rpc('resume_study_session_at', { p_session_id: operation.sessionId, p_occurred_at: operation.occurredAt }))
    if (operation.kind === 'complete') ({ error } = await supabase.rpc('complete_study_session_at', { p_session_id: operation.sessionId, p_occurred_at: operation.occurredAt, p_note: operation.note || null }))
    if (error) throw error
    if (entry.id !== undefined) await removeOutboxEntry(entry.id)
    processed += 1
  }
  return processed
}

export function subscribeToCloudChanges(onChange: () => void): () => void {
  const client = supabase
  if (!client) return () => undefined
  let timer: number | null = null
  const notify = () => {
    if (timer !== null) window.clearTimeout(timer)
    timer = window.setTimeout(onChange, 180)
  }
  const channel: RealtimeChannel = client.channel('frog-study-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'courses' }, notify)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'study_sessions' }, notify)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'study_segments' }, notify)
    .subscribe()
  return () => { if (timer !== null) window.clearTimeout(timer); void client.removeChannel(channel) }
}
