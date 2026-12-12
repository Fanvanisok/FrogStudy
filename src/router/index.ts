import { createRouter, createWebHistory } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/auth', name: 'auth', component: () => import('@/views/AuthView.vue'), meta: { title: '登录' } },
    {
      path: '/',
      component: AppShell,
      children: [
        { path: '', redirect: '/timer' },
        { path: 'timer', name: 'timer', component: () => import('@/views/TimerView.vue'), meta: { title: '专注计时', requiresAuth: true } },
        { path: 'statistics', name: 'statistics', component: () => import('@/views/StatisticsView.vue'), meta: { title: '学习统计', requiresAuth: true } },
        { path: 'records', name: 'records', component: () => import('@/views/RecordsView.vue'), meta: { title: '学习记录', requiresAuth: true } },
        { path: 'calendar', name: 'calendar', component: () => import('@/views/CalendarView.vue'), meta: { title: '学习日历', requiresAuth: true } },
        { path: 'courses', name: 'courses', component: () => import('@/views/CoursesView.vue'), meta: { title: '课程管理', requiresAuth: true } },
      ],
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.initialized) await auth.initialize()
  if (to.meta.requiresAuth && auth.authConfigured && !auth.session) {
    return { name: 'auth', query: { redirect: to.fullPath } }
  }
  if (to.name === 'auth' && auth.session) return { name: 'timer' }
})

router.afterEach((to) => {
  document.title = `${String(to.meta.title ?? '蛙在学习')} · Frog Study`
})

export default router
