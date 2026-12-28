<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

const COLORS = ['#ffd166', '#52c4f7', '#f0f9ff', '#ffd166', '#67e8f9'] as const

const props = withDefaults(defineProps<{
  even?: boolean
  inline?: boolean
  navy?: boolean
}>(), {
  even: false,
  inline: false,
  navy: false,
})

const root = ref<HTMLElement | null>(null)
const width = ref(1200)
let observer: ResizeObserver | null = null

const count = computed(() => Math.max(7, Math.round(width.value / 56)))
const seg = computed(() => width.value / count.value)

type Bulb = {
  i: number
  xm: number
  ctrlY: number
  wireY: number
  bulbCy: number
  color: string
}

const bulbs = computed<Bulb[]>(() => {
  const n = count.value
  const s = seg.value
  return Array.from({ length: n }, (_, i) => {
    const x1 = i * s
    const x2 = (i + 1) * s
    const xm = (x1 + x2) / 2
    const ctrlY = props.even ? 18 : 18 + (i % 2) * 3
    const wireY = 0.5 * (3 + ctrlY)
    return {
      i,
      xm,
      ctrlY,
      wireY,
      bulbCy: wireY + 5.8,
      color: COLORS[i % COLORS.length],
    }
  })
})

const wirePath = computed(() => {
  const s = seg.value
  let d = 'M 0 3'
  for (const bulb of bulbs.value) {
    d += ` Q ${bulb.xm} ${bulb.ctrlY} ${(bulb.i + 1) * s} 3`
  }
  return d
})

function syncWidth() {
  const next = root.value?.clientWidth
  if (next && next > 0) width.value = next
}

onMounted(() => {
  syncWidth()
  if (typeof ResizeObserver === 'undefined' || !root.value) return
  observer = new ResizeObserver(() => syncWidth())
  observer.observe(root.value)
})

onUnmounted(() => {
  observer?.disconnect()
})
</script>

<template>
  <div ref="root" class="garland" :class="{ inline, navy }" aria-hidden="true">
    <svg class="wire" :viewBox="`0 0 ${width} 32`">
      <path class="cord" :d="wirePath" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" />
      <g v-for="bulb in bulbs" :key="bulb.i" class="lamp" :style="{
        animationDelay: `${(bulb.i % 7) * 0.28}s`,
        animationDuration: `${2.5 + (bulb.i % 4) * 0.5}s`,
      }">
        <circle :cx="bulb.xm" :cy="bulb.bulbCy" r="10.5" :fill="bulb.color" opacity="0.22" />
        <rect
          :x="bulb.xm - 2.1"
          :y="bulb.wireY - 0.8"
          width="4.2"
          height="3.6"
          rx="1"
          fill="#233d72"
          stroke="rgba(255,255,255,0.35)"
          stroke-width="0.5"
        />
        <circle
          class="glass-bulb"
          :cx="bulb.xm"
          :cy="bulb.bulbCy"
          r="4.2"
          :fill="bulb.color"
          stroke="rgba(0,32,91,0.28)"
          stroke-width="0.55"
        />
        <circle :cx="bulb.xm - 1.3" :cy="bulb.bulbCy - 1.3" r="1.4" fill="#ffffff" opacity="0.9" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.garland {
  position: relative;
  z-index: 12;
  box-sizing: border-box;
  height: 36px;
  margin-top: 0;
  margin-bottom: 0;
  padding-top: 4px;
  overflow: hidden;
  pointer-events: none;
  background: transparent;
}
.garland.navy {
  background: var(--navy);
}
.garland.inline {
  z-index: 1;
  height: 32px;
  margin: 0;
  padding-top: 0;
  background: transparent;
}
.wire {
  display: block;
  width: 100%;
  height: 32px;
}
.wire path {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.glass-bulb {
  filter: drop-shadow(0 1px 1.6px rgba(0, 32, 91, 0.35));
}
.lamp {
  animation-name: blink;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
  transform-box: fill-box;
  transform-origin: center;
}
@keyframes blink {
  0%, 100% { opacity: 0.55; }
  50% { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .lamp { animation: none; opacity: 0.95; }
}
</style>
