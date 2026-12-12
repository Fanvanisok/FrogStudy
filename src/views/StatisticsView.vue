<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { CalendarDays } from '@lucide/vue'
import DurationText from '@/components/DurationText.vue'
import PageHeading from '@/components/PageHeading.vue'
import { dateKey } from '@/services/statisticsService'
import { useStatisticsStore, type StatisticsPeriod } from '@/stores/statistics'

const store = useStatisticsStore()
const colors = ['#586c3c', '#efc75e', '#c5d985', '#8ca956', '#d9b785', '#a8b998']
const periods: Array<{ id: StatisticsPeriod; label: string }> = [{ id: 'day', label: '日' }, { id: 'week', label: '周' }, { id: 'month', label: '月' }]
const totalMinutes = computed(() => Math.round(store.totalSeconds / 60))
const maxBarSeconds = computed(() => Math.max(1, ...store.weekBars.map((item) => item.seconds)))
const bars = computed(() => store.weekBars.map((item) => ({ ...item, height: Math.max(3, Math.round(item.seconds / maxBarSeconds.value * 100)) })))
const courseRows = computed(() => store.courseTotals.map((course, index) => ({ ...course, color: colors[index % colors.length]!, minutes: Math.round(course.seconds / 60) })))
const donutStyle = computed(() => {
  if (!store.totalSeconds) return { background: '#f0ecdc' }
  let cursor = 0
  const stops = courseRows.value.map((course) => {
    const start = cursor
    cursor += course.seconds / store.totalSeconds * 100
    return `${course.color} ${start}% ${cursor}%`
  })
  return { background: `conic-gradient(${stops.join(',')})` }
})
const heatmap = computed(() => {
  const items = []
  const start = new Date(store.now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - 83)
  for (let index = 0; index < 84; index += 1) {
    const day = new Date(start); day.setDate(day.getDate() + index)
    const seconds = store.dailyTotals.get(dateKey(day)) ?? 0
    const minutes = seconds / 60
    const level = minutes === 0 ? 0 : minutes < 60 ? 1 : minutes < 120 ? 2 : minutes < 240 ? 3 : 4
    items.push({ date: dateKey(day), level, minutes: Math.round(minutes) })
  }
  return items
})

onMounted(() => store.load())
</script>

<template>
  <div>
    <PageHeading title="学习统计" eyebrow="把努力变成看得见的积累" description="所有数字都来自真实学习记录与有效计时区间。">
      <div class="segmented-control" aria-label="统计周期"><button v-for="item in periods" :key="item.id" :class="{ active: store.period === item.id }" @click="store.period = item.id">{{ item.label }}</button></div>
    </PageHeading>
    <p v-if="store.errorMessage" class="statistics-error" role="alert">{{ store.errorMessage }}</p>

    <section class="metric-grid">
      <article class="metric-card"><span>总学习时长</span><strong><DurationText :minutes="totalMinutes" /></strong><small>当前选择周期</small></article>
      <article class="metric-card"><span>学习次数</span><strong>{{ store.sessionCount }} 次</strong><small>完成的学习记录</small></article>
      <article class="metric-card"><span>最专注课程</span><strong>{{ courseRows[0]?.name ?? '暂无数据' }}</strong><small>{{ courseRows[0] ? `占总时长 ${Math.round(courseRows[0].seconds / Math.max(1, store.totalSeconds) * 100)}%` : '完成一次学习后显示' }}</small></article>
    </section>

    <section class="dashboard-grid">
      <article class="panel trend-panel"><div class="panel__heading"><div><p class="eyebrow">学习趋势</p><h2>本周 · 周一至周日</h2></div><CalendarDays :size="22" /></div><div class="bar-chart" aria-label="本周每日学习时长柱状图"><div v-for="(bar, index) in bars" :key="bar.date" class="bar-chart__item"><i :style="{ height: `${bar.height}%` }" :title="`${bar.date}：${Math.round(bar.seconds / 60)} 分钟`"></i><span>{{ ['一','二','三','四','五','六','日'][index] }}</span></div></div></article>

      <article class="panel course-share"><div class="panel__heading"><div><p class="eyebrow">课程分布</p><h2>当前周期占比</h2></div></div><div class="donut" :style="donutStyle" aria-label="课程学习时长占比"><span><DurationText :minutes="totalMinutes" compact /><small>共计</small></span></div><ul class="legend-list"><li v-for="course in courseRows" :key="course.id"><i :style="{ background: course.color }"></i><span>{{ course.name }}</span><DurationText :minutes="course.minutes" compact /></li><li v-if="!courseRows.length" class="empty-legend">暂无学习数据</li></ul></article>
    </section>

    <section class="panel heatmap-panel"><div class="panel__heading"><div><p class="eyebrow">学习热力图</p><h2>最近 12 周</h2></div><span class="muted">颜色越深，投入越多</span></div><div class="heatmap" aria-label="最近十二周学习热力图"><i v-for="item in heatmap" :key="item.date" :class="`level-${item.level}`" :title="`${item.date}：${item.minutes} 分钟`"></i></div><div class="heatmap-legend"><span>少</span><i v-for="level in 5" :key="level" :class="`level-${level - 1}`"></i><span>多</span></div></section>
  </div>
</template>

<style scoped>
.statistics-error { color:#9a5648;font-size:16px; }.empty-legend { grid-template-columns:1fr!important;color:#7f8d6c;font-size:17px!important; }.donut { transition:background .2s ease; }
</style>
