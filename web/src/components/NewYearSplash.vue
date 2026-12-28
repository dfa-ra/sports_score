<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import NewYearGarland from './NewYearGarland.vue'
import { newYearCopy } from '../lib/newYear'

const emit = defineEmits<{ close: [] }>()
const router = useRouter()
const copy = computed(() => newYearCopy())

function close() {
  emit('close')
}

async function openRecap() {
  emit('close')
  await router.push('/recap/2026')
}
</script>

<template>
  <div class="splash" role="dialog" aria-modal="true" aria-labelledby="ny-splash-title">
    <NewYearGarland />
    <button class="x" type="button" aria-label="Закрыть" @click="close">✕</button>
    <div class="body">
      <img class="mark" src="/brand/logo-mark.png" alt="" />
      <h1 id="ny-splash-title">{{ copy.splashTitle }}</h1>
      <p>Лига ИТМО · 2027</p>
      <button class="primary" type="button" @click="openRecap">Смотреть итоги 2026 →</button>
      <button class="secondary" type="button" @click="close">Перейти на сайт</button>
    </div>
  </div>
</template>

<style scoped>
.splash {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  grid-template-rows: auto 1fr;
  background: #00205b;
  color: #fff;
  overflow: hidden;
}
.x {
  position: absolute;
  top: 40px;
  right: 16px;
  z-index: 2;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font-size: 1.1rem;
  cursor: pointer;
}
.body {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 0.85rem;
  padding: 1.5rem 1.2rem 2.4rem;
  text-align: center;
}
.mark {
  width: 108px;
  height: 108px;
  object-fit: contain;
  filter: drop-shadow(0 0 18px rgba(82, 196, 247, 0.85)) drop-shadow(0 0 36px rgba(174, 228, 255, 0.45));
}
h1 {
  margin: 0.4rem 0 0;
  font-family: var(--font-display);
  font-size: clamp(1.7rem, 6vw, 2.6rem);
  letter-spacing: 0.04em;
  color: #fff;
}
p {
  margin: 0 0 0.6rem;
  color: #aee4ff;
  font-weight: 700;
}
.primary,
.secondary {
  min-width: min(280px, 100%);
  height: 46px;
  border-radius: 999px;
  font-family: var(--font-display);
  font-weight: 700;
  cursor: pointer;
}
.primary {
  border: 0;
  background: #52c4f7;
  color: #00205b;
}
.secondary {
  border: 1px solid rgba(174, 228, 255, 0.45);
  background: transparent;
  color: #e8f6ff;
}
</style>
