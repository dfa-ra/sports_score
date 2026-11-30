<script setup lang="ts">
import { computed } from 'vue'
import { statusLabel } from '../lib/format'
import { cardScoreParts, rowClock, sideName } from '../lib/calendarFeed'
import { listPenaltyLine, matchOutcome } from '../lib/match'
import ForfeitBadge from './ForfeitBadge.vue'
import MatchBoardRow from './MatchBoardRow.vue'

const props = defineProps<{
  match: any
  homeName: string
  awayName: string
  homeLogo?: string | null
  awayLogo?: string | null
  kicker?: string
}>()

const clock = computed(() => rowClock(props.match))
const parts = computed(() => cardScoreParts(props.match))
const badge = computed(() => statusLabel[props.match?.status] || props.match?.status || '')
const tone = computed(() => {
  const status = props.match?.status
  if (status === 'LIVE') return 'live'
  if (status === 'PAUSED') return 'paused'
  if (status === 'CANCELLED') return 'cancelled'
  return ''
})
const badgeTone = computed(() => {
  const status = props.match?.status
  if (status === 'LIVE') return 'live'
  if (status === 'PAUSED') return 'paused'
  if (status === 'CANCELLED') return 'cancelled'
  if (status === 'FINISHED') return 'finished'
  return 'soon'
})

function weight(side: 'home' | 'away') {
  const id = side === 'home' ? props.match?.homeTeamId : props.match?.awayTeamId
  const outcome = matchOutcome(props.match, id)
  if (outcome === 'WIN') return 'win'
  if (outcome === 'LOSS') return 'lose'
  if (props.match?.status === 'CANCELLED') return 'lose'
  return ''
}

const homeLabel = computed(() => sideName(props.homeName, props.match?.homeTeamName))
const awayLabel = computed(() => sideName(props.awayName, props.match?.awayTeamName))
</script>

<template>
  <MatchBoardRow
    show-star
    :to="`/matches/${match.id}`"
    :match="match"
    :tone="tone"
    :home-name="homeLabel"
    :away-name="awayLabel"
    :home-logo="homeLogo"
    :away-logo="awayLogo"
    :home-score="parts.home"
    :away-score="parts.away"
    :score-dim="parts.dash"
    :penalty="listPenaltyLine(match)"
    :home-weight="weight('home')"
    :away-weight="weight('away')"
  >
    <template #when>
      <em v-if="kicker" class="kicker">{{ kicker }}</em>
      <b>{{ clock }}</b>
    </template>
    <template #status>
      <i v-if="badge" class="badge" :class="badgeTone">{{ badge }}</i>
      <ForfeitBadge :match="match" />
    </template>
  </MatchBoardRow>
</template>

<style scoped>
.kicker {
  font-style: normal;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: var(--navy);
  background: #e8eef8;
  border-radius: 999px;
  padding: 0.05rem 0.4rem;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  padding: 0.12rem 0.55rem;
  font-style: normal;
  font-size: 0.72rem;
  font-weight: 800;
  background: var(--status-soon-soft);
  color: var(--status-soon-ink);
  white-space: nowrap;
}
.badge.live { background: var(--status-live-soft); color: var(--status-live-ink); }
.badge.paused { background: var(--status-warn-soft); color: var(--status-warn-ink); }
.badge.finished { background: var(--status-done-soft); color: var(--status-done-ink); }
.badge.cancelled { background: #eef2f6; color: #8b97a6; }
</style>
