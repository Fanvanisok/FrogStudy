<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { BarChart3, Bell, BookOpen, CalendarDays, Clock3, Layers3, Settings } from '@lucide/vue'
import BrandLogo from './BrandLogo.vue'
import { useSyncStore } from '@/stores/sync'

const sync = useSyncStore()
const syncLabel = computed(() => ({ synced: '已同步', syncing: '正在同步', offline: '网络异常 · 等待同步', error: '同步失败 · 点击重试' })[sync.state])

const navigation = [
  { to: '/timer', label: '专注计时', shortLabel: '计时', icon: Clock3 },
  { to: '/statistics', label: '学习统计', shortLabel: '统计', icon: BarChart3 },
  { to: '/records', label: '学习记录', shortLabel: '记录', icon: Layers3 },
  { to: '/calendar', label: '学习日历', shortLabel: '日历', icon: CalendarDays },
  { to: '/courses', label: '课程管理', shortLabel: '课程', icon: BookOpen },
]

onMounted(() => sync.start())
onBeforeUnmount(() => sync.stop())
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar" aria-label="主导航">
      <div class="sidebar__logo"><BrandLogo /></div>
      <nav class="sidebar__nav">
        <RouterLink v-for="item in navigation" :key="item.to" :to="item.to" class="nav-link">
          <component :is="item.icon" :size="20" :stroke-width="1.9" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>
      <div class="sidebar__meadow" aria-hidden="true">
        <i></i><i></i><i></i>
      </div>
    </aside>

    <section class="workspace">
      <header class="topbar">
        <div class="mobile-brand"><BrandLogo /></div>
        <div class="topbar__actions">
          <button class="sync-status" :class="`sync-status--${sync.state}`" type="button" @click="sync.syncNow">{{ syncLabel }}<span v-if="sync.pendingCount"> · {{ sync.pendingCount }}</span></button>
          <button class="icon-button" type="button" aria-label="通知"><Bell :size="21" /></button>
          <button class="icon-button" type="button" aria-label="设置"><Settings :size="21" /></button>
          <button class="avatar" type="button" aria-label="个人账户">蛙</button>
        </div>
      </header>
      <main class="page-content">
        <RouterView v-slot="{ Component }">
          <Transition name="page" mode="out-in"><component :is="Component" /></Transition>
        </RouterView>
      </main>
    </section>

    <nav class="bottom-nav" aria-label="手机端主导航">
      <RouterLink v-for="item in navigation" :key="item.to" :to="item.to" class="bottom-nav__link">
        <component :is="item.icon" :size="21" :stroke-width="1.9" />
        <span>{{ item.shortLabel }}</span>
      </RouterLink>
    </nav>
  </div>
</template>
