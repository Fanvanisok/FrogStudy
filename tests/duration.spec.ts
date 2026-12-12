import { createApp, nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import DurationText from '@/components/DurationText.vue'

describe('DurationText', () => {
  it('formats hours and minutes', async () => {
    const host = document.createElement('div')
    const app = createApp(DurationText, { minutes: 230 })
    app.mount(host)
    await nextTick()
    expect(host.textContent).toBe('3 h 50 min')
    app.unmount()
  })
})
