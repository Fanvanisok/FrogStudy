import { createApp, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TimerView from '@/views/TimerView.vue'
import { useCoursesStore } from '@/stores/courses'
import { useTimerStore } from '@/stores/timer'

afterEach(() => vi.useRealTimers())

async function flushAsync() {
  for (let index = 0; index < 6; index += 1) await Promise.resolve()
  await nextTick()
}

describe('TimerView stage-one interaction', () => {
  it('derives the display from timestamps while running', async () => {
    vi.useFakeTimers()
    localStorage.clear()
    vi.setSystemTime(new Date('2026-12-11T08:00:00+08:00'))
    const host = document.createElement('div')
    const app = createApp(TimerView)
    const pinia = createPinia()
    await useCoursesStore(pinia).load()
    await useTimerStore(pinia).initialize()
    app.use(pinia).mount(host)
    await flushAsync()

    ;(host.querySelector('button[aria-label="开始"]') as HTMLButtonElement).click()
    await flushAsync()
    vi.advanceTimersByTime(1100)
    await nextTick()

    expect(host.querySelector('.timer-digits')?.textContent).toBe('00:00:01')
    ;(host.querySelector('button[aria-label="暂停"]') as HTMLButtonElement).click()
    await flushAsync()
    expect(host.textContent).toContain('计时已暂停')
    expect(host.textContent).toContain('高等数学')
    app.unmount()
  })
})
