<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

type MascotState = 'idle' | 'running' | 'paused' | 'completed'
type PetZone = 'head' | 'belly' | 'left-cheek' | 'right-cheek'
type FeedbackTone = 'encourage' | 'angry' | 'gentle' | 'happy'
const props = withDefaults(defineProps<{ size?: 'small' | 'medium' | 'large'; state?: MascotState; interactive?: boolean; feedback?: string; feedbackTone?: FeedbackTone }>(), { size: 'large', state: 'idle', interactive: false, feedback: '', feedbackTone: 'encourage' })
const emit = defineEmits<{ pet: [zone: PetZone] }>()
const reactionZone = ref<PetZone | null>(null)
const petting = ref(false)
let reactionTimer: number | undefined
let lastPetAt = 0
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

function react(zone: PetZone) {
  if (!props.interactive) return
  const now = Date.now()
  if (now - lastPetAt < 420) return
  lastPetAt = now
  reactionZone.value = zone
  window.clearTimeout(reactionTimer)
  reactionTimer = window.setTimeout(() => { reactionZone.value = null }, 680)
  emit('pet', zone)
}
function startPet(zone: PetZone) {
  petting.value = true
  react(zone)
}
function continuePet(zone: PetZone) {
  if (petting.value) react(zone)
}
function stopPetting() { petting.value = false }
onMounted(() => window.addEventListener('pointerup', stopPetting))
onBeforeUnmount(() => {
  window.removeEventListener('pointerup', stopPetting)
  window.clearTimeout(reactionTimer)
})
</script>

<template>
  <div class="mascot-frame" :class="[`mascot-frame--${size}`, `mascot-frame--${state}`, { 'mascot-frame--interactive': interactive, 'mascot-frame--reacting': reactionZone }]" :data-reaction="reactionZone" :data-tone="feedbackTone" role="group" :aria-label="labelByState[state]">
    <Transition name="frog-talk"><div v-if="feedback" class="frog-feedback" role="status" aria-live="polite">{{ feedback }}</div></Transition>
    <Transition name="mascot-swap" mode="out-in"><img :key="state" :src="imageUrl" alt="" /></Transition>
    <template v-if="interactive && size === 'large'">
      <button class="pet-zone pet-zone--head" type="button" aria-label="摸摸青蛙的脑袋" @pointerdown.prevent="startPet('head')" @pointermove="continuePet('head')" @click="react('head')"></button>
      <button class="pet-zone pet-zone--belly" type="button" aria-label="摸摸青蛙的肚子" @pointerdown.prevent="startPet('belly')" @pointermove="continuePet('belly')" @click="react('belly')"></button>
      <button class="pet-zone pet-zone--left-cheek" type="button" aria-label="摸摸青蛙的左脸颊" @pointerdown.prevent="startPet('left-cheek')" @pointermove="continuePet('left-cheek')" @click="react('left-cheek')"></button>
      <button class="pet-zone pet-zone--right-cheek" type="button" aria-label="摸摸青蛙的右脸颊" @pointerdown.prevent="startPet('right-cheek')" @pointermove="continuePet('right-cheek')" @click="react('right-cheek')"></button>
      <span class="pet-reaction" aria-hidden="true">{{ feedbackTone === 'angry' ? '💢' : feedbackTone === 'happy' ? '✨' : '♡' }}</span>
      <span class="pet-hint">可以摸摸我的脑袋和肚子</span>
    </template>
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

.frog-feedback {
  position: absolute;
  z-index: 5;
  top: 5px;
  left: 50%;
  width: max-content;
  max-width: min(360px, 84%);
  padding: 12px 17px;
  border: 2px solid #20241d;
  border-radius: 18px 18px 18px 6px;
  color: #11130f;
  background: #fff;
  box-shadow: 5px 6px 0 rgba(28, 32, 24, .16), 0 14px 30px rgba(45, 51, 38, .12);
  font-size: 16px;
  font-weight: 800;
  line-height: 1.45;
  text-align: center;
  text-shadow: 0 1px 0 rgba(0, 0, 0, .16);
  -webkit-text-stroke: .18px #11130f;
  transform: translateX(-50%);
  pointer-events: none;
}
.frog-feedback::after { content:"";position:absolute;left:20%;bottom:-8px;width:14px;height:14px;border-right:2px solid #20241d;border-bottom:2px solid #20241d;background:#fff;transform:rotate(45deg) }
.mascot-frame[data-tone="angry"] .frog-feedback,.mascot-frame[data-tone="happy"] .frog-feedback,.mascot-frame[data-tone="gentle"] .frog-feedback { color:#11130f;background:#fff;border-color:#20241d }
.pet-zone { position:absolute;z-index:3;padding:0;border:0;border-radius:50%;background:transparent;cursor:grab;touch-action:none }
.pet-zone:active { cursor:grabbing }
.pet-zone:focus-visible { outline:3px solid rgba(153,184,90,.48);outline-offset:2px;background:rgba(196,224,121,.08) }
.pet-zone--head { left:32%;top:17%;width:36%;height:27% }
.pet-zone--belly { left:36%;top:49%;width:28%;height:29% }
.pet-zone--left-cheek { left:23%;top:37%;width:18%;height:20% }
.pet-zone--right-cheek { right:23%;top:37%;width:18%;height:20% }
.pet-reaction { position:absolute;z-index:6;top:25%;right:19%;font-size:34px;opacity:0;transform:translateY(8px) scale(.6);pointer-events:none }
.mascot-frame--reacting .pet-reaction { animation:pet-pop .68s ease-out }
.pet-hint { position:absolute;z-index:2;left:50%;bottom:5px;padding:6px 12px;border-radius:999px;color:#829367;background:rgba(255,253,244,.78);font-size:12px;font-weight:700;opacity:0;transform:translateX(-50%) translateY(4px);transition:.18s ease;white-space:nowrap;pointer-events:none }
.mascot-frame--interactive:hover .pet-hint { opacity:1;transform:translateX(-50%) }
.mascot-frame--reacting img { animation:pet-wiggle .68s ease-out!important }
.mascot-frame--reacting[data-tone="angry"] img { animation:angry-shake .48s ease-out!important;filter:drop-shadow(0 12px 16px rgba(155,76,48,.18)) }
.frog-talk-enter-active,.frog-talk-leave-active { transition:opacity .2s ease,transform .2s ease }
.frog-talk-enter-from,.frog-talk-leave-to { opacity:0;transform:translateX(-50%) translateY(6px) scale(.96) }

.mascot-frame--running img { animation: focus-breathe 2.8s ease-in-out infinite; }
.mascot-frame--completed img { animation: happy-hop .7s ease-out; }
.mascot-swap-enter-active,.mascot-swap-leave-active { transition: opacity .2s ease, transform .2s ease; }
.mascot-swap-enter-from,.mascot-swap-leave-to { opacity: 0; transform: translateY(5px) scale(.97); }
@keyframes focus-breathe { 50% { transform: translateY(-3px) scale(1.012); } }
@keyframes happy-hop { 45% { transform: translateY(-8px) scale(1.025); } }
@keyframes pet-wiggle { 28%{transform:rotate(-2deg) translateY(-4px) scale(1.02)} 58%{transform:rotate(2deg) translateY(-2px) scale(1.025)} }
@keyframes angry-shake { 20%,60%{transform:translateX(-7px) rotate(-1deg)} 40%,80%{transform:translateX(7px) rotate(1deg)} }
@keyframes pet-pop { 35%{opacity:1;transform:translateY(-5px) scale(1.15)} 75%{opacity:1;transform:translateY(-13px) scale(1)} }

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
