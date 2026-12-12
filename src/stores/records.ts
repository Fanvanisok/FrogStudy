import { ref } from 'vue'
import { defineStore } from 'pinia'
import { deleteStudyRecord, listStudyRecords, updateRecordNote } from '@/services/recordService'
import type { StudyRecord } from '@/types/domain'

export const useRecordsStore = defineStore('records', () => {
  const records = ref<StudyRecord[]>([])
  const selected = ref<StudyRecord | null>(null)
  const loading = ref(false)
  const loaded = ref(false)
  const errorMessage = ref('')

  async function run(operation: () => Promise<void>) {
    loading.value = true
    errorMessage.value = ''
    try { await operation() }
    catch (error) { errorMessage.value = error instanceof Error ? error.message : '学习记录操作失败。'; throw error }
    finally { loading.value = false }
  }
  async function load() {
    await run(async () => {
      records.value = await listStudyRecords()
      if (selected.value) selected.value = records.value.find((record) => record.id === selected.value?.id) ?? null
      loaded.value = true
    })
  }
  async function saveNote(id: string, note: string) { await run(() => updateRecordNote(id, note)); await load() }
  async function remove(id: string) { await run(() => deleteStudyRecord(id)); selected.value = null; await load() }

  return { records, selected, loading, loaded, errorMessage, load, saveNote, remove }
})
