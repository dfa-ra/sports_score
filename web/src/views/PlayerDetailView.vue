<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import api from '../api/client'
import PlayerCardPanel from '../components/PlayerCardPanel.vue'
import { setPageMeta } from '../lib/pageMeta'
import { playerHeader } from '../lib/playerTitle'
import { useAuthStore } from '../stores/auth'
import AdminOnly from '../components/AdminOnly.vue'
import CopyChip from '../components/CopyChip.vue'
import NotFoundView from './NotFoundView.vue'

const auth = useAuthStore()
const route = useRoute()
const card = ref<any>(null)
const missing = ref(false)
const failed = ref(false)

async function load() {
  const id = String(route.params.id || '')
  missing.value = false
  failed.value = false
  card.value = null
  try {
    const { data } = await api.get(`/players/${id}/card`)
    if (String(route.params.id || '') !== id) return
    card.value = data
    const name = playerHeader(data).title
    const team = String(data.team?.name || '').trim()
    setPageMeta({
      title: name,
      description: team ? `Игрок Лиги ИТМО: ${name}, ${team}` : `Игрок Лиги ИТМО: ${name}`,
      path: `/players/${id}`,
    })
  } catch (error: any) {
    if (String(route.params.id || '') !== id) return
    const status = error?.response?.status
    if (status === 400 || status === 404) {
      card.value = null
      missing.value = true
      return
    }
    failed.value = true
  }
}

onMounted(load)
watch(() => route.params.id, load)
</script>

<template>
  <NotFoundView v-if="missing" heading="Игрок не найден" />
  <section v-else-if="failed" class="stack page">
    <strong>Игрок не загрузился</strong>
    <button class="btn secondary" type="button" @click="load">Повторить</button>
  </section>
  <section v-else-if="card" class="stack page">
    <PlayerCardPanel :card="card" />
    <AdminOnly v-if="auth.canManageLeague" title="Для админа">
      <CopyChip :value="String(card.id)" label="Скопировать id игрока" />
    </AdminOnly>
  </section>
  <section v-else class="stack page" aria-hidden="true">
    <div class="skel-hero">
      <span class="skel-avatar"></span>
      <span class="skel-who">
        <span class="skel-line wide"></span>
        <span class="skel-line"></span>
        <span class="skel-pill"></span>
      </span>
      <span class="skel-kpis">
        <span></span><span></span><span></span>
      </span>
    </div>
    <div class="skel-games">
      <span v-for="n in 3" :key="n" class="skel-row"></span>
    </div>
  </section>
</template>

<style scoped>
.page { gap: 0.75rem; }
.skel-hero {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 24px;
  align-items: center;
  padding: 28px 32px;
  border-radius: 22px;
  background: linear-gradient(125deg, #00205b 0%, #001433 100%);
}
.skel-avatar,
.skel-line,
.skel-pill,
.skel-kpis span,
.skel-row {
  display: block;
  background: linear-gradient(90deg, rgba(255,255,255,0.08), rgba(255,255,255,0.18), rgba(255,255,255,0.08));
  background-size: 200% 100%;
}
.skel-avatar {
  width: 108px;
  height: 108px;
  border-radius: 50%;
}
.skel-who { display: grid; gap: 10px; min-width: 0; }
.skel-line { height: 16px; width: 42%; border-radius: 999px; }
.skel-line.wide { height: 28px; width: 68%; }
.skel-pill { height: 32px; width: 180px; max-width: 100%; border-radius: 999px; }
.skel-kpis { display: grid; grid-template-columns: repeat(3, 96px); gap: 10px; }
.skel-kpis span { height: 68px; border-radius: 16px; }
.skel-games {
  display: grid;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 20px;
  overflow: hidden;
}
.skel-row {
  height: 72px;
  border-bottom: 1px solid var(--line);
  background: linear-gradient(90deg, #eef3f8, #f7fafc, #eef3f8);
  background-size: 200% 100%;
}
.skel-row:last-child { border-bottom: 0; }
@media (max-width: 720px) {
  .skel-hero {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 16px;
    padding: 20px 16px;
  }
  .skel-avatar { width: 76px; height: 76px; }
  .skel-kpis {
    grid-column: 1 / -1;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .skel-games {
    background: transparent;
    border: 0;
    gap: 10px;
  }
  .skel-row {
    height: 118px;
    border: 1px solid var(--line);
    border-radius: 16px;
  }
}
</style>
