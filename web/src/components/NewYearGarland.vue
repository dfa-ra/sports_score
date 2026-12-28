<script setup lang="ts">
const bulbs = Array.from({ length: 29 }, (_, index) => index)
const colors = ['#ffd166', '#52c4f7', '#e8f6ff']
</script>

<template>
  <div class="garland" aria-hidden="true">
    <svg class="wire" viewBox="0 0 1200 28" preserveAspectRatio="none">
      <path d="M0 6 C 80 22, 160 22, 240 6 S 400 22, 480 6 S 640 22, 720 6 S 880 22, 960 6 S 1120 22, 1200 6" />
    </svg>
    <span
      v-for="index in bulbs"
      :key="index"
      class="bulb"
      :class="{ extra: index >= 11 }"
      :style="{
        '--i': String(index),
        background: colors[index % colors.length],
        animationDelay: `${(index % 7) * 0.28}s`,
        animationDuration: `${2.5 + (index % 4) * 0.4}s`,
      }"
    />
  </div>
</template>

<style scoped>
.garland {
  position: relative;
  z-index: 10;
  height: 27px;
  overflow: hidden;
  pointer-events: none;
  background: #00205b;
}
.wire {
  display: block;
  width: 100%;
  height: 27px;
}
.wire path {
  fill: none;
  stroke: rgba(232, 246, 255, 0.45);
  stroke-width: 1.4;
}
.bulb {
  position: absolute;
  top: 12px;
  left: calc((var(--i) + 0.5) / 29 * 100%);
  width: 8px;
  height: 11px;
  margin-left: -4px;
  border-radius: 40% 40% 46% 46%;
  box-shadow: 0 0 8px currentColor;
  animation-name: blink;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
.bulb:nth-child(3n) { color: #ffd166; }
.bulb:nth-child(3n + 1) { color: #52c4f7; }
.bulb:nth-child(3n + 2) { color: #e8f6ff; }
@keyframes blink {
  0%, 100% { opacity: 0.45; transform: translateY(0); }
  50% { opacity: 1; transform: translateY(1px); }
}
@media (max-width: 640px) {
  .garland { height: 26px; }
  .bulb.extra { display: none; }
  .bulb {
    left: calc((var(--i) + 0.5) / 11 * 100%);
    width: 7px;
    height: 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bulb { animation: none; opacity: 0.95; }
}
</style>
