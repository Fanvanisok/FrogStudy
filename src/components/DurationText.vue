<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ minutes: number; compact?: boolean }>()
const formatted = computed(() => {
  const hours = Math.floor(props.minutes / 60)
  const minutes = props.minutes % 60
  if (!hours) return `${minutes} min`
  if (!minutes) return `${hours} h`
  return props.compact ? `${hours}h ${minutes}m` : `${hours} h ${minutes} min`
})
</script>

<template><span>{{ formatted }}</span></template>
