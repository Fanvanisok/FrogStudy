import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '@/services/supabase'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const loading = ref(false)
  const initialized = ref(false)
  const errorMessage = ref('')
  const user = computed<User | null>(() => session.value?.user ?? null)
  const authConfigured = isSupabaseConfigured

  async function initialize() {
    if (initialized.value) return
    if (!supabase) {
      initialized.value = true
      return
    }

    const { data, error } = await supabase.auth.getSession()
    if (error) errorMessage.value = error.message
    session.value = data.session
    supabase.auth.onAuthStateChange((_event, nextSession) => {
      session.value = nextSession
    })
    initialized.value = true
  }

  async function signIn(email: string, password: string) {
    if (!supabase) throw new Error('Supabase 尚未配置。')
    loading.value = true
    errorMessage.value = ''
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      session.value = data.session
      return data
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : '登录失败，请稍后重试。'
      throw error
    } finally {
      loading.value = false
    }
  }

  async function signUp(email: string, password: string) {
    if (!supabase) throw new Error('Supabase 尚未配置。')
    loading.value = true
    errorMessage.value = ''
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth` },
      })
      if (error) throw error
      return data
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : '注册失败，请稍后重试。'
      throw error
    } finally {
      loading.value = false
    }
  }

  async function resetPassword(email: string) {
    if (!supabase) throw new Error('Supabase 尚未配置。')
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth`,
    })
    if (error) throw error
  }

  async function signOut() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    session.value = null
  }

  return { session, user, loading, initialized, errorMessage, authConfigured, initialize, signIn, signUp, resetPassword, signOut }
})
