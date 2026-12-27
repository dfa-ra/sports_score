<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ageLine, formatMatchDay } from '../lib/format'
import { matchInstant } from '../lib/match'
import {
  playerCardHasKpis,
  playerCardKpis,
  playerCardMarks,
  playerCardOutcomeClass,
  playerCardOutcomeMark,
  playerCardScoreLine,
  playerCardScoreParts,
} from '../lib/playerCard'
import { playerHeader } from '../lib/playerTitle'
import { useAuthStore } from '../stores/auth'
import ForfeitName from './ForfeitName.vue'
import ScoreForfeit from './ScoreForfeit.vue'
import PlayerAvatar from './PlayerAvatar.vue'
import TeamCrest from './TeamCrest.vue'

type MatchRow = {
  matchId: string
  scheduledAt?: string
  startedAt?: string | null
  status?: string
  tournamentName?: string | null
  homeTeamName?: string
  awayTeamName?: string
  homeTeamLogoUrl?: string | null
  awayTeamLogoUrl?: string | null
  home?: boolean
  homeScore?: number | null
  awayScore?: number | null
  outcome?: string | null
  goals?: number
  assists?: number
  yellowCards?: number
  redCards?: number
  minutesPlayed?: number | null
  forfeit?: string | null
  forfeitReason?: string | null
}

const STATS: { key: string; label: string }[] = [
  { key: 'appearances', label: 'Игры' },
  { key: 'goals', label: 'Голы' },
  { key: 'assists', label: 'Ассисты' },
  { key: 'yellowCards', label: 'Жёлтые' },
  { key: 'redCards', label: 'Красные' },
  { key: 'cleanSheets', label: 'Сухие' },
]

const props = defineProps<{
  card: any
  editable?: boolean
}>()

const auth = useAuthStore()

defineEmits<{
  edit: []
}>()

const tab = ref<'games' | 'stats'>('games')
const compactQuery = '(max-width: 720px)'
const compact = ref(typeof window !== 'undefined' && window.matchMedia(compactQuery).matches)
let compactMedia: MediaQueryList | null = null

function syncCompact() {
  compact.value = !!compactMedia?.matches
}

onMounted(() => {
  compactMedia = window.matchMedia(compactQuery)
  syncCompact()
  compactMedia.addEventListener('change', syncCompact)
})

onUnmounted(() => {
  compactMedia?.removeEventListener('change', syncCompact)
})

const header = computed(() => playerHeader(props.card))
const name = computed(() => header.value.title)
const age = computed(() => ageLine(props.card.dateOfBirth))
const avatarSize = computed(() => (compact.value ? 76 : 108))
const captainTeams = computed(() => {
  const raw = props.card?.captainTeams
  if (!Array.isArray(raw)) return []
  return raw.filter((team) => team?.id && team?.name)
})
const subtitle = computed(() => {
  const captain = Boolean(props.card?.team?.captain)
    || captainTeams.value.length > 0
    || (props.editable && auth.hasRole('CAPTAIN'))
  return captain ? 'Капитан' : (props.card?.position || 'Игрок')
})
const history = computed<MatchRow[]>(() =>
  [...(props.card.matchHistory ?? [])].sort((a, b) =>
    String(matchInstant(b) || '').localeCompare(String(matchInstant(a) || '')),
  ),
)
const stats = computed(() => {
  const raw = props.card.statistics
  if (!raw || typeof raw !== 'object') return []
  return STATS
    .filter((item) => raw[item.key] !== undefined && raw[item.key] !== null)
    .map((item) => ({ ...item, value: raw[item.key] }))
})
const showKpis = computed(() => playerCardHasKpis(props.card?.statistics))
const kpis = computed(() => playerCardKpis({
  statistics: props.card?.statistics,
}))

function matchDay(row: MatchRow) {
  return formatMatchDay(matchInstant(row)).slice(0, 5)
}

function resultClass(row: MatchRow) {
  return playerCardOutcomeClass(row.outcome)
}

function resultMark(row: MatchRow) {
  return playerCardOutcomeMark(row.outcome)
}
</script>

<template>
  <div class="wrap">
    <header class="hero" :class="{ 'no-kpis': !showKpis, 'no-team': !card.team }">
      <span class="hero-avatar">
        <PlayerAvatar
          :src="card.avatarUrl"
          :name="name"
          :first-name="card.firstName"
          :last-name="card.lastName"
          :size="avatarSize"
          tile
        />
      </span>
      <div class="who">
        <div class="who-top">
          <h1>{{ name }}</h1>
          <button v-if="editable" class="pen" type="button" aria-label="Изменить" @click="$emit('edit')">✎</button>
        </div>
        <p v-if="header.shirt" class="shirt">{{ header.shirt }}</p>
        <p v-if="age" class="meta">{{ age }}</p>
        <p v-if="card.jerseyNumber != null || !card.team" class="meta">
          <span v-if="card.jerseyNumber != null">№{{ card.jerseyNumber }}</span>
          <template v-if="!card.team">
            <span v-if="card.jerseyNumber != null"> · </span>
            {{ subtitle }}
          </template>
        </p>
        <p v-for="team in captainTeams" :key="team.id" class="captain-line">
          <span class="captain-label">Капитан</span>
          <RouterLink :to="`/teams/${team.id}`">{{ team.name }}</RouterLink>
        </p>
        <RouterLink v-if="card.team" class="club-pill" :to="`/teams/${card.team.id}`">
          <TeamCrest :src="card.team.logoUrl" :name="card.team.name" :size="26" />
          <span class="club-name">{{ card.team.name }}</span>
          <span class="club-sep" aria-hidden="true">·</span>
          <span class="club-role">{{ subtitle }}</span>
        </RouterLink>
      </div>
      <div v-if="showKpis" class="hero-kpis">
        <div class="kpi">
          <strong>{{ kpis.appearances }}</strong>
          <span>Игры</span>
        </div>
        <div class="kpi kpi-goals">
          <strong>{{ kpis.goals }}</strong>
          <span>Голы</span>
        </div>
        <div class="kpi">
          <strong>{{ kpis.assists }}</strong>
          <span>Ассисты</span>
        </div>
      </div>
    </header>

    <div class="tabs" role="tablist">
      <button type="button" role="tab" :aria-selected="tab === 'games'" :class="{ on: tab === 'games' }" @click="tab = 'games'">
        Игры
      </button>
      <button type="button" role="tab" :aria-selected="tab === 'stats'" :class="{ on: tab === 'stats' }" @click="tab = 'stats'">
        Цифры
      </button>
    </div>

    <div v-if="tab === 'stats'" class="stats">
      <div v-for="item in stats" :key="item.key" class="stat">
        <span>{{ item.label }}</span>
        <strong>{{ item.value }}</strong>
      </div>
      <p v-if="!stats.length" class="muted empty">Пока без цифр.</p>
    </div>

    <div v-else class="games-card" :class="{ empty: !history.length }">
      <p v-if="!history.length" class="muted empty">Матчей пока нет.</p>
      <template v-else>
        <RouterLink
          v-for="m in history"
          :key="`desk-${m.matchId}`"
          class="game-row"
          :to="`/matches/${m.matchId}`"
        >
          <span class="when">{{ matchDay(m) }}</span>
          <span class="match-board">
            <span class="side home" :class="{ own: m.home }">
              <ForfeitName :match="m" side="home" :name="m.homeTeamName || ''" align="end" />
              <TeamCrest :src="m.homeTeamLogoUrl" :name="m.homeTeamName" :size="32" />
            </span>
            <span class="score-pill">
              <ScoreForfeit :match="m">{{ playerCardScoreLine(m) }}</ScoreForfeit>
            </span>
            <span class="side away" :class="{ own: !m.home }">
              <TeamCrest :src="m.awayTeamLogoUrl" :name="m.awayTeamName" :size="32" />
              <ForfeitName :match="m" side="away" :name="m.awayTeamName || ''" align="start" />
            </span>
          </span>
          <span class="marks-col">
            <span
              v-for="mark in playerCardMarks(m)"
              :key="mark.key"
              class="chip"
              :class="mark.key === 'goals' ? 'chip-goal' : `chip-${mark.key}`"
            >
              <i v-if="mark.key === 'goals'" class="dot-g" aria-hidden="true"></i>
              <i v-else-if="mark.key === 'yellow'" class="dot-y" aria-hidden="true"></i>
              <i v-else-if="mark.key === 'red'" class="dot-r" aria-hidden="true"></i>
              {{ mark.text }}
            </span>
          </span>
          <span
            v-if="resultClass(m)"
            class="res"
            :class="resultClass(m)"
          >{{ resultMark(m) }}</span>
          <span v-else class="res-slot" aria-hidden="true"></span>
        </RouterLink>

        <RouterLink
          v-for="m in history"
          :key="`mob-${m.matchId}`"
          class="mob-game"
          :to="`/matches/${m.matchId}`"
        >
          <span class="mob-top">
            <span class="when">{{ matchDay(m) }}</span>
            <span
              v-if="resultClass(m)"
              class="res"
              :class="resultClass(m)"
            >{{ resultMark(m) }}</span>
          </span>
          <span class="mob-side" :class="{ own: m.home }">
            <TeamCrest :src="m.homeTeamLogoUrl" :name="m.homeTeamName" :size="28" />
            <ForfeitName :match="m" side="home" :name="m.homeTeamName || ''" align="start" />
            <ScoreForfeit :match="m">
              <b class="mob-score">{{ playerCardScoreParts(m).home }}</b>
            </ScoreForfeit>
          </span>
          <span class="mob-side" :class="{ own: !m.home }">
            <TeamCrest :src="m.awayTeamLogoUrl" :name="m.awayTeamName" :size="28" />
            <ForfeitName :match="m" side="away" :name="m.awayTeamName || ''" align="start" />
            <b class="mob-score">{{ playerCardScoreParts(m).away }}</b>
          </span>
          <span v-if="playerCardMarks(m).length" class="mob-chips">
            <span
              v-for="mark in playerCardMarks(m)"
              :key="mark.key"
              class="chip"
              :class="mark.key === 'goals' ? 'chip-goal' : `chip-${mark.key}`"
            >
              <i v-if="mark.key === 'goals'" class="dot-g" aria-hidden="true"></i>
              <i v-else-if="mark.key === 'yellow'" class="dot-y" aria-hidden="true"></i>
              <i v-else-if="mark.key === 'red'" class="dot-r" aria-hidden="true"></i>
              {{ mark.text }}
            </span>
          </span>
        </RouterLink>
      </template>
    </div>
  </div>
</template>

<style scoped>
.wrap {
  display: grid;
  gap: 0;
  min-width: 0;
  max-width: 100%;
}
.hero {
  position: relative;
  overflow: hidden;
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 24px;
  align-items: center;
  margin-bottom: 20px;
  padding: 28px 32px;
  border-radius: 22px;
  color: #fff;
  background:
    radial-gradient(circle at top right, rgba(76, 180, 229, 0.22), transparent 68%),
    linear-gradient(125deg, #00205b 0%, #001433 100%);
}
.hero.no-kpis { grid-template-columns: auto minmax(0, 1fr); }
.hero-avatar { display: grid; }
.hero-avatar :deep(.player-avatar) {
  border: 3px solid rgba(76, 180, 229, 0.65);
}
.who { min-width: 0; }
.who-top {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.who h1 {
  margin: 0;
  min-width: 0;
  color: #fff;
  font-size: 36px;
  line-height: 1.08;
  overflow-wrap: anywhere;
}
.shirt {
  margin: 0.35rem 0 0;
  color: rgba(255, 255, 255, 0.78);
  font-size: 0.9rem;
  font-weight: 600;
}
.meta {
  margin: 0.2rem 0 0;
  color: rgba(255, 255, 255, 0.78);
  font-size: 0.92rem;
}
.captain-line {
  margin: 0.3rem 0 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: baseline;
  font-size: 0.9rem;
}
.captain-label { font-weight: 800; color: #fff; }
.captain-line a { color: #7fd0f5; font-weight: 700; }
.pen {
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  margin-left: auto;
  border: 1px solid rgba(255, 255, 255, 0.42);
  background: rgba(255, 255, 255, 0.18);
  border-radius: 12px;
  color: #fff;
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}
.club-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  margin-top: 12px;
  padding: 6px 12px 6px 6px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  text-decoration: none;
}
.club-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.club-sep, .club-role { color: rgba(255, 255, 255, 0.78); font-weight: 700; }
.hero-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(96px, auto));
  gap: 10px;
}
.kpi {
  min-width: 96px;
  padding: 12px 18px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  text-align: center;
}
.kpi strong {
  display: block;
  color: #fff;
  font-size: 28px;
  font-weight: 800;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.kpi-goals strong { color: var(--ice); }
.kpi span {
  display: block;
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.78);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
.tabs button {
  min-height: 40px;
  padding: 0.4rem 1rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
  color: var(--navy);
  font-weight: 800;
  cursor: pointer;
}
.tabs button.on {
  background: var(--ice);
  border-color: var(--ice);
  color: var(--navy-deep, #001433);
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.stat {
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
}
.stat span {
  display: block;
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.stat strong {
  display: block;
  margin-top: 6px;
  color: var(--navy);
  font-size: 28px;
  font-weight: 800;
}
.games-card {
  min-width: 0;
  max-width: 100%;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 20px;
  overflow: hidden;
}
.game-row {
  display: grid;
  grid-template-columns: 74px minmax(0, 1fr) 220px 40px;
  gap: 18px;
  align-items: center;
  min-width: 0;
  padding: 18px 24px;
  border-bottom: 1px solid var(--line);
  color: inherit;
  text-decoration: none;
}
.game-row:last-child { border-bottom: 0; }
.game-row:hover { background: #f5f8fc; }
.when {
  color: var(--muted);
  font-size: 15px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.match-board {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 112px minmax(0, 1fr);
  gap: 14px;
  align-items: center;
  min-width: 0;
}
.side {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.side.home { justify-content: flex-end; text-align: right; }
.side.away { justify-content: flex-start; }
.side :deep(.name-stack) { flex: 1 1 auto; }
.side.own,
.side.own :deep(.name-text) {
  font-weight: 800;
  color: var(--navy);
}
.score-pill {
  display: grid;
  place-items: center;
  min-width: 0;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface-soft, #f4f7fb);
  color: var(--navy);
  font-size: 22px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.marks-col {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
  min-width: 0;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 3px 8px;
  border-radius: 999px;
  background: #eef3f8;
  color: var(--navy);
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}
.chip-goal { background: #e3f4fc; color: var(--navy); }
.chip-red { background: #fdecea; color: #b42318; }
.chip-minutes { background: #f4f7fb; color: var(--navy); }
.dot-g {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ice);
}
.dot-y, .dot-r {
  width: 8px;
  height: 11px;
  border-radius: 2px;
}
.dot-y { background: #e0b000; }
.dot-r { background: #d94b3d; }
.res, .res-slot {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  font-size: 15px;
  font-weight: 800;
}
.res { color: #fff; }
.res.win { background: #1b8a4a; }
.res.draw { background: #c47b00; }
.res.loss { background: var(--danger); }
.mob-game { display: none; }
.empty { padding: 0.85rem; margin: 0; }

@media (max-width: 960px) {
  .game-row {
    grid-template-columns: 64px minmax(0, 1fr) minmax(0, 160px) 36px;
    gap: 12px;
    padding: 16px 16px;
  }
  .match-board {
    grid-template-columns: minmax(0, 1fr) 88px minmax(0, 1fr);
    gap: 8px;
  }
  .score-pill { font-size: 18px; padding: 6px 8px; }
}

@media (max-width: 820px) {
  .game-row { display: none; }
  .games-card:not(.empty) {
    background: transparent;
    border: 0;
    border-radius: 0;
    overflow: visible;
    display: grid;
    gap: 10px;
  }
  .mob-game {
    display: grid;
    gap: 10px;
    min-width: 0;
    padding: 14px;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 16px;
    color: inherit;
    text-decoration: none;
  }
  .mob-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .mob-game .when { font-size: 13px; }
  .mob-game .res {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    font-size: 13px;
  }
  .mob-side {
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr) auto;
    gap: 10px;
    align-items: center;
    min-width: 0;
    font-size: 16px;
  }
  .mob-side.own,
  .mob-side.own :deep(.name-text) {
    font-weight: 800;
    color: var(--navy);
  }
  .mob-score {
    color: var(--navy);
    font-size: 20px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .mob-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid #edf2f7;
  }
}

@media (max-width: 720px) {
  .hero {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 16px;
    padding: 20px 16px;
  }
  .who h1 { font-size: 24px; }
  .hero-kpis {
    grid-column: 1 / -1;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .kpi {
    min-width: 0;
    padding: 10px 8px;
  }
  .kpi strong { font-size: 22px; }
  .kpi span { font-size: 10px; }
  .game-row { display: none; }
  .games-card:not(.empty) {
    background: transparent;
    border: 0;
    border-radius: 0;
    overflow: visible;
    display: grid;
    gap: 10px;
  }
  .mob-game {
    display: grid;
    gap: 10px;
    min-width: 0;
    padding: 14px;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 16px;
    color: inherit;
    text-decoration: none;
  }
}

@media (max-width: 480px) {
  .stats { grid-template-columns: repeat(2, 1fr); }
}
</style>
