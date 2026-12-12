import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('PWA source configuration', () => {
  it('declares install metadata and required icon assets', async () => {
    const config = await readFile(join(process.cwd(), 'vite.config.ts'), 'utf8')
    expect(config).toContain("display: 'standalone'")
    expect(config).toContain("start_url: '/timer'")
    expect(config).toContain("theme_color: '#a9be70'")
    await access(join(process.cwd(), 'public/icons/icon-192.png'))
    await access(join(process.cwd(), 'public/icons/icon-512.png'))
    await access(join(process.cwd(), 'public/mascot/3d/frog-focus.png'))
    await access(join(process.cwd(), 'public/mascot/3d/frog-paused.png'))
    await access(join(process.cwd(), 'public/mascot/3d/frog-completed.png'))
    await access(join(process.cwd(), 'public/fonts/cute-aurora.ttf'))
    await access(join(process.cwd(), 'public/fonts/maoken-zhuyuan.ttf'))
  })
})
