<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ChevronRight, Clock3, MessageSquareText, PlayCircle, Save, Trash2, X } from '@lucide/vue'
import DurationText from '@/components/DurationText.vue'
import PageHeading from '@/components/PageHeading.vue'
import { useRecordsStore } from '@/stores/records'
import type { StudyRecord } from '@/types/domain'

const store = useRecordsStore()
const noteDraft = ref('')
const deleteConfirmOpen = ref(false)

const groupedRecords = computed(() => {
  const groups = new Map<string, StudyRecord[]>()
  for (const record of store.records) {
    const key = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(record.startedAt))
    groups.set(key, [...(groups.get(key) ?? []), record])
  }
  return [...groups.entries()]
})

function selectRecord(record: StudyRecord) { store.selected = record }
function formatTime(iso: string | null) { return iso ? new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '—' }
function formatFullTime(iso: string | null) {
  return iso ? new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '尚未结束'
}
function formatDuration(record: StudyRecord) {
  const hours = Math.floor(record.totalDurationSeconds / 3600)
  const mins = Math.floor((record.totalDurationSeconds % 3600) / 60)
  const secs = record.totalDurationSeconds % 60
  return `${hours ? `${hours} 小时 ` : ''}${mins} 分钟 ${secs} 秒`
}
function minutes(record: StudyRecord) { return Math.max(0, Math.round(record.totalDurationSeconds / 60)) }

async function saveNote() {
  if (store.selected) await store.saveNote(store.selected.id, noteDraft.value)
}
async function removeRecord() {
  if (!store.selected) return
  await store.remove(store.selected.id)
  deleteConfirmOpen.value = false
}

watch(() => store.selected, (record) => { noteDraft.value = record?.note ?? '' })
onMounted(() => store.load())
</script>

<template>
  <div>
    <PageHeading title="学习记录" eyebrow="每一次专注，都值得被认真记住" description="按日期查看学习记录、计时区间和备注。" />
    <p v-if="store.errorMessage" class="inline-error" role="alert">{{ store.errorMessage }}</p>

    <div class="records-layout">
      <section class="records-list panel">
        <div v-if="store.loading && !store.loaded" class="list-state">正在读取学习记录…</div>
        <div v-else-if="!groupedRecords.length" class="list-state">还没有完成的学习记录，先去专注一会儿吧。</div>
        <template v-for="([date, records]) in groupedRecords" :key="date">
          <div class="date-heading"><h2>{{ date }}</h2><span>{{ records.length }} 次学习</span></div>
          <button v-for="record in records" :key="record.id" class="record-row" :class="{ active: store.selected?.id === record.id }" type="button" @click="selectRecord(record)">
            <span class="record-row__play"><PlayCircle :size="21" /></span>
            <span class="record-row__main">
              <strong>{{ record.courseName }}</strong>
              <small><Clock3 :size="14" />{{ formatTime(record.startedAt) }}–{{ formatTime(record.endedAt) }}</small>
              <em v-if="record.note"><MessageSquareText :size="14" />{{ record.note }}</em>
            </span>
            <DurationText :minutes="minutes(record)" />
            <ChevronRight :size="19" />
          </button>
        </template>
      </section>

      <aside class="record-note panel" :class="{ 'record-note--selected': store.selected }">
        <template v-if="store.selected">
          <div class="detail-heading"><div><p class="eyebrow">记录详情</p><h2>{{ store.selected.courseName }}</h2></div><button class="detail-close" type="button" aria-label="关闭详情" @click="store.selected = null"><X :size="19" /></button></div>
          <dl class="detail-summary detail-summary--timeline">
            <div><dt>开始学习</dt><dd>{{ formatFullTime(store.selected.startedAt) }}</dd></div>
            <div><dt>结束学习</dt><dd>{{ formatFullTime(store.selected.endedAt) }}</dd></div>
            <div><dt>有效持续时间</dt><dd>{{ formatDuration(store.selected) }}</dd></div>
          </dl>
          <div class="segments"><h3>计时区间</h3><div v-for="segment in store.selected.segments" :key="segment.id"><span>{{ formatTime(segment.startedAt) }}–{{ formatTime(segment.endedAt) }}</span><small>{{ Math.round((segment.durationSeconds ?? 0) / 60) }} min</small></div></div>
          <label class="note-editor"><span>学习备注</span><textarea v-model="noteDraft" maxlength="2000" rows="5" placeholder="记录本次学习内容…"></textarea><small>{{ noteDraft.length }}/2000</small></label>
          <div class="detail-actions"><button type="button" class="danger-button" @click="deleteConfirmOpen = true"><Trash2 :size="17" />删除</button><button type="button" class="save-button" :disabled="store.loading" @click="saveNote"><Save :size="17" />保存备注</button></div>
        </template>
        <template v-else>
          <p class="eyebrow">记录详情</p><h2>回看今天的投入</h2><p>选择一条记录后，可查看完整计时区间、编辑备注或删除误操作记录。</p><div class="record-note__illustration"><span>☘</span></div>
        </template>
      </aside>
    </div>

    <div v-if="deleteConfirmOpen" class="confirm-backdrop" @click.self="deleteConfirmOpen = false"><section role="alertdialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">删除这条学习记录？</h2><p>记录及其计时区间将被永久删除，课程本身不会受到影响。</p><div><button type="button" @click="deleteConfirmOpen = false">取消</button><button type="button" class="danger-confirm" :disabled="store.loading" @click="removeRecord">确认删除</button></div></section></div>
  </div>
</template>

<style scoped>
.inline-error { color: #985547; font-size: 16px; }.list-state { padding: 56px 18px; color: #758563; font-size:20px;line-height:1.8;text-align: center; }.record-row.active { background: #f2f6df; }.detail-heading { display:flex; justify-content:space-between; gap:12px; }.detail-close { width:40px;height:40px;display:grid;place-items:center;border:0;border-radius:11px;background:#f4f1e4;cursor:pointer; }.detail-summary { display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0; }.detail-summary div { padding:14px;border-radius:13px;background:#f7f6e9; }.detail-summary dt { color:#7d8b6a;font-size:14px; }.detail-summary dd { margin:6px 0 0;color:#465a31;font-size:16px;font-weight:750; }.segments { margin-bottom:18px; }.segments h3,.note-editor>span { color:#53663d;font-size:17px; }.segments div { display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(88,108,60,.1);font-size:15px; }.segments small { color:#7f8d6d; }.note-editor { display:grid;gap:8px; }.note-editor textarea { resize:vertical;padding:13px;border:1px solid rgba(88,108,60,.18);border-radius:13px;background:#fffefa;color:#4e6136;font-size:16px;outline:0; }.note-editor small { color:#899778;text-align:right; }.detail-actions { display:flex;justify-content:space-between;gap:10px;margin-top:16px; }.detail-actions button { min-height:44px;display:inline-flex;align-items:center;gap:7px;padding:0 15px;border-radius:12px;font-size:16px;font-weight:750;cursor:pointer; }.danger-button { border:1px solid #edc9bb;color:#9b594a;background:#fff6f1; }.save-button { border:0;color:white;background:#96b354; }.confirm-backdrop { position:fixed;z-index:90;inset:0;display:grid;place-items:center;padding:20px;background:rgba(48,58,34,.3);backdrop-filter:blur(4px); }.confirm-backdrop section { width:min(430px,100%);padding:27px;border-radius:21px;background:#fffdf7;box-shadow:0 25px 60px rgba(52,63,36,.2); }.confirm-backdrop h2 { color:#4a5c35;font-size:25px; }.confirm-backdrop p { color:#758267;font-size:17px;line-height:1.8; }.confirm-backdrop section>div { display:flex;justify-content:flex-end;gap:9px;margin-top:18px; }.confirm-backdrop button { min-height:44px;padding:0 16px;border:1px solid rgba(88,108,60,.15);border-radius:12px;background:#f6f3e7;font-size:16px;cursor:pointer; }.confirm-backdrop .danger-confirm { border:0;color:white;background:#a65e4c; }
.detail-summary--timeline{grid-template-columns:1fr}.detail-summary--timeline dd{font-size:12px;line-height:1.5}
@media(max-width:767px){.record-note { display:none; }.record-note--selected { position:fixed;z-index:70;inset:70px 12px 82px;display:block;overflow:auto;box-shadow:0 22px 70px rgba(54,66,38,.2); }}
</style>
