<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail } from '@lucide/vue'
import BrandLogo from '@/components/BrandLogo.vue'
import FrogMascot from '@/components/FrogMascot.vue'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const mode = ref<'signin' | 'signup'>('signin')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const message = ref('')
const localError = ref('')
const title = computed(() => (mode.value === 'signin' ? '欢迎回来' : '创建学习账号'))

async function submit() {
  localError.value = ''
  message.value = ''
  if (!auth.authConfigured) {
    localError.value = '当前为本地预览模式，请先配置 Supabase 环境变量。'
    return
  }
  if (!email.value.trim() || password.value.length < 8) {
    localError.value = '请输入有效邮箱，密码至少 8 位。'
    return
  }
  try {
    if (mode.value === 'signin') {
      await auth.signIn(email.value.trim(), password.value)
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/timer'
      await router.replace(redirect)
    } else {
      const data = await auth.signUp(email.value.trim(), password.value)
      message.value = data.session ? '注册成功，正在进入应用。' : '确认邮件已发送，请查收后登录。'
      if (data.session) await router.replace('/timer')
    }
  } catch {
    localError.value = auth.errorMessage
  }
}

async function sendReset() {
  localError.value = ''
  if (!email.value.trim()) {
    localError.value = '请先填写注册邮箱。'
    return
  }
  try {
    await auth.resetPassword(email.value.trim())
    message.value = '密码重置邮件已发送。'
  } catch (error) {
    localError.value = error instanceof Error ? error.message : '发送失败，请稍后重试。'
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-visual">
      <BrandLogo />
      <div class="auth-visual__content">
        <FrogMascot />
        <p>认真记录每一段<br />真正投入的学习时光。</p>
      </div>
      <div class="auth-meadow" aria-hidden="true"></div>
    </section>

    <section class="auth-form-wrap">
      <RouterLink v-if="!auth.authConfigured" class="preview-back" to="/timer"><ArrowLeft :size="18" />返回本地预览</RouterLink>
      <form class="auth-card" @submit.prevent="submit">
        <p class="eyebrow">Frog Study Account</p>
        <h1>{{ title }}</h1>
        <p class="auth-card__intro">{{ mode === 'signin' ? '登录后在电脑和手机间同步学习记录。' : '使用邮箱创建你的云端学习档案。' }}</p>

        <div v-if="!auth.authConfigured" class="config-notice">尚未连接 Supabase，登录功能将在配置环境变量后启用。</div>

        <label class="auth-field">
          <span>邮箱</span>
          <div><Mail :size="19" /><input v-model="email" type="email" autocomplete="email" placeholder="you@example.com" required /></div>
        </label>
        <label class="auth-field">
          <span>密码</span>
          <div><LockKeyhole :size="19" /><input v-model="password" :type="showPassword ? 'text' : 'password'" :autocomplete="mode === 'signin' ? 'current-password' : 'new-password'" placeholder="至少 8 位" minlength="8" required /><button type="button" :aria-label="showPassword ? '隐藏密码' : '显示密码'" @click="showPassword = !showPassword"><component :is="showPassword ? EyeOff : Eye" :size="18" /></button></div>
        </label>

        <div class="auth-card__meta">
          <span>{{ mode === 'signup' ? '注册即表示仅将数据用于你的学习记录。' : '' }}</span>
          <button v-if="mode === 'signin'" type="button" @click="sendReset">忘记密码？</button>
        </div>

        <p v-if="localError" class="form-message form-message--error" role="alert">{{ localError }}</p>
        <p v-if="message" class="form-message form-message--success" role="status">{{ message }}</p>
        <button class="auth-submit" type="submit" :disabled="auth.loading">{{ auth.loading ? '请稍候…' : mode === 'signin' ? '登录' : '创建账号' }}</button>
        <p class="auth-switch">{{ mode === 'signin' ? '还没有账号？' : '已经有账号？' }}<button type="button" @click="mode = mode === 'signin' ? 'signup' : 'signin'">{{ mode === 'signin' ? '立即注册' : '返回登录' }}</button></p>
      </form>
    </section>
  </main>
</template>

<style scoped>
.auth-page { min-height: 100vh; display: grid; grid-template-columns: minmax(420px, .9fr) minmax(480px, 1.1fr); background: #fffdf7; }
.auth-visual { position: relative; min-height: 100vh; display: flex; flex-direction: column; overflow: hidden; padding: 42px 54px; background: linear-gradient(150deg, #f7f4d9, #f0f5d6); }
.auth-visual__content { z-index: 1; display: flex; flex-direction: column; align-items: center; margin: auto; text-align: center; }
.auth-visual__content p { color: #4a6032; font-size: 25px; font-weight: 800; line-height: 1.65; }
.auth-meadow { position: absolute; inset: auto -8% 0; height: 145px; background: radial-gradient(50% 100% at 20% 100%, #d9e99d 0 65%, transparent 66%), radial-gradient(55% 110% at 72% 100%, #e5efad 0 65%, transparent 66%); }
.auth-form-wrap { position: relative; display: grid; place-items: center; padding: 44px; }
.preview-back { position: absolute; top: 28px; right: 34px; display: inline-flex; align-items: center; gap: 7px; color: #839560; font-size: 13px; font-weight: 700; }
.auth-card { width: min(420px, 100%); }
.auth-card h1 { margin-bottom: 8px; color: #40562b; font-size: 36px; }
.auth-card__intro { margin-bottom: 28px; color: #81906b; line-height: 1.7; }
.config-notice { margin-bottom: 20px; padding: 13px 15px; border: 1px solid #e5dca8; border-radius: 13px; color: #756f4c; background: #fff9dc; font-size: 12px; line-height: 1.6; }
.auth-field { display: grid; gap: 8px; margin-bottom: 18px; color: #596c3f; font-size: 13px; font-weight: 750; }
.auth-field > div { height: 52px; display: flex; align-items: center; gap: 11px; padding: 0 14px; border: 1px solid rgba(88,108,60,.18); border-radius: 15px; background: #fffefa; transition: 150ms ease; }
.auth-field > div:focus-within { border-color: #9fb968; box-shadow: 0 0 0 4px rgba(169,190,112,.14); }
.auth-field input { min-width: 0; flex: 1; border: 0; outline: 0; color: #45582f; background: transparent; }
.auth-field button { display: grid; place-items: center; padding: 5px; border: 0; background: transparent; cursor: pointer; }
.auth-card__meta { min-height: 24px; display: flex; justify-content: space-between; gap: 12px; color: #a0a78f; font-size: 11px; }
.auth-card__meta button, .auth-switch button { padding: 0; border: 0; color: #829d46; background: transparent; font-weight: 750; cursor: pointer; }
.form-message { margin: 8px 0; padding: 10px 12px; border-radius: 11px; font-size: 12px; }
.form-message--error { color: #934f42; background: #fff0e8; }
.form-message--success { color: #4f6c35; background: #edf5d9; }
.auth-submit { width: 100%; height: 52px; margin-top: 10px; border: 0; border-radius: 16px; color: white; background: linear-gradient(135deg, #abc56c, #91ad51); font-weight: 800; cursor: pointer; box-shadow: 0 13px 26px rgba(139,166,79,.22); }
.auth-submit:disabled { opacity: .65; cursor: wait; }
.auth-switch { margin: 22px 0 0; color: #8c9779; font-size: 13px; text-align: center; }
.auth-switch button { margin-left: 6px; }
@media (max-width: 820px) { .auth-page { grid-template-columns: 1fr; } .auth-visual { display: none; } .auth-form-wrap { min-height: 100vh; padding: 66px 24px 32px; } .preview-back { top: 22px; right: 22px; } }
</style>
