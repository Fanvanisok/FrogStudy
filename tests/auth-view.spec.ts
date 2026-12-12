import { createApp, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'
import AuthView from '@/views/AuthView.vue'

describe('AuthView', () => {
  it('explains how to enable auth when Supabase is not configured', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/auth', component: AuthView },
        { path: '/timer', component: { template: '<div>timer</div>' } },
      ],
    })
    router.push('/auth')
    await router.isReady()
    const host = document.createElement('div')
    const app = createApp(AuthView)
    app.use(createPinia()).use(router).mount(host)
    await nextTick()

    expect(host.textContent).toContain('尚未连接 Supabase')
    expect(host.querySelector('input[type="email"]')).not.toBeNull()
    expect(host.querySelector('input[type="password"]')).not.toBeNull()
    app.unmount()
  })
})
