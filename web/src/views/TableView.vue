<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { bindActiveTab } from '../lib/scrollActive'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import api from '../api/client'
import EmptyState from '../components/EmptyState.vue'
import MatchRow from '../components/MatchRow.vue'
import PlayerSearch from '../components/PlayerSearch.vue'
import StandingForm from '../components/StandingForm.vue'
import StandingTable from '../components/StandingTable.vue'
import QualifyLegend from '../components/QualifyLegend.vue'
import { stageMap, type QualifyMark } from '../lib/qualifyStages'
import PlayoffBracket from '../components/PlayoffBracket.vue'
import BrandMark from '../components/BrandMark.vue'
import StatPlayerCell from '../components/StatPlayerCell.vue'
import { parseStandings, standingGroupsHaveRows, type StandingGroup } from '../lib/standings'
import { setPageMeta } from '../lib/pageMeta'
import { civilYear } from '../lib/moscowTime'
import { matchInstant } from '../lib/match'
import { tableRouteQuery } from '../lib/tableQuery'
import { useTeamDirectory } from '../lib/useTeamDirectory'

type Tab = 'table' | 'playoff' | 'results' | 'scorers' | 'assists' | 'keepers' | 'players'
const TOP = 10

const route = useRoute()
const router = useRouter()
const teams = useTeamDirectory()
const tournaments = ref<any[]>([])
const tournamentId = ref('')
const standings = ref<StandingGroup[]>([])
const matches = ref<any[]>([])
const scorers = ref<any[]>([])
const assists = ref<any[]>([])
const keepers = ref<any[]>([])
const tournament = ref<any>(null)
const playoff = ref<any>(null)
const statsLoadedFor = ref('')
const loading = ref(true)
const bootstrapError = ref('')
const loadError = ref('')
const playoffError = ref(false)
const statsLoading = ref(false)
const statsError = ref('')
const expanded = ref({ scorers: false, assists: false, keepers: false })
let hydratedId = ''

const advancingPlaces = computed(() => {
  const raw = playoff.value?.advancingPlaces
  if (!Array.isArray(raw)) return []
  return raw.map((place: unknown) => Number(place)).filter((place) => Number.isFinite(place))
})

const qualifyMarks = computed<QualifyMark[]>(() => (Array.isArray(playoff.value?.qualifyMarks) ? playoff.value.qualifyMarks : []))
const qualifyByGroup = computed(() => stageMap(qualifyMarks.value))
const hasQualify = computed(() => qualifyMarks.value.length > 0)

const hasPlayoff = computed(() => {
  const picked = tournaments.value.find((item) => item.id === tournamentId.value)
  if (picked?.competitionStage === 'PLAYOFF') return true
  return (playoff.value?.rounds?.length ?? 0) > 0
})

const championMeta = computed(() => {
  const current = tournament.value
  if (!current) return ''
  const name = String(current.name || '').trim()
  const seasonLabel = String(current.seasonLabel || '').trim()
  const year = current.seasonYear
  const season = seasonLabel || (typeof year === 'number' && year > 0 ? `Сезон ${year}` : '')
  return [name, season].filter(Boolean).join(' · ')
})
const headingName = computed(() => {
  const picked = tournaments.value.find((item) => item.id === tournamentId.value)
  if (picked?.name) return picked.name
  if (!loading.value && tournament.value?.name) return tournament.value.name
  return ''
})

const tab = computed<Tab>(() => {
  const value = String(route.query.tab || 'table')
  if (value === 'playoff' && hasPlayoff.value) return 'playoff'
  if (value === 'results' || value === 'scorers' || value === 'assists' || value === 'keepers' || value === 'players') return value
  return 'table'
})

const tabBar = ref<HTMLElement | null>(null)
bindActiveTab(tabBar)
const ink = ref({ x: 0, y: 0, w: 0, slide: false })
let inkObserver: ResizeObserver | null = null

function placeInk(slide: boolean) {
  const bar = tabBar.value
  const btn = bar?.querySelector('button.on') as HTMLElement | null
  if (!bar || !btn) return
  ink.value = {
    x: btn.offsetLeft,
    y: btn.offsetTop + btn.offsetHeight - 3,
    w: btn.offsetWidth,
    slide: slide && ink.value.w > 0,
  }
}

const fullList = computed(() => String(route.query.list || '') === 'all')

function shown(rows: any[], key: keyof typeof expanded.value) {
  if (fullList.value || expanded.value[key]) return rows
  return rows.slice(0, TOP)
}

function topNote(rows: any[], key: keyof typeof expanded.value) {
  const visible = shown(rows, key)
  if (!rows.length || visible.length >= rows.length) return ''
  return `Топ-${visible.length} из ${rows.length}`
}

const season = computed(() => {
  const start = tournament.value?.startsOn || tournament.value?.startDate
  const year = civilYear(start)
  if (year == null) return ''
  return `${year}/${year + 1}`
})

const seasonChoice = computed(() => {
  const picked = tournaments.value.find((item) => item.id === tournamentId.value)
  if (!picked?.name) return ''
  return season.value && picked.id === tournamentId.value ? `${picked.name} · ${season.value}` : picked.name
})

const results = computed(() =>
  matches.value
    .filter((m) => m.tournamentId === tournamentId.value && (m.status === 'FINISHED' || m.status === 'CANCELLED'))
    .slice()
    .sort((a, b) => String(matchInstant(b) || '').localeCompare(String(matchInstant(a) || '')))
)

onMounted(async () => {
  await nextTick()
  placeInk(false)
  requestAnimationFrame(() => {
    if (ink.value.w > 0) ink.value = { ...ink.value, slide: true }
  })
  if (tabBar.value && typeof ResizeObserver !== 'undefined') {
    inkObserver = new ResizeObserver(() => placeInk(true))
    inkObserver.observe(tabBar.value)
  }
  await bootstrap()
})

async function bootstrap() {
  bootstrapError.value = ''
  loading.value = true
  const requested = String(route.query.tournament || '')
  try {
    const directory = teams.load().catch(() => undefined)
    const currentReq = requested
      ? Promise.resolve(null)
      : api.get('/tournaments/current').then((res) => res.data).catch(() => null)
    const bundleReq = requested ? loadTournamentBundle(requested) : Promise.resolve(null)
    const [{ data }, games, current, bundle] = await Promise.all([
      api.get('/tournaments', { params: { size: 50 } }),
      api.get('/matches', { params: { size: 100, sort: 'scheduledAt,desc' } }),
      currentReq,
      bundleReq,
      directory,
    ])
    tournaments.value = data.content ?? []
    matches.value = games.data.content ?? []
    const known = (id: string) => tournaments.value.some((item) => item.id === id)
    let nextId = ''
    if (requested && known(requested)) nextId = requested
    else if (current?.id && known(current.id)) nextId = current.id
    else if (tournaments.value[0]) nextId = tournaments.value[0].id
    const ready = Boolean(nextId && bundle && nextId === requested && !bundle.failed)
    if (ready && bundle) {
      applyBundle(nextId, bundle)
      hydratedId = nextId
    }
    if (!nextId) {
      await load()
      return
    }
    if (tournamentId.value === nextId) {
      if (hydratedId === nextId) {
        hydratedId = ''
        loading.value = false
        syncPlayoffTab(nextId, false, fullList.value)
      } else {
        await load()
      }
      return
    }
    tournamentId.value = nextId
  } catch {
    bootstrapError.value = 'Таблица не загрузилась.'
    loading.value = false
  }
}

function applyBundle(id: string, bundle: TournamentBundle) {
  tournament.value = bundle.tournament
  playoff.value = bundle.playoff
  playoffError.value = bundle.playoffFailed
  standings.value = parseStandings(bundle.standings)
  if (bundle.board) {
    scorers.value = bundle.board.scorers ?? []
    assists.value = bundle.board.assists ?? []
    keepers.value = bundle.board.goalkeepers ?? []
    statsLoadedFor.value = id
  }
  const name = bundle.tournament?.name || 'Таблица'
  setPageMeta({
    title: name,
    description: 'Лига ИТМО: турнирная таблица, результаты, бомбардиры и ассистенты',
    path: '/table',
  })
}

type TournamentBundle = {
  failed: boolean
  tournament: any
  standings: unknown
  playoff: any
  playoffFailed: boolean
  board: { scorers?: any[]; assists?: any[]; goalkeepers?: any[] } | null
}

async function loadTournamentBundle(id: string): Promise<TournamentBundle> {
  const [tournamentRes, standingsRes, playoffRes, boardRes] = await Promise.all([
    api.get(`/tournaments/${id}`).then((res) => ({ ok: true as const, data: res.data })).catch(() => ({ ok: false as const, data: null })),
    api.get(`/tournaments/${id}/standings`).then((res) => ({ ok: true as const, data: res.data })).catch(() => ({ ok: false as const, data: null })),
    api.get(`/tournaments/${id}/playoff`).then((res) => ({ data: res.data, failed: false })).catch(() => ({ data: null, failed: true })),
    api.get('/statistics/board', { params: { tournamentId: id, limit: 50 } }).then((res) => res.data).catch(() => null),
  ])
  return {
    failed: !tournamentRes.ok || !standingsRes.ok,
    tournament: tournamentRes.data,
    standings: standingsRes.data,
    playoff: playoffRes.data,
    playoffFailed: playoffRes.failed,
    board: boardRes,
  }
}

watch(tournamentId, (id) => {
  const requested = String(route.query.tab || '')
  const stagePlayoff = tournaments.value.find((item) => item.id === id)?.competitionStage === 'PLAYOFF'
  const rememberPlayoff = requested === 'playoff' && !stagePlayoff
  const listAll = fullList.value
  void (async () => {
    if (id && String(route.query.tournament || '') !== id) {
      await router.replace({
        query: tableRouteQuery({
          tournamentId: id,
          tab: rememberPlayoff ? 'table' : requested,
          keepPlayoff: stagePlayoff,
          listAll,
        }),
      })
    }
    if (hydratedId && hydratedId === id) {
      hydratedId = ''
      loading.value = false
      syncPlayoffTab(id, rememberPlayoff, listAll)
      return
    }
    await load({ rememberPlayoff, listAll })
  })()
})

watch(() => String(route.query.tournament || ''), (id) => {
  if (!id || id === tournamentId.value) return
  if (!tournaments.value.some((item) => item.id === id)) return
  tournamentId.value = id
})

watch(tab, async () => {
  await nextTick()
  placeInk(true)
})

onUnmounted(() => inkObserver?.disconnect())

function setTab(next: Tab, list?: 'all') {
  expanded.value = { scorers: false, assists: false, keepers: false }
  router.replace({
    query: tableRouteQuery({
      tournamentId: tournamentId.value,
      tab: next,
      keepPlayoff: next === 'playoff',
      listAll: list === 'all',
    }),
  })
  if (next === 'scorers' || next === 'assists' || next === 'keepers') {
    if (statsLoadedFor.value !== tournamentId.value) {
      statsLoading.value = true
      statsError.value = ''
    }
    void loadStats()
  }
}

async function loadStats() {
  if (!tournamentId.value || statsLoadedFor.value === tournamentId.value) {
    statsLoading.value = false
    return
  }
  const id = tournamentId.value
  statsLoading.value = true
  statsError.value = ''
  try {
    const { data } = await api.get('/statistics/board', { params: { tournamentId: id, limit: 50 } })
    if (tournamentId.value !== id) return
    scorers.value = data.scorers ?? []
    assists.value = data.assists ?? []
    keepers.value = data.goalkeepers ?? []
    statsLoadedFor.value = id
  } catch {
    if (tournamentId.value !== id) return
    scorers.value = []
    assists.value = []
    keepers.value = []
    statsError.value = 'Статистика не загрузилась.'
  } finally {
    if (tournamentId.value === id) statsLoading.value = false
  }
}

function retryStats() {
  statsLoadedFor.value = ''
  void loadStats()
}

function syncPlayoffTab(id: string, rememberPlayoff: boolean, listAll: boolean) {
  if (tournamentId.value !== id) return
  const queryTab = String(route.query.tab || '')
  if (queryTab === 'playoff' && !hasPlayoff.value) {
    void router.replace({
      query: tableRouteQuery({ tournamentId: id, tab: 'table', listAll }),
    })
    return
  }
  if (rememberPlayoff && hasPlayoff.value && queryTab !== 'playoff') {
    void router.replace({
      query: tableRouteQuery({ tournamentId: id, tab: 'playoff', keepPlayoff: true, listAll }),
    })
  }
}

async function load(options?: { rememberPlayoff?: boolean; listAll?: boolean }) {
  const rememberPlayoff = options?.rememberPlayoff ?? false
  const listAll = options?.listAll ?? fullList.value
  if (!tournamentId.value) {
    playoff.value = null
    loading.value = false
    return
  }
  loading.value = true
  loadError.value = ''
  tournament.value = null
  statsLoadedFor.value = ''
  playoff.value = null
  playoffError.value = false
  scorers.value = []
  assists.value = []
  keepers.value = []
  const id = tournamentId.value
  try {
    const [t, s, p] = await Promise.all([
      api.get(`/tournaments/${id}`),
      api.get(`/tournaments/${id}/standings`),
      api.get(`/tournaments/${id}/playoff`).then((res) => ({ data: res.data, failed: false })).catch(() => ({ data: null, failed: true })),
    ])
    if (tournamentId.value !== id) return
    tournament.value = t.data
    playoff.value = p.data
    playoffError.value = p.failed
    standings.value = parseStandings(s.data)
    const name = t.data?.name || 'Таблица'
    setPageMeta({
      title: name,
      description: 'Лига ИТМО: турнирная таблица, результаты, бомбардиры и ассистенты',
      path: '/table',
    })
    if (tab.value === 'scorers' || tab.value === 'assists' || tab.value === 'keepers') await loadStats()
  } catch {
    if (tournamentId.value !== id) return
    tournament.value = null
    playoff.value = null
    standings.value = []
    loadError.value = 'Таблица не загрузилась.'
  } finally {
    if (tournamentId.value === id) {
      loading.value = false
      syncPlayoffTab(id, rememberPlayoff, listAll)
    }
  }
}
</script>

<template>
  <section class="stack page">
    <div class="league">
      <BrandMark :size="56" rounded="tile" />
      <div>
        <h1>
          <RouterLink v-if="tournamentId && headingName" class="league-title" :to="`/tournaments/${tournamentId}`">{{ headingName }}</RouterLink>
          <template v-else>{{ loading ? 'Загрузка…' : 'Таблица' }}</template>
        </h1>
        <label class="field season">
            <select v-model="tournamentId" :title="seasonChoice">
            <option v-for="t in tournaments" :key="t.id" :value="t.id">
              {{ t.name }}{{ season && t.id === tournamentId ? ' · ' + season : '' }}
            </option>
          </select>
        </label>
      </div>
    </div>

    <div ref="tabBar" class="fs-tabs league-tabs">
      <button type="button" :class="{ on: tab === 'table' }" @click="setTab('table')">Таблица</button>
      <button v-if="hasPlayoff" type="button" :class="{ on: tab === 'playoff' }" @click="setTab('playoff')">Плей-офф</button>
      <button type="button" :class="{ on: tab === 'results' }" @click="setTab('results')">Результаты</button>
      <button type="button" :class="{ on: tab === 'scorers' }" @click="setTab('scorers')">Бомбардиры</button>
      <button type="button" :class="{ on: tab === 'assists' }" @click="setTab('assists')">Ассистенты</button>
      <button type="button" :class="{ on: tab === 'keepers' }" @click="setTab('keepers')">Вратари</button>
      <button type="button" :class="{ on: tab === 'players' }" @click="setTab('players')">Игроки</button>
      <span
        class="tab-ink"
        :class="{ slide: ink.slide, ready: ink.w > 0 }"
        :style="{ transform: `translate(${ink.x}px, ${ink.y}px)`, width: `${ink.w}px` }"
      />
    </div>

    <div v-if="bootstrapError" class="load-fail" role="alert">
      <strong>{{ bootstrapError }}</strong>
      <button class="btn secondary" type="button" @click="bootstrap">Повторить</button>
    </div>
    <div v-else :key="tab" class="tab-panel">
    <div v-if="loadError" class="load-fail" role="alert">
      <strong>{{ loadError }}</strong>
      <button class="btn secondary" type="button" @click="load()">Повторить</button>
    </div>
    <template v-if="loading">
      <div class="sheet-stack">
        <div class="sheet tab-skel" aria-hidden="true">
          <h2 class="group-title">Таблица</h2>
          <div class="board">
            <div class="line head">
              <span>#</span>
              <span class="team-label">Команда</span>
              <span>И</span>
              <span class="wide">В</span>
              <span class="wide">Н</span>
              <span class="wide">П</span>
              <span>Г</span>
              <span>О</span>
              <span class="form-col"><span>Форма</span></span>
            </div>
            <div v-for="n in 5" :key="n" class="line sk-row">
              <span class="sk-place"><i></i></span>
              <span class="sk-club">
                <i class="sk-logo"></i>
                <span class="sk-copy">
                  <span class="sk-bar"></span>
                  <span class="form-inline"><StandingForm pending /></span>
                </span>
              </span>
              <span></span>
              <span class="wide"></span>
              <span class="wide"></span>
              <span class="wide"></span>
              <span></span>
              <span></span>
              <span class="form-col"><StandingForm pending /></span>
            </div>
          </div>
        </div>
        <p class="tie-note">При равенстве очков сначала личные встречи, потом разница мячей</p>
      </div>
    </template>

    <template v-else-if="tab === 'table'">
      <EmptyState v-if="!standingGroupsHaveRows(standings)" title="Таблица пустая" text="Нет утверждённых команд или сыгранных матчей." />
      <div v-else class="sheet-stack">
        <div v-for="(table, i) in standings" :key="table.id || i" class="sheet">
          <h2 v-if="table.name" class="group-title">{{ table.name }}</h2>
          <StandingTable
            :rows="table.rows"
            :marked-places="hasQualify ? undefined : advancingPlaces"
            :place-stages="hasQualify ? (qualifyByGroup[table.id || ''] || {}) : undefined"
            :mutual-forfeit="table.mutualForfeit"
          />
        </div>
        <QualifyLegend v-if="hasQualify" :marks="qualifyMarks" />
        <p class="tie-note">При равенстве очков сначала личные встречи, потом разница мячей</p>
      </div>
    </template>

    <template v-else-if="tab === 'playoff'">
      <PlayoffBracket
        :tournament-id="tournamentId"
        :rounds="playoff?.rounds ?? []"
        :meta="championMeta"
        :loading="false"
        :error="playoffError"
        @retry="load()"
        @show-table="setTab('table')"
      />
    </template>

    <template v-else-if="tab === 'results'">
      <EmptyState v-if="!results.length" title="Сыгранных матчей ещё нет" />
      <div v-else class="sheet">
        <MatchRow
          v-for="m in results"
          :key="m.id"
          :match="m"
          :home-name="m.homeTeamName || teams.fullName(m.homeTeamId)"
          :away-name="m.awayTeamName || teams.fullName(m.awayTeamId)"
        />
      </div>
    </template>

    <template v-else-if="tab === 'players'">
      <div class="panel">
        <PlayerSearch :tournament-id="tournamentId" />
      </div>
    </template>

    <template v-else-if="tab === 'scorers'">
      <div class="panel">
        <div class="stat-head">
          <h2>Бомбардиры</h2>
          <p v-if="topNote(scorers, 'scorers')" class="muted">{{ topNote(scorers, 'scorers') }}</p>
        </div>
        <div class="stat-body">
        <div v-if="statsLoading" class="stat-skel" aria-hidden="true">
          <table class="table stat-table">
            <thead><tr><th>Игрок</th><th class="num">Голы</th><th class="num">Игры</th></tr></thead>
            <tbody>
              <tr v-for="n in 5" :key="n"><td colspan="3"></td></tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="statsError" class="load-fail" role="alert">
          <strong>{{ statsError }}</strong>
          <button class="btn secondary" type="button" @click="retryStats">Повторить</button>
        </div>
        <EmptyState v-else-if="!scorers.length" title="Голов пока нет" />
        <div v-else class="table-wrap">
          <table class="table stat-table">
            <thead>
              <tr>
                <th>Игрок</th>
                <th class="num"><span class="stat-long">Голы</span><span class="stat-short">Г</span></th>
                <th class="num"><span class="stat-long">Игры</span><span class="stat-short">И</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in shown(scorers, 'scorers')" :key="p.playerId">
                <td class="who"><StatPlayerCell :player="p" /></td>
                <td class="num">{{ p.goals }}</td>
                <td class="num">{{ p.appearances }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="scorers.length > TOP" class="stat-more">
          <button v-if="!fullList" class="btn ghost" type="button" @click="expanded.scorers = !expanded.scorers">
            {{ expanded.scorers ? 'Свернуть' : 'Показать всех' }}
          </button>
          <button v-if="!fullList" class="btn secondary" type="button" @click="setTab('scorers', 'all')">Полный список</button>
          <button v-else class="btn ghost" type="button" @click="setTab('scorers')">← К топ-10</button>
        </div>
        </div>
      </div>
    </template>

    <template v-else-if="tab === 'keepers'">
      <div class="panel">
        <div class="stat-head">
          <h2>Вратари</h2>
          <p v-if="topNote(keepers, 'keepers')" class="muted">{{ topNote(keepers, 'keepers') }}</p>
        </div>
        <div class="stat-body" :class="{ 'fit-rows': !statsLoading && !statsError && keepers.length }">
        <div v-if="statsLoading" class="stat-skel" aria-hidden="true">
          <table class="table stat-table">
            <thead><tr><th>Игрок</th><th class="num">Сухие</th><th class="num">Игры</th></tr></thead>
            <tbody>
              <tr v-for="n in 5" :key="n"><td colspan="3"></td></tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="statsError" class="load-fail" role="alert">
          <strong>{{ statsError }}</strong>
          <button class="btn secondary" type="button" @click="retryStats">Повторить</button>
        </div>
        <EmptyState v-else-if="!keepers.length" title="Сухих матчей ещё нет" />
        <div v-else class="table-wrap">
          <table class="table stat-table">
            <thead>
              <tr>
                <th>Игрок</th>
                <th class="num"><span class="stat-long">Сухие</span><span class="stat-short">С</span></th>
                <th class="num"><span class="stat-long">Игры</span><span class="stat-short">И</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in shown(keepers, 'keepers')" :key="p.playerId">
                <td class="who"><StatPlayerCell :player="p" /></td>
                <td class="num">{{ p.cleanSheets }}</td>
                <td class="num">{{ p.appearances }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="keepers.length > TOP" class="stat-more">
          <button v-if="!fullList" class="btn ghost" type="button" @click="expanded.keepers = !expanded.keepers">
            {{ expanded.keepers ? 'Свернуть' : 'Показать всех' }}
          </button>
          <button v-if="!fullList" class="btn secondary" type="button" @click="setTab('keepers', 'all')">Полный список</button>
          <button v-else class="btn ghost" type="button" @click="setTab('keepers')">← К топ-10</button>
        </div>
        </div>
      </div>
    </template>

    <template v-else-if="tab === 'assists'">
      <div class="panel">
        <div class="stat-head">
          <h2>Ассистенты</h2>
          <p v-if="topNote(assists, 'assists')" class="muted">{{ topNote(assists, 'assists') }}</p>
        </div>
        <div class="stat-body">
        <div v-if="statsLoading" class="stat-skel" aria-hidden="true">
          <table class="table stat-table">
            <thead>
              <tr>
                <th>Игрок</th>
                <th class="num pass-col"><span class="pass-short">А</span><span class="pass-wide">Ассисты</span></th>
                <th class="num">Игры</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="n in 5" :key="n"><td colspan="3"></td></tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="statsError" class="load-fail" role="alert">
          <strong>{{ statsError }}</strong>
          <button class="btn secondary" type="button" @click="retryStats">Повторить</button>
        </div>
        <EmptyState v-else-if="!assists.length" title="Ассистов ещё нет" />
        <div v-else class="table-wrap">
          <table class="table stat-table">
            <thead>
              <tr>
                <th>Игрок</th>
                <th class="num pass-col"><span class="pass-short">А</span><span class="pass-wide">Ассисты</span><span class="stat-short">А</span></th>
                <th class="num"><span class="stat-long">Игры</span><span class="stat-short">И</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in shown(assists, 'assists')" :key="p.playerId">
                <td class="who"><StatPlayerCell :player="p" /></td>
                <td class="num">{{ p.assists }}</td>
                <td class="num">{{ p.appearances }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="assists.length > TOP" class="stat-more">
          <button v-if="!fullList" class="btn ghost" type="button" @click="expanded.assists = !expanded.assists">
            {{ expanded.assists ? 'Свернуть' : 'Показать всех' }}
          </button>
          <button v-if="!fullList" class="btn secondary" type="button" @click="setTab('assists', 'all')">Полный список</button>
          <button v-else class="btn ghost" type="button" @click="setTab('assists')">← К топ-10</button>
        </div>
        </div>
      </div>
    </template>
    </div>
  </section>
</template>

<style scoped>
.page { gap: 0.45rem; min-width: 0; max-width: 100%; }
.page > * { min-width: 0; }
.league-tabs { position: relative; }
.league-tabs button,
.league-tabs button.on { border-bottom-color: transparent; }
.tab-ink {
  position: absolute;
  left: 0;
  top: 0;
  height: 3px;
  background: var(--ice);
  pointer-events: none;
  opacity: 0;
}
.tab-ink.ready { opacity: 1; }
.league {
  display: grid;
  grid-template-columns: 56px 1fr;
  gap: 0.75rem;
  align-items: center;
  padding: 0.35rem 0 0.2rem;
}
.league h1 { font-size: clamp(1.2rem, 3vw, 1.7rem); }
.league-title,
.league-title:hover { color: inherit; text-decoration: none; }
.sheet { min-width: 0; max-width: 100%; }
.season { max-width: 360px; margin-top: 0.35rem; }
.sheet-stack { display: grid; gap: 0.85rem; }
.tie-note {
  margin: 0.7rem 0 0.15rem;
  padding: 0 0.95rem;
  color: var(--muted);
  font-size: 0.78rem;
  line-height: 1.4;
}
@media (max-width: 720px) {
  .page { gap: 0; margin-top: -9px; }
  .league {
    grid-template-columns: 36px minmax(0, 1fr);
    grid-template-rows: minmax(36px, auto) 44px;
    gap: 8px;
    align-items: center;
    box-sizing: border-box;
    height: auto;
    min-height: 88px;
    padding: 0;
  }
  .league :deep(.brand-mark) { width: 36px !important; height: 36px !important; grid-row: 1; }
  .league > div { display: contents; }
  .league h1 {
    grid-row: 1;
    grid-column: 2;
    font-size: 16px;
    line-height: 20px;
    font-weight: 800;
    white-space: normal;
  }
  .season { grid-row: 2; grid-column: 1 / -1; max-width: none; margin: 0; }
  .season :deep(select),
  .season select {
    height: 44px;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 600;
    line-height: 18px;
    padding: 0 32px 0 12px;
  }
  .league-tabs { margin-top: 12px; }
  .league-tabs button {
    padding: 0 10px;
    letter-spacing: 0.02em;
    font-size: 12px;
    font-weight: 700;
  }
  .sheet-stack { gap: 8px; margin-top: 6px; }
  .sheet {
    position: relative;
    display: block;
  }
  .sheet > .group-title {
    position: absolute;
    z-index: 1;
    top: 0;
    left: 0;
    right: 0;
    box-sizing: border-box;
    height: 34px;
    margin: 0;
    padding: 0 108px 0 12px;
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 13px;
    line-height: 34px;
    font-weight: 800;
    letter-spacing: 0.04em;
    pointer-events: none;
  }
  .sheet :deep(.board:has(> .line)) { display: grid; }
  .sheet :deep(.board:has(> .line) > .line) { grid-column: 1 / -1; min-width: 0; width: 100%; }
  .sheet :deep(.line) { grid-column: 1; min-width: 0; width: 100%; }
  .sheet :deep(.line.head) {
    height: 34px;
    min-height: 34px;
    background: transparent;
  }
  .sheet :deep(.line.head span:first-child),
  .sheet :deep(.line.head .team-label) { visibility: hidden; }
  .tie-note {
    margin: 8px 0 0;
    padding: 0 12px;
    font-size: 12px;
    line-height: 16px;
    font-weight: 500;
  }
  .stat-body,
  .stat-body :deep(.empty) { min-height: calc(44px + 5 * 56px); }
  .stat-body.fit-rows,
  .stat-body.fit-rows :deep(.empty) { min-height: 0; }
}
@media (max-width: 360px) {
  .season select {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.sheet {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
}
.group-title {
  margin: 0;
  padding: 0.8rem 0.85rem 0.15rem;
  font-size: 0.92rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--navy);
}
h2 { font-size: 1.05rem; margin: 0 0 0.65rem; }
.stat-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
}
.stat-head h2 { margin-bottom: 0.35rem; }
.stat-head .muted { margin: 0; }
.stat-more {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.85rem;
}
.stat-table { table-layout: fixed; }
.stat-table .num {
  width: 4.8rem;
  white-space: nowrap;
  vertical-align: middle;
  font-family: var(--font-display);
  font-variant-numeric: tabular-nums;
  font-feature-settings: "tnum";
}
.load-fail {
  display: grid;
  justify-items: start;
  gap: 0.7rem;
  padding: 1rem 0.2rem;
}
.load-fail strong { color: var(--navy); }
.stat-table .who {
  vertical-align: middle;
  overflow: hidden;
}
@media (max-width: 720px) {
  .stat-table {
    width: 100%;
  }
  .stat-table .num {
    width: 36px;
    max-width: 36px;
    padding-left: 0;
    padding-right: 0;
    text-align: right;
  }
  .stat-table th.num {
    font-size: 10px;
    letter-spacing: 0;
  }
  .stat-table tbody td {
    height: auto;
    min-height: 48px;
    padding-top: 4px;
    padding-bottom: 4px;
  }
  .stat-table .who { overflow: visible; }
}
.sheet :deep(a.line) {
  box-sizing: border-box;
  height: 56px;
  min-height: 56px;
}
.tab-skel .board {
  display: grid;
  box-sizing: border-box;
  padding: 0;
  grid-template-columns: calc(2.5rem + var(--standing-row-inset)) minmax(0, 1fr) 2.35rem 2.35rem 2.35rem 2.35rem var(--standing-goals) var(--standing-points) var(--standing-form-track);
}
@media (min-width: 721px) {
  .tab-skel .line > span:first-child {
    box-sizing: border-box;
    padding-left: var(--standing-row-inset);
  }
}
.tab-skel .line {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
  box-sizing: border-box;
  min-height: 56px;
  height: 56px;
  padding: 0;
  border-bottom: 1px solid var(--line);
}
.tab-skel .form-col {
  display: flex;
  justify-content: flex-end;
  justify-self: end;
  align-items: center;
  box-sizing: border-box;
  width: calc(var(--standing-form-col) + var(--standing-row-inset));
  min-width: calc(var(--standing-form-col) + var(--standing-row-inset));
  max-width: calc(var(--standing-form-col) + var(--standing-row-inset));
  padding-right: var(--standing-row-inset);
  text-align: right;
}
.tab-skel .form-col > span { margin-left: auto; }
.tab-skel .form-inline { display: none; }
.tab-skel .sk-club { display: grid; gap: 4px; min-width: 0; align-content: center; }
.tab-skel .sk-logo,
.tab-skel .sk-place i { display: none; }
.tab-skel .sk-bar {
  display: block;
  height: 10px;
  width: 55%;
  max-width: 180px;
  border-radius: 6px;
  background: #d5dee8;
}
.tab-skel .line.head {
  min-height: 2.15rem;
  height: 2.15rem;
  color: var(--muted);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.tab-skel .sk-row { background: #f4f7fb; }
.stat-body { min-height: calc(2.6rem + 5 * 56px); }
.stat-table tbody td,
.stat-skel tbody td {
  box-sizing: border-box;
  height: 56px;
  padding-top: 0;
  padding-bottom: 0;
}
.stat-body :deep(.empty) {
  box-sizing: border-box;
  height: auto;
  max-height: none;
  min-height: calc(2.6rem + 5 * 56px);
  display: flex;
  align-items: center;
  justify-content: center;
}
.pass-wide { display: none; }
.stat-short { display: none; }
@media (min-width: 721px) {
  .pass-short { display: none; }
  .pass-wide { display: inline; }
}
@media (max-width: 360px) {
  .stat-table .stat-long,
  .stat-table .pass-short,
  .stat-table .pass-wide { display: none; }
  .stat-table .stat-short { display: inline; }
}
.people { display: grid; }
.person {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.7rem;
  align-items: center;
  padding: 0.7rem 0.85rem;
  border-bottom: 1px solid var(--line);
  color: inherit;
  text-decoration: none;
}
.person b { color: var(--navy); }
.person p { margin: 0.1rem 0 0; color: var(--muted); font-size: 0.82rem; }
@media (max-width: 720px) {
  .tab-skel .form-col { display: none; }
  .tab-skel .form-inline { display: flex; justify-content: flex-start; margin-top: 0; }
  .tab-skel .wide { display: none; }
  .tab-skel .board {
    grid-template-columns: 44px minmax(0, 1fr) 24px var(--standing-goals) calc(28px + var(--standing-row-inset));
    padding: 0;
  }
  .tab-skel .line {
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    padding: 0;
  }
  .tab-skel .line > span:first-child {
    box-sizing: border-box;
    width: 38px;
    padding-left: 16px;
    justify-self: start;
  }
  .tab-skel .line > span:nth-last-child(2) {
    box-sizing: border-box;
    padding-right: var(--standing-row-inset);
  }
  .tab-skel .line.head {
    height: 34px;
    min-height: 34px;
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
  .tab-skel .line.head > span:not(.team-label) { text-align: center; }
  .tab-skel .sk-place i {
    display: block;
    width: 22px;
    height: 12px;
    border-radius: 4px;
    background: #d5dee8;
  }
  .tab-skel .sk-logo {
    display: block;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #d5dee8;
  }
  .tab-skel .sk-club {
    display: grid;
    grid-template-columns: 24px minmax(0, 1fr);
    gap: 8px;
    align-items: center;
    align-content: center;
  }
  .tab-skel .sk-copy {
    display: grid;
    justify-items: start;
    gap: 2px;
    min-width: 0;
  }
  .tab-skel .sk-bar {
    width: 60%;
    height: 12px;
    max-width: none;
  }
}
</style>
