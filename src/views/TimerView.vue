<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { BookOpen, Pause, Play, RotateCcw, Square } from '@lucide/vue'
import DurationText from '@/components/DurationText.vue'
import FrogMascot from '@/components/FrogMascot.vue'
import { listCalendarEvents } from '@/services/calendarService'
import { listStudyRecords } from '@/services/recordService'
import { useCoursesStore } from '@/stores/courses'
import { useTimerStore } from '@/stores/timer'
import type { CalendarEvent, StudyRecord } from '@/types/domain'

const coursesStore = useCoursesStore()
const timer = useTimerStore()
const selectedCourseId = ref('')
const finishDialogOpen = ref(false)
const resetDialogOpen = ref(false)
const note = ref('')
const dashboardRecords = ref<StudyRecord[]>([])
const dashboardEvents = ref<CalendarEvent[]>([])
const status = computed(() => timer.status)
const frogFeedback = ref('')
const frogFeedbackTone = ref<'encourage' | 'angry' | 'gentle' | 'happy'>('encourage')
let feedbackTimer: number | undefined
let petCount = 0
const selectedCourse = computed(() => coursesStore.activeCourses.find((course) => course.id === selectedCourseId.value) ?? coursesStore.activeCourses[0] ?? null)
const displaySeconds = computed(() => timer.elapsedSeconds)
const formattedTime = computed(() => {
  const hours = Math.floor(displaySeconds.value / 3600)
  const minutes = Math.floor((displaySeconds.value % 3600) / 60)
  const seconds = displaySeconds.value % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
})

function localDateKey(value: Date | string) {
  const date = typeof value === 'string' ? new Date(value) : value
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function offsetDateKey(offset: number) {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return localDateKey(date)
}
function formatTodoTime(event: CalendarEvent) {
  const formatter = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${formatter.format(new Date(event.startsAt))}–${formatter.format(new Date(event.endsAt))}`
}

const completedToday = computed(() => dashboardRecords.value.filter((record) => localDateKey(record.startedAt) === offsetDateKey(0)))
const activeToday = computed(() => timer.session && timer.session.status !== 'completed' && localDateKey(timer.session.startedAt) === offsetDateKey(0) ? timer.session : null)
const todayTotalSeconds = computed(() => completedToday.value.reduce((sum, record) => sum + record.totalDurationSeconds, 0) + (activeToday.value ? timer.elapsedSeconds : 0))
const todayStudyCount = computed(() => completedToday.value.length + (activeToday.value ? 1 : 0))
const todayCourseTotals = computed(() => {
  const totals = new Map<string, number>()
  for (const record of completedToday.value) totals.set(record.courseName, (totals.get(record.courseName) ?? 0) + record.totalDurationSeconds)
  if (activeToday.value) totals.set(activeToday.value.courseName, (totals.get(activeToday.value.courseName) ?? 0) + timer.elapsedSeconds)
  return [...totals.entries()].map(([name, seconds]) => ({ name, seconds })).sort((a, b) => b.seconds - a.seconds)
})
const todayTodos = computed(() => dashboardEvents.value.filter((event) => localDateKey(event.startsAt) === offsetDateKey(0)))
const tomorrowTodos = computed(() => dashboardEvents.value.filter((event) => localDateKey(event.startsAt) === offsetDateKey(1)))

function handleFrogPet(zone: 'head' | 'belly' | 'left-cheek' | 'right-cheek') {
  const zoneName = zone === 'head' ? '脑袋' : zone === 'belly' ? '肚子' : '脸颊'
  const messages = status.value === 'running'
    ? ['现在是专注时间！手手收回去，快去学习！', '不许摸鱼，也不许摸蛙！先把这一段学完！', '哼，我要生气啦！专心看书，结束后再来摸我。']
    : status.value === 'paused'
      ? ['休息一下可以摸摸，不过记得马上回来继续哦。', `摸摸${zoneName}收到啦，休息够了就继续加油！`]
      : status.value === 'completed' || completedToday.value.length > 0
        ? [`摸摸${zoneName}好舒服！你今天真的很认真！`, '今天的学习完成得很棒，蛙蛙为你骄傲！', '辛苦啦！认真坚持的你最了不起！']
        : [`摸摸${zoneName}可以，不过今天还没开始学习哦！`, '蛙蛙已经准备好了，我们现在就开始第一段专注吧！', '先学习一小会儿，完成后我会给你大大的夸奖！']
  frogFeedbackTone.value = status.value === 'running' ? 'angry' : status.value === 'paused' ? 'gentle' : status.value === 'completed' || completedToday.value.length > 0 ? 'happy' : 'encourage'
  frogFeedback.value = messages[petCount % messages.length] ?? messages[0] ?? ''
  petCount += 1
  window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => { frogFeedback.value = '' }, 3600)
}

async function loadDashboard() {
  const from = new Date()
  from.setHours(0, 0, 0, 0)
  const to = new Date(from)
  to.setDate(to.getDate() + 2)
  ;[dashboardRecords.value, dashboardEvents.value] = await Promise.all([
    listStudyRecords(),
    listCalendarEvents(from.toISOString(), to.toISOString()),
  ])
}

async function startOrResume() {
  if (status.value === 'completed') timer.dismissCompleted()
  if (status.value === 'paused') return timer.resume()
  if (selectedCourse.value) await timer.start(selectedCourse.value)
}

function requestFinish() {
  note.value = timer.session?.note ?? ''
  finishDialogOpen.value = true
}

async function confirmFinish() {
  await timer.complete(note.value)
  await loadDashboard()
  finishDialogOpen.value = false
}

function requestReset() {
  resetDialogOpen.value = true
}

async function confirmReset() {
  await timer.resetAndDelete()
  await loadDashboard()
  resetDialogOpen.value = false
  note.value = ''
}

async function refreshOnForeground() {
  if (document.visibilityState === 'visible' && timer.initialized) await Promise.all([timer.refresh(), loadDashboard()])
}

onMounted(async () => {
  if (!coursesStore.loaded) await coursesStore.load()
  if (!timer.initialized) await timer.initialize()
  else await timer.refresh()
  await loadDashboard()
  selectedCourseId.value = timer.session?.courseId ?? coursesStore.activeCourses[0]?.id ?? ''
  document.addEventListener('visibilitychange', refreshOnForeground)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', refreshOnForeground)
  window.clearTimeout(feedbackTimer)
})
</script>

<template>
  <div class="timer-layout">
    <section class="timer-stage">
      <p class="timer-greeting">今天也要认真学习呀！<span aria-hidden="true">♡</span></p>
      <FrogMascot :state="status" interactive :feedback="frogFeedback" :feedback-tone="frogFeedbackTone" @pet="handleFrogPet" />

      <label class="course-select">
        <BookOpen :size="19" />
        <select v-model="selectedCourseId" :disabled="status === 'running' || status === 'paused' || coursesStore.loading">
          <option v-if="!coursesStore.activeCourses.length" value="">请先添加课程</option>
          <option v-for="course in coursesStore.activeCourses" :key="course.id" :value="course.id">{{ course.name }}</option>
        </select>
      </label>

      <div class="timer-digits" aria-live="polite">{{ formattedTime }}</div>
      <div class="timer-status" :class="`timer-status--${status}`" aria-live="polite">
        <template v-if="status === 'running'"><span>正在专注</span><strong>{{ timer.session?.courseName }}</strong></template>
        <template v-else-if="status === 'paused'"><span>计时已暂停</span><strong>{{ timer.session?.courseName }}</strong></template>
        <template v-else-if="status === 'completed'"><span>本次学习已保存</span><strong>{{ timer.session?.courseName }}</strong></template>
        <template v-else><strong>准备开始专注</strong></template>
      </div>

      <div class="timer-controls">
        <button v-if="status !== 'running'" class="round-button round-button--primary" type="button" :aria-label="status === 'paused' ? '继续' : '开始'" :disabled="timer.loading || (!selectedCourse && status === 'idle')" @click="startOrResume">
          <Play :size="32" fill="currentColor" />
        </button>
        <button v-else class="round-button round-button--primary" type="button" aria-label="暂停" :disabled="timer.loading" @click="timer.pause">
          <Pause :size="30" fill="currentColor" />
        </button>
        <button class="round-button" type="button" aria-label="结束" :disabled="status === 'idle' || status === 'completed' || timer.loading" @click="requestFinish"><Square :size="23" fill="currentColor" /></button>
        <button class="round-button round-button--reset" type="button" aria-label="重置并删除本次记录" :disabled="status === 'idle' || timer.loading" @click="requestReset"><RotateCcw :size="23" /></button>
      </div>
      <p v-if="timer.errorMessage" class="timer-error" role="alert">{{ timer.errorMessage }}</p>
    </section>

    <aside class="today-panel">
      <div class="summary-card summary-card--hero">
        <span>今日学习</span>
        <strong><DurationText :minutes="Math.round(todayTotalSeconds / 60)" /></strong>
        <small>{{ todayStudyCount ? `学习 ${todayStudyCount} 次${activeToday ? ' · 正在进行' : ''}` : '今天还没有开始学习' }}</small>
      </div>
      <div class="summary-card">
        <div class="summary-card__heading"><span>今日课程时长</span><small>共 <DurationText :minutes="Math.round(todayTotalSeconds / 60)" compact /></small></div>
        <ul class="course-summary">
          <li v-if="!todayCourseTotals.length" class="course-summary__empty">暂无真实学习记录</li>
          <li v-for="(course, index) in todayCourseTotals" :key="course.name">
            <i :style="{ background: ['#586c3c','#efc34f','#b8d36f','#8cab50'][index % 4] }"></i>
            <span>{{ course.name }}</span>
            <DurationText :minutes="Math.round(course.seconds / 60)" compact />
          </li>
        </ul>
      </div>
      <div class="summary-card todo-card">
        <div class="summary-card__heading"><span>今日待办</span><small>{{ todayTodos.length }} 项</small></div>
        <p v-if="!todayTodos.length" class="todo-empty">今天没有安排待办</p>
        <ul v-else class="todo-list"><li v-for="event in todayTodos" :key="event.id"><i :style="{ background: event.color }"></i><span><strong>{{ event.title }}</strong><small>{{ formatTodoTime(event) }}<template v-if="event.courseName"> · {{ event.courseName }}</template></small></span></li></ul>
      </div>
      <div class="summary-card todo-card todo-card--tomorrow">
        <div class="summary-card__heading"><span>明日待办</span><small>{{ tomorrowTodos.length }} 项</small></div>
        <p v-if="!tomorrowTodos.length" class="todo-empty">明天还没有安排</p>
        <ul v-else class="todo-list"><li v-for="event in tomorrowTodos" :key="event.id"><i :style="{ background: event.color }"></i><span><strong>{{ event.title }}</strong><small>{{ formatTodoTime(event) }}<template v-if="event.courseName"> · {{ event.courseName }}</template></small></span></li></ul>
      </div>
    </aside>

    <div v-if="finishDialogOpen" class="modal-backdrop" role="presentation" @click.self="finishDialogOpen = false">
      <section class="finish-dialog" role="dialog" aria-modal="true" aria-labelledby="finish-title">
        <p class="eyebrow">完成本次学习</p>
        <h2 id="finish-title">要结束计时吗？</h2>
        <p>结束后会保存所有有效计时区间。备注可以留空。</p>
        <label><span>学习备注</span><textarea v-model="note" maxlength="2000" rows="4" placeholder="这次学了什么？有什么需要下次继续？"></textarea><small>{{ note.length }}/2000</small></label>
        <div><button type="button" class="dialog-secondary" @click="finishDialogOpen = false">继续学习</button><button type="button" class="dialog-primary" :disabled="timer.loading" @click="confirmFinish">结束并保存</button></div>
      </section>
    </div>

    <div v-if="resetDialogOpen" class="modal-backdrop" role="presentation" @click.self="resetDialogOpen = false">
      <section class="finish-dialog reset-dialog" role="alertdialog" aria-modal="true" aria-labelledby="reset-title">
        <p class="eyebrow">重置计时</p>
        <h2 id="reset-title">删除本次实际记录并归零？</h2>
        <p>这会删除当前学习记录和它的所有计时区间，计时器恢复为 00:00:00。此操作不能撤销。</p>
        <div><button type="button" class="dialog-secondary" @click="resetDialogOpen = false">取消</button><button type="button" class="dialog-danger" :disabled="timer.loading" @click="confirmReset">确认删除并重置</button></div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.timer-error { margin: 14px 0 0; color: #9a5548; font-size: 12px; }
.modal-backdrop { position: fixed; z-index: 80; inset: 0; display: grid; place-items: center; padding: 20px; background: rgba(48, 58, 34, .28); backdrop-filter: blur(5px); }
.finish-dialog { width: min(480px, 100%); padding: 28px; border: 1px solid rgba(88,108,60,.16); border-radius: 24px; background: #fffdf6; box-shadow: 0 28px 70px rgba(59,73,39,.2); }
.finish-dialog h2 { margin-bottom: 8px; color: #40552c; }
.finish-dialog > p:not(.eyebrow) { color: #84906f; font-size: 13px; line-height: 1.65; }
.finish-dialog label { display: grid; gap: 8px; margin: 20px 0; color: #586c3c; font-size: 13px; font-weight: 750; }
.finish-dialog textarea { width: 100%; resize: vertical; padding: 13px; border: 1px solid rgba(88,108,60,.2); border-radius: 14px; color: #4e6136; background: #fffefa; outline: none; }
.finish-dialog textarea:focus { border-color: #9cb766; box-shadow: 0 0 0 4px rgba(169,190,112,.15); }
.finish-dialog small { color: #a1a991; text-align: right; }
.finish-dialog > div { display: flex; justify-content: flex-end; gap: 10px; }
.finish-dialog button { min-height: 42px; padding: 0 16px; border-radius: 13px; font-weight: 750; cursor: pointer; }
.dialog-secondary { border: 1px solid rgba(88,108,60,.16); background: #f7f3e5; }
.dialog-primary { border: 0; color: white; background: #94b353; }
.dialog-danger { border: 0; color: white; background: #a45d4c; }
.course-summary__empty { display:block!important;color:#8f9b7b;font-size:14px;text-align:center; }
.todo-empty { margin:20px 0 0;color:#8f9b7b;font-size:14px;text-align:center; }
.todo-list { display:grid;gap:13px;margin:18px 0 0;padding:0;list-style:none; }
.todo-list li { display:grid;grid-template-columns:11px 1fr;align-items:start;gap:11px; }
.todo-list>li>i { width:10px;height:10px;margin-top:6px;border-radius:50%;background:linear-gradient(145deg,#f3ce5e,#dda82d);box-shadow:0 0 0 5px rgba(238,193,72,.13); }
.todo-list span { display:grid;gap:3px;min-width:0; }
.todo-list strong { overflow:hidden;color:#455b2f;font-size:16px;text-overflow:ellipsis;white-space:nowrap; }
.todo-list small { color:#849071;font-size:13px; }
</style>
