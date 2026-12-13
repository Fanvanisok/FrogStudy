<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ minutes: number; compact?: boolean }>()
const formatted = computed(() => {
  const hours = Math.floor(props.minutes / 60)
  const minutes = props.minutes % 60
  if (!hours) return `${minutes} 分钟`
  if (!minutes) return `${hours} 小时`
  return props.compact ? `${hours}小时 ${minutes}分` : `${hours} 小时 ${minutes} 分钟`
})
</script>

<template><span>{{ formatted }}</span></template>
