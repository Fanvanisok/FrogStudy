import { createApp, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'
import AppShell from '@/components/AppShell.vue'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', redirect: '/timer' },
      { path: '/timer', component: { template: '<div>计时页</div>' } },
      { path: '/statistics', component: { template: '<div>统计页</div>' } },
      { path: '/records', component: { template: '<div>记录页</div>' } },
      { path: '/calendar', component: { template: '<div>日历页</div>' } },
      { path: '/courses', component: { template: '<div>课程页</div>' } },
    ],
  })
}

describe('AppShell navigation', () => {
  it('renders all five core destinations in desktop and mobile navigation', async () => {
    const router = makeRouter()
    router.push('/timer')
    await router.isReady()
    const host = document.createElement('div')
    const app = createApp(AppShell)
    app.use(createPinia()).use(router).mount(host)
    await nextTick()

    const links = [...host.querySelectorAll('a')]
    expect(links.filter((link) => link.getAttribute('href') === '/timer')).toHaveLength(2)
    expect(host.textContent).toContain('专注计时')
    expect(host.textContent).toContain('学习统计')
    expect(host.textContent).toContain('学习记录')
    expect(host.textContent).toContain('学习日历')
    expect(host.textContent).toContain('课程管理')
    app.unmount()
  })
})
