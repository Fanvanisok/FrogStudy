<script setup lang="ts">
import { computed } from 'vue'

type MascotState = 'idle' | 'running' | 'paused' | 'completed'
const props = withDefaults(defineProps<{ size?: 'small' | 'medium' | 'large'; state?: MascotState }>(), { size: 'large', state: 'idle' })
const imageByState: Record<MascotState, string> = {
  idle: '/mascot/3d/frog-idle.png',
  running: '/mascot/3d/frog-focus.png',
  paused: '/mascot/3d/frog-paused.png',
  completed: '/mascot/3d/frog-completed.png',
}
const labelByState: Record<MascotState, string> = {
  idle: '准备学习的三维小青蛙',
  running: '抱着书专注学习的三维小青蛙',
  paused: '闭眼休息的三维小青蛙',
  completed: '开心庆祝完成学习的三维小青蛙',
}
const imageUrl = computed(() => imageByState[props.state])
</script>

<template>
  <div class="mascot-frame" :class="[`mascot-frame--${size}`, `mascot-frame--${state}`]" role="img" :aria-label="labelByState[state]">
    <Transition name="mascot-swap" mode="out-in"><img :key="state" :src="imageUrl" alt="" /></Transition>
  </div>
</template>

<style scoped>
.mascot-frame {
  --frame-width: 520px;
  --frame-height: 420px;
  position: relative;
  width: var(--frame-width);
  max-width: 100%;
  height: var(--frame-height);
  overflow: hidden;
  flex: 0 0 auto;
}

.mascot-frame img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center;
  filter: drop-shadow(0 12px 16px rgba(80, 103, 43, .12));
  pointer-events: none;
  user-select: none;
}

.mascot-frame--running img { animation: focus-breathe 2.8s ease-in-out infinite; }
.mascot-frame--completed img { animation: happy-hop .7s ease-out; }
.mascot-swap-enter-active,.mascot-swap-leave-active { transition: opacity .2s ease, transform .2s ease; }
.mascot-swap-enter-from,.mascot-swap-leave-to { opacity: 0; transform: translateY(5px) scale(.97); }
@keyframes focus-breathe { 50% { transform: translateY(-3px) scale(1.012); } }
@keyframes happy-hop { 45% { transform: translateY(-8px) scale(1.025); } }

.mascot-frame--medium {
  --frame-width: 190px;
  --frame-height: 155px;
}

.mascot-frame--small {
  --frame-width: 96px;
  --frame-height: 82px;
}

@media (max-width: 767px) {
  .mascot-frame--large {
    --frame-width: 420px;
    --frame-height: 344px;
  }
}
</style>
