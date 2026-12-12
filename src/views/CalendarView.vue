<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { CalendarPlus, ChevronLeft, ChevronRight, Clock3, Trash2 } from '@lucide/vue'
import PageHeading from '@/components/PageHeading.vue'
import { createCalendarEvent, deleteCalendarEvent, listCalendarEvents } from '@/services/calendarService'
import { listStudyRecords } from '@/services/recordService'
import { useCoursesStore } from '@/stores/courses'
import type { CalendarEvent, StudyRecord } from '@/types/domain'

const courses = useCoursesStore()
const today = new Date()
const visibleMonth = ref(new Date(today.getFullYear(), today.getMonth(), 1))
const selectedDate = ref(new Date(today.getFullYear(), today.getMonth(), today.getDate()))
const records = ref<StudyRecord[]>([])
const events = ref<CalendarEvent[]>([])
const loading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const categories = [
  { value: 'study', label: '学习', color: '#92b04f' },
  { value: 'work', label: '工作', color: '#5c8fd6' },
  { value: 'exam', label: '考试', color: '#e2a52e' },
  { value: 'life', label: '生活', color: '#d8798b' },
  { value: 'other', label: '其他', color: '#8d75c9' },
] as const
const colorOptions = ['#92b04f', '#5c8fd6', '#e2a52e', '#d8798b', '#8d75c9', '#54a89a']
const form = ref({ title: '', category: 'study' as CalendarEvent['category'], color: '#92b04f', courseId: '', date: dateKey(selectedDate.value), startTime: '19:00', endTime: '20:00', note: '' })

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function sameDay(iso: string, date: Date) { return dateKey(new Date(iso)) === dateKey(date) }
function formatClock(iso: string | null) {
  return iso ? new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '进行中'
}
function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.round((seconds % 3600) / 60)
  return hours ? `${hours} 小时 ${minutes} 分钟` : `${minutes} 分钟`
}
function categoryLabel(category: CalendarEvent['category']) { return categories.find((item) => item.value === category)?.label ?? '其他' }

const calendarDays = computed(() => {
  const first = new Date(visibleMonth.value.getFullYear(), visibleMonth.value.getMonth(), 1)
  const mondayOffset = (first.getDay() + 6) % 7
  const start = new Date(first)
  start.setDate(first.getDate() - mondayOffset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    const dayRecords = records.value.filter((record) => sameDay(record.startedAt, date))
    const dayEvents = events.value.filter((event) => sameDay(event.startsAt, date))
    return {
      date,
      key: dateKey(date),
      inMonth: date.getMonth() === visibleMonth.value.getMonth(),
      isToday: dateKey(date) === dateKey(today),
      records: dayRecords,
      events: dayEvents,
      totalSeconds: dayRecords.reduce((sum, record) => sum + record.totalDurationSeconds, 0),
    }
  })
})

const selectedRecords = computed(() => records.value.filter((record) => sameDay(record.startedAt, selectedDate.value)))
const selectedEvents = computed(() => events.value.filter((event) => sameDay(event.startsAt, selectedDate.value)))
const selectedTotal = computed(() => selectedRecords.value.reduce((sum, record) => sum + record.totalDurationSeconds, 0))
const monthLabel = computed(() => new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long' }).format(visibleMonth.value))
const selectedLabel = computed(() => new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(selectedDate.value))

async function loadCalendar() {
  loading.value = true
  errorMessage.value = ''
  try {
    const days = calendarDays.value
    const from = new Date(days[0]!.date)
    const to = new Date(days[days.length - 1]!.date)
    to.setDate(to.getDate() + 1)
    ;[records.value, events.value] = await Promise.all([listStudyRecords(), listCalendarEvents(from.toISOString(), to.toISOString())])
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '日历读取失败'
  } finally { loading.value = false }
}

function changeMonth(offset: number) {
  visibleMonth.value = new Date(visibleMonth.value.getFullYear(), visibleMonth.value.getMonth() + offset, 1)
}
function selectDay(date: Date) {
  selectedDate.value = new Date(date)
  if (date.getMonth() !== visibleMonth.value.getMonth()) visibleMonth.value = new Date(date.getFullYear(), date.getMonth(), 1)
}

async function addEvent() {
  if (!form.value.title.trim()) { errorMessage.value = '请填写日程名称'; return }
  const startsAt = new Date(`${form.value.date}T${form.value.startTime}:00`)
  const endsAt = new Date(`${form.value.date}T${form.value.endTime}:00`)
  if (endsAt <= startsAt) { errorMessage.value = '结束时间必须晚于开始时间'; return }
  saving.value = true
  errorMessage.value = ''
  try {
    await createCalendarEvent({
      title: form.value.title.trim(), courseId: form.value.courseId || null,
      startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), note: form.value.note.trim() || null,
      category: form.value.category,
      color: form.value.color,
    })
    form.value.title = ''
    form.value.note = ''
    await loadCalendar()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '日程保存失败' }
  finally { saving.value = false }
}

async function removeEvent(event: CalendarEvent) {
  if (!window.confirm(`删除日程“${event.title}”？`)) return
  await deleteCalendarEvent(event.id)
  await loadCalendar()
}

watch(visibleMonth, loadCalendar)
watch(selectedDate, (date) => { form.value.date = dateKey(date) })
watch(() => form.value.category, (category) => {
  const preset = categories.find((item) => item.value === category)
  if (preset) form.value.color = preset.color
  if (category !== 'study') form.value.courseId = ''
})
onMounted(async () => { if (!courses.loaded) await courses.load(); await loadCalendar() })
</script>

<template>
  <div class="calendar-page">
    <PageHeading title="学习与生活日历" eyebrow="把计划和真实投入放在同一张日历里" description="查看每天学了什么、学了多久，也可以安排工作、考试和生活日程。" />
    <p v-if="errorMessage" class="calendar-error" role="alert">{{ errorMessage }}</p>

    <div class="calendar-layout">
      <section class="calendar-panel panel">
        <header class="calendar-toolbar">
          <button type="button" aria-label="上个月" @click="changeMonth(-1)"><ChevronLeft :size="20" /></button>
          <h2>{{ monthLabel }}</h2>
          <button type="button" aria-label="下个月" @click="changeMonth(1)"><ChevronRight :size="20" /></button>
        </header>
        <div class="weekday-row"><span v-for="day in ['一','二','三','四','五','六','日']" :key="day">周{{ day }}</span></div>
        <div class="month-grid-scroll">
          <div class="month-grid" :class="{ loading }">
            <button v-for="day in calendarDays" :key="day.key" type="button" class="calendar-day" :class="{ muted: !day.inMonth, today: day.isToday, selected: day.key === dateKey(selectedDate) }" @click="selectDay(day.date)">
              <span class="day-number">{{ day.date.getDate() }}</span>
              <strong v-if="day.totalSeconds" class="day-duration" :title="`${Math.round(day.totalSeconds / 60)} 分钟`"><span>{{ Math.round(day.totalSeconds / 60) }}</span><small>分钟</small></strong>
              <div class="day-courses"><i v-for="record in day.records.slice(0,3)" :key="record.id" :title="record.courseName"></i><i v-for="event in day.events.slice(0,3)" :key="event.id" class="planned" :style="{ background: event.color }" :title="event.title"></i></div>
            </button>
          </div>
        </div>
      </section>

      <aside class="day-panel panel">
        <div class="day-panel__heading"><div><p class="eyebrow">当天详情</p><h2>{{ selectedLabel }}</h2></div><strong>{{ formatDuration(selectedTotal) }}</strong></div>

        <section class="day-section">
          <h3>实际学习</h3>
          <p v-if="!selectedRecords.length" class="empty-line">这一天还没有学习记录。</p>
          <article v-for="record in selectedRecords" :key="record.id" class="day-item study-item">
            <div><strong>{{ record.courseName }}</strong><span><Clock3 :size="14" />{{ formatClock(record.startedAt) }}–{{ formatClock(record.endedAt) }}</span></div>
            <b>{{ formatDuration(record.totalDurationSeconds) }}</b>
          </article>
        </section>

        <section class="day-section">
          <h3>计划日程</h3>
          <p v-if="!selectedEvents.length" class="empty-line">还没有安排日程。</p>
          <article v-for="event in selectedEvents" :key="event.id" class="day-item plan-item" :style="{ '--event-color': event.color }">
            <div><strong>{{ event.title }} <em class="category-badge" :style="{ background: `${event.color}1f`, color: event.color }">{{ categoryLabel(event.category) }}</em></strong><span>{{ formatClock(event.startsAt) }}–{{ formatClock(event.endsAt) }}<template v-if="event.courseName"> · {{ event.courseName }}</template></span><small v-if="event.note">{{ event.note }}</small></div>
            <button type="button" aria-label="删除日程" @click="removeEvent(event)"><Trash2 :size="16" /></button>
          </article>
        </section>

        <form class="schedule-form" @submit.prevent="addEvent">
          <h3><CalendarPlus :size="21" />添加日程</h3>
          <label><span>日程名称</span><input v-model="form.title" maxlength="80" placeholder="例如：复习、会议、考试或运动" /></label>
          <div class="form-row"><label><span>日程类型</span><select v-model="form.category"><option v-for="item in categories" :key="item.value" :value="item.value">{{ item.label }}</option></select></label><label v-if="form.category === 'study'"><span>课程</span><select v-model="form.courseId"><option value="">不指定课程</option><option v-for="course in courses.activeCourses" :key="course.id" :value="course.id">{{ course.name }}</option></select></label><label v-else><span>日期</span><input v-model="form.date" type="date" /></label></div>
          <label v-if="form.category === 'study'"><span>日期</span><input v-model="form.date" type="date" /></label>
          <div class="form-row"><label><span>开始</span><input v-model="form.startTime" type="time" /></label><label><span>结束</span><input v-model="form.endTime" type="time" /></label></div>
          <fieldset class="color-field"><legend>标签颜色</legend><button v-for="color in colorOptions" :key="color" type="button" :class="{ selected: form.color === color }" :style="{ background: color }" :aria-label="`选择颜色 ${color}`" @click="form.color = color"></button></fieldset>
          <label><span>备注</span><textarea v-model="form.note" maxlength="1000" rows="2" placeholder="可选"></textarea></label>
          <button class="add-button" type="submit" :disabled="saving">{{ saving ? '正在保存…' : '添加到日历' }}</button>
        </form>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.calendar-page{container-type:inline-size}
.calendar-error{margin:0 0 12px;color:#9a5548;font-size:13px}.calendar-layout{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(330px,.75fr);gap:18px;align-items:start}.calendar-panel,.day-panel{padding:20px}.calendar-toolbar{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}.calendar-toolbar h2{margin:0;color:#465a31;font-size:22px}.calendar-toolbar button{width:38px;height:38px;display:grid;place-items:center;border:1px solid rgba(88,108,60,.14);border-radius:12px;background:#f8f6e9;color:#586c3c;cursor:pointer}.weekday-row,.month-grid{display:grid;grid-template-columns:repeat(7,1fr)}.weekday-row span{padding:8px 0;color:#8e997c;font-size:12px;text-align:center}.month-grid{overflow:hidden;border-top:1px solid rgba(88,108,60,.12);border-left:1px solid rgba(88,108,60,.12);border-radius:16px}.month-grid.loading{opacity:.65}.calendar-day{position:relative;min-height:106px;padding:10px;text-align:left;border:0;border-right:1px solid rgba(88,108,60,.12);border-bottom:1px solid rgba(88,108,60,.12);background:#fffefa;color:#53663d;cursor:pointer}.calendar-day:hover{background:#f8faee}.calendar-day.muted{color:#b7bdab;background:#fbfaf4}.calendar-day.today .day-number{display:grid;place-items:center;width:28px;height:28px;margin:-4px;border-radius:50%;color:white;background:#9ab85d}.calendar-day.selected{box-shadow:inset 0 0 0 2px #9ab85d;background:#f4f8e5}.calendar-day strong{display:block;margin-top:16px;color:#67813d;font-size:11px}.day-courses{position:absolute;left:10px;bottom:10px;display:flex;gap:4px}.day-courses i{width:7px;height:7px;border-radius:50%;background:#92b04f}.day-courses i.planned{border:1px solid #d9a830;background:#fff0b4}.day-panel{display:grid;gap:18px}.day-panel__heading{display:flex;justify-content:space-between;gap:12px}.day-panel__heading h2{margin:4px 0 0;color:#455a30;font-size:17px}.day-panel__heading>strong{align-self:center;white-space:nowrap;color:#78933f}.day-section h3,.schedule-form h3{margin:0 0 10px;color:#52663b;font-size:14px}.empty-line{margin:0;color:#9ca68e;font-size:12px}.day-item{display:flex;justify-content:space-between;gap:12px;padding:12px;margin-top:8px;border-radius:14px;background:#f7f7ea}.day-item>div{display:grid;gap:4px}.day-item strong{color:#4b5f35;font-size:13px}.day-item span,.day-item small{display:flex;align-items:center;gap:5px;color:#8a9678;font-size:11px}.day-item b{white-space:nowrap;color:#78933f;font-size:12px}.plan-item{border-left:3px solid #e5bc4c;background:#fff9e8}.plan-item button{align-self:center;width:30px;height:30px;display:grid;place-items:center;border:0;border-radius:9px;color:#a26858;background:#fff2ec;cursor:pointer}.schedule-form{display:grid;gap:10px;padding-top:16px;border-top:1px solid rgba(88,108,60,.12)}.schedule-form h3{display:flex;align-items:center;gap:7px}.schedule-form label{display:grid;gap:5px;color:#708057;font-size:11px}.schedule-form input,.schedule-form select,.schedule-form textarea{width:100%;padding:10px;border:1px solid rgba(88,108,60,.17);border-radius:11px;color:#4f6238;background:#fffefa;outline:0}.schedule-form textarea{resize:vertical}.form-row{display:grid;grid-template-columns:1fr 1fr;gap:9px}.add-button{min-height:42px;border:0;border-radius:12px;color:white;background:#92b04f;font-weight:800;cursor:pointer}.add-button:disabled{opacity:.6}.eyebrow{margin:0;color:#9bab75;font-size:10px;font-weight:800;letter-spacing:.1em}
:deep(.page-heading h1){font-size:clamp(36px,4vw,46px)}
:deep(.page-heading__description){font-size:17px;line-height:1.7}
:deep(.page-heading .eyebrow){font-size:14px}
.calendar-toolbar h2{font-size:26px}.weekday-row span{font-size:14px;font-weight:750}.day-number{font-size:16px;font-weight:800}.calendar-day strong{display:inline-flex;align-items:center;width:max-content;max-width:100%;margin-top:12px;padding:3px 6px;border-radius:8px;color:#607b38;background:#edf5d8;font-size:14px;line-height:1.2;white-space:nowrap}.day-courses{gap:6px}.day-courses i{width:9px;height:9px}.day-courses i.planned{border:0;box-shadow:0 0 0 2px rgba(255,255,255,.85)}
.day-panel{gap:24px}.day-panel__heading h2{font-size:22px}.day-panel__heading>strong{font-size:20px}.day-panel .eyebrow{font-size:12px}.day-section h3,.schedule-form h3{font-size:18px}.empty-line{font-size:15px;line-height:1.7}.day-item{padding:16px;border-radius:18px}.day-item strong{font-size:16px}.day-item span,.day-item small{font-size:14px;line-height:1.5}.day-item b{font-size:15px}.plan-item{border-left:5px solid var(--event-color);background:color-mix(in srgb,var(--event-color) 8%,#fffdf7)}.category-badge{display:inline-flex;padding:3px 8px;border-radius:999px;font-size:12px;font-style:normal;vertical-align:2px}.plan-item button{width:36px;height:36px}
.schedule-form{gap:15px;padding-top:22px}.schedule-form h3{gap:9px}.schedule-form label{gap:7px;font-size:14px;font-weight:700}.schedule-form input,.schedule-form select,.schedule-form textarea{min-height:46px;padding:12px 13px;border-radius:13px;font-size:15px}.schedule-form textarea{min-height:80px}.form-row{gap:12px}.add-button{min-height:50px;border-radius:14px;font-size:17px}.color-field{display:flex;align-items:center;gap:12px;margin:0;padding:0;border:0}.color-field legend{float:left;margin-right:4px;color:#708057;font-size:14px;font-weight:700}.color-field button{width:28px;height:28px;padding:0;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 1px rgba(74,91,52,.16);cursor:pointer;transition:transform .15s ease}.color-field button.selected{transform:scale(1.18);box-shadow:0 0 0 3px rgba(78,97,54,.22)}
.calendar-layout{grid-template-columns:1fr}.day-panel{grid-template-columns:1fr 1fr}.day-panel__heading,.schedule-form{grid-column:1/-1}.month-grid-scroll{overflow-x:auto;padding:2px 2px 8px;scrollbar-color:#b7ca82 transparent;scrollbar-width:thin}.month-grid{min-width:784px;grid-template-columns:repeat(7,minmax(112px,1fr))}.calendar-day{min-height:122px;padding:12px 12px 38px}.calendar-day.today .day-number{margin:-3px}.calendar-day .day-duration{display:flex;flex-wrap:nowrap;align-items:baseline;gap:4px;width:max-content;max-width:100%;margin-top:16px;padding:5px 8px;border-radius:10px;line-height:1;white-space:nowrap}.day-duration>span{font-size:16px}.day-duration>small{flex:none;font-size:12px;font-weight:800;white-space:nowrap}.day-courses{left:12px;bottom:14px;min-height:10px;align-items:center;gap:7px}.day-courses i{flex:0 0 auto;width:10px;height:10px}
@container(max-width:1150px){.calendar-layout{grid-template-columns:1fr}.day-panel{grid-template-columns:1fr 1fr}.day-panel__heading,.schedule-form{grid-column:1/-1}}
@media(max-width:1320px){.calendar-layout{grid-template-columns:1fr}.day-panel{grid-template-columns:1fr 1fr}.day-panel__heading,.schedule-form{grid-column:1/-1}}
@media(max-width:767px){.calendar-panel,.day-panel{padding:13px}.month-grid{min-width:644px;grid-template-columns:repeat(7,92px)}.calendar-day{min-height:112px;padding:10px 10px 36px}.calendar-day .day-duration{margin-top:13px;padding:4px 7px}.day-duration>span{font-size:14px}.day-duration>small{font-size:11px}.day-courses{left:10px;bottom:12px}.day-panel{display:grid;grid-template-columns:1fr}.day-panel__heading,.schedule-form{grid-column:auto}.weekday-row{min-width:644px}.weekday-row span{font-size:11px}.calendar-toolbar h2{font-size:19px}}
</style>
