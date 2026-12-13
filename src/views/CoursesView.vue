<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Archive, BookOpen, ChevronRight, Pencil, Plus, RotateCcw, Trash2, X } from '@lucide/vue'
import DurationText from '@/components/DurationText.vue'
import PageHeading from '@/components/PageHeading.vue'
import { useCoursesStore } from '@/stores/courses'
import { useTimerStore } from '@/stores/timer'
import type { Course } from '@/types/domain'

const store = useCoursesStore()
const timer = useTimerStore()
const editorOpen = ref(false)
const archivedOpen = ref(false)
const deleteConfirmOpen = ref(false)
const permanentDeleteTarget = ref<Course | null>(null)
const editing = ref<Course | null>(null)
const nameDraft = ref('')
const formError = ref('')

function openCreate() { editing.value = null; nameDraft.value = ''; formError.value = ''; editorOpen.value = true }
function openEdit(course: Course) { editing.value = course; nameDraft.value = course.name; formError.value = ''; editorOpen.value = true }
async function saveCourse() {
  formError.value = ''
  const name = nameDraft.value.trim()
  if (!name || name.length > 30) { formError.value = '课程名称需为 1–30 个字符。'; return }
  try { if (editing.value) await store.rename(editing.value.id, name); else await store.create(name); editorOpen.value = false }
  catch { formError.value = store.errorMessage }
}
async function archiveCourse(course: Course) { await store.archive(course.id) }
async function removeCourse() { if (!editing.value) return; await store.remove(editing.value.id); deleteConfirmOpen.value = false; editorOpen.value = false }
function requestPermanentDelete(course: Course) { permanentDeleteTarget.value = course }
async function confirmPermanentDelete() {
  if (!permanentDeleteTarget.value) return
  try {
    await store.destroy(permanentDeleteTarget.value.id)
    permanentDeleteTarget.value = null
  } catch { /* store exposes the error inside the confirmation dialog */ }
}
function isActiveCourse(course: Course) { return timer.session?.courseId === course.id && (timer.status === 'running' || timer.status === 'paused') }
function minutes(course: Course) { return Math.round((course.totalDurationSeconds + (isActiveCourse(course) ? timer.elapsedSeconds : 0)) / 60) }

onMounted(async () => {
  await Promise.all([store.load(), timer.initialized ? timer.refresh() : timer.initialize()])
})
</script>

<template>
  <div>
    <PageHeading title="课程管理" eyebrow="把学习时间放进清晰的分类里" description="创建、整理和回顾你关注的课程。">
      <button class="primary-button" type="button" @click="openCreate"><Plus :size="19" />添加课程</button>
    </PageHeading>
    <p v-if="store.errorMessage" class="course-error" role="alert">{{ store.errorMessage }}</p>

    <section class="course-grid">
      <article v-for="course in store.activeCourses" :key="course.id" class="course-card">
        <div class="course-card__icon" :style="{ '--course-color': '#8ca956' }"><BookOpen :size="24" /></div>
        <div class="course-card__content"><h2>{{ course.name }}</h2><div class="course-card__duration"><span>{{ isActiveCourse(course) ? '累计学习 · 正在计时' : '累计学习' }}</span><strong><DurationText :minutes="minutes(course)" /></strong></div><div class="progress-track"><i :style="{ width: `${Math.min(100, Math.max(4, minutes(course) / 24))}%` }"></i></div></div>
        <div class="course-card__actions"><button type="button" :aria-label="`归档${course.name}`" @click="archiveCourse(course)"><Archive :size="18" /></button><button type="button" :aria-label="`编辑${course.name}`" @click="openEdit(course)"><Pencil :size="18" /></button></div>
      </article>
      <button class="course-card course-card--add" type="button" @click="openCreate"><Plus :size="28" /><span>添加一门新课程</span></button>
    </section>

    <section class="archived-hint panel"><div><Archive :size="21" /><span><strong>已归档课程</strong><small>归档不会删除历史记录，随时可以恢复。</small></span></div><button class="text-button" type="button" @click="archivedOpen = true">查看归档（{{ store.archivedCourses.length }}）</button></section>

    <div v-if="editorOpen" class="course-modal" @click.self="editorOpen = false"><form class="course-dialog" @submit.prevent="saveCourse"><div class="dialog-heading"><div><p class="eyebrow">{{ editing ? '编辑课程' : '新建课程' }}</p><h2>{{ editing ? editing.name : '添加学习课程' }}</h2></div><button type="button" aria-label="关闭" @click="editorOpen = false"><X :size="19" /></button></div><label><span>课程名称</span><input v-model="nameDraft" maxlength="30" autofocus placeholder="例如：线性代数" /><small>{{ nameDraft.length }}/30</small></label><p v-if="formError" class="form-error">{{ formError }}</p><div class="dialog-actions"><button v-if="editing && editing.totalDurationSeconds === 0" type="button" class="delete-course" @click="deleteConfirmOpen = true"><Trash2 :size="16" />删除课程</button><span></span><button type="button" @click="editorOpen = false">取消</button><button class="save-course" type="submit" :disabled="store.loading">保存</button></div></form></div>

    <div v-if="archivedOpen" class="course-modal" @click.self="archivedOpen = false"><section class="course-dialog"><div class="dialog-heading"><div><p class="eyebrow">课程归档</p><h2>已归档课程</h2></div><button type="button" aria-label="关闭" @click="archivedOpen = false"><X :size="19" /></button></div><p v-if="!store.archivedCourses.length" class="archive-empty">目前没有归档课程。</p><div v-for="course in store.archivedCourses" :key="course.id" class="archived-row"><span><strong>{{ course.name }}</strong><small>累计 <DurationText :minutes="minutes(course)" /></small></span><div class="archived-row__actions"><button type="button" @click="store.restore(course.id)"><RotateCcw :size="16" />恢复</button><button type="button" class="permanent-delete" @click="requestPermanentDelete(course)"><Trash2 :size="16" />永久删除</button></div></div></section></div>

    <div v-if="deleteConfirmOpen" class="course-modal"><section class="delete-dialog"><h2>确定删除课程？</h2><p>仅未产生学习记录的课程可以永久删除。此操作无法撤销。</p><div><button type="button" @click="deleteConfirmOpen = false">取消</button><button type="button" class="delete-confirm" :disabled="store.loading" @click="removeCourse">确认删除</button></div></section></div>

    <div v-if="permanentDeleteTarget" class="course-modal" @click.self="permanentDeleteTarget = null"><section class="delete-dialog permanent-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="permanent-delete-title"><p class="eyebrow">危险操作</p><h2 id="permanent-delete-title">永久删除“{{ permanentDeleteTarget.name }}”？</h2><p class="permanent-warning">该课程、全部学习记录和所有计时区间都会从数据库永久删除，统计数据也会同步减少。关联日程会保留，但不再关联此课程。</p><p>此操作无法撤销。</p><p v-if="store.errorMessage" class="form-error" role="alert">{{ store.errorMessage }}</p><div><button type="button" @click="permanentDeleteTarget = null">取消</button><button type="button" class="delete-confirm" :disabled="store.loading" @click="confirmPermanentDelete">{{ store.loading ? '正在删除…' : '确认永久删除' }}</button></div></section></div>
  </div>
</template>

<style scoped>
.course-card__duration{display:flex;align-items:baseline;gap:9px;margin:13px 0 11px}.course-card__duration span{font-size:14px}.course-card__duration strong{margin:0;font-size:17px}.course-card__actions{display:flex;align-items:center;gap:8px}.course-card__actions button{width:42px;height:42px;display:grid;place-items:center;padding:0;border:1px solid rgba(88,108,60,.16);border-radius:13px;color:#586c3c;background:#fffefa;cursor:pointer;transition:.16s ease}.course-card__actions button:hover{border-color:rgba(124,151,68,.35);background:#f3f7e5;transform:translateY(-1px)}
.course-error,.form-error { color:#9b5749;font-size:15px; }.progress-track i { background:#9bb75e; }.course-modal { position:fixed;z-index:80;inset:0;display:grid;place-items:center;padding:20px;background:rgba(48,58,34,.29);backdrop-filter:blur(5px); }.course-dialog,.delete-dialog { width:min(520px,100%);max-height:min(720px,88vh);overflow:auto;padding:28px;border:1px solid rgba(88,108,60,.15);border-radius:23px;background:#fffdf7;box-shadow:0 28px 70px rgba(53,65,37,.2); }.dialog-heading { display:flex;justify-content:space-between;gap:12px; }.dialog-heading h2,.delete-dialog h2 { color:#43572f; }.dialog-heading>button { width:38px;height:38px;display:grid;place-items:center;border:0;border-radius:11px;background:#f3f1e4;cursor:pointer; }.course-dialog label { display:grid;gap:8px;margin-top:20px;color:#586c3c;font-size:16px;font-weight:750; }.course-dialog input { height:50px;padding:0 13px;border:1px solid rgba(88,108,60,.2);border-radius:14px;color:#4e6136;background:#fffefa;outline:0; }.course-dialog label small { color:#9ba48d;text-align:right; }.dialog-actions { display:flex;align-items:center;gap:9px;margin-top:22px; }.dialog-actions>span { flex:1; }.dialog-actions button,.archived-row button,.delete-dialog button { min-height:42px;display:inline-flex;align-items:center;gap:6px;padding:0 13px;border:1px solid rgba(88,108,60,.15);border-radius:12px;background:#f5f3e7;font-size:15px;font-weight:750;cursor:pointer; }.dialog-actions .save-course { border:0;color:white;background:#95b254; }.dialog-actions .delete-course { border-color:#ecc8bb;color:#9a5548;background:#fff5f0; }.archived-row { display:flex;align-items:center;justify-content:space-between;gap:15px;padding:17px 0;border-bottom:1px solid rgba(88,108,60,.1); }.archived-row span { display:grid;gap:4px; }.archived-row__actions{display:flex;align-items:center;gap:8px}.archived-row button.permanent-delete{border-color:#efc7bc;color:#a04f42;background:#fff2ed}.archived-row small,.archive-empty,.delete-dialog p { color:#7f8d6c;font-size:15px;line-height:1.75; }.delete-dialog>div { display:flex;justify-content:flex-end;gap:9px;margin-top:20px; }.delete-dialog .delete-confirm { border:0;color:white;background:#a84f40; }.permanent-delete-dialog{border-color:#e7b7aa}.permanent-delete-dialog .permanent-warning{padding:14px;border-radius:14px;color:#8c4339;background:#fff1ec;font-weight:700}
@media(max-width:767px){.course-modal{align-items:end;padding:0}.course-dialog,.delete-dialog{width:100%;max-height:88vh;border-radius:24px 24px 0 0;padding:23px 20px calc(23px + env(safe-area-inset-bottom));}}
</style>
