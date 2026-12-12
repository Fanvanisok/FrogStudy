import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['brand/frog-study-logo.png', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/cute-aurora.ttf', 'fonts/maoken-zhuyuan.ttf'],
      manifest: {
        name: '蛙在学习 · Frog Study',
        short_name: '蛙在学习',
        description: '认真记录每一段真正投入的学习时光。',
        theme_color: '#a9be70',
        background_color: '#fff7e8',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/timer',
        scope: '/',
        lang: 'zh-CN',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2,ttf}'],
        maximumFileSizeToCacheInBytes: 7 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
