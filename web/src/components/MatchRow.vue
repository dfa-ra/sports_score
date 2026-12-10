<script setup lang="ts">
import { computed } from 'vue'
import { cardScoreParts } from '../lib/calendarFeed'
import { outcomeMark } from '../lib/format'
import { matchOutcome, penaltyLineText, penaltyPair } from '../lib/match'
import { useTeamDirectory } from '../lib/useTeamDirectory'
import KickoffWhen from './KickoffWhen.vue'
import ForfeitBadge from './ForfeitBadge.vue'
import MatchBoardRow from './MatchBoardRow.vue'

const props = defineProps<{
  match: any
  homeName: string
  awayName: string
  highlightTeamId?: string | null
}>()

const outcome = computed(() => matchOutcome(props.match, props.highlightTeamId))
const scoreParts = computed(() => cardScoreParts(props.match))
const soon = computed(() => props.match?.status === 'SCHEDULED')
const penaltyLine = computed(() => {
  const pens = penaltyPair(props.match)
  if (!pens) return ''
  return penaltyLineText(pens.home, pens.away)
})
const teams = useTeamDirectory()
const homeLogo = computed(() => teams.logo(props.match?.homeTeamId) || props.match?.homeLogoUrl || null)
const awayLogo = computed(() => teams.logo(props.match?.awayTeamId) || props.match?.awayLogoUrl || null)

function weight(side: 'home' | 'away') {
  const id = side === 'home' ? props.match?.homeTeamId : props.match?.awayTeamId
  if (props.highlightTeamId && props.highlightTeamId === id) return 'own'
  return ''
}
</script>

<template>
  <MatchBoardRow
    show-star
    pop-score
    :to="`/matches/${match.id}`"
    :match="match"
    :home-name="homeName"
    :away-name="awayName"
    :home-logo="homeLogo"
    :away-logo="awayLogo"
    :home-score="scoreParts.home"
    :away-score="scoreParts.away"
    :score-dim="scoreParts.dash"
    :penalty="penaltyLine"
    :home-weight="weight('home')"
    :away-weight="weight('away')"
  >
    <template #when>
      <KickoffWhen
        align="start"
        :at="match.scheduledAt"
        :started-at="match.startedAt"
        :status="match.status"
        :minute="match.minute"
        :game-time-seconds="match.gameTimeSeconds"
        :clock-running-since="match.clockRunningSince"
        :period="match.period"
        :period-length-seconds="match.periodLengthSeconds"
      />
      <span v-if="match.venue" class="extra">{{ match.venue }}</span>
      <span v-if="(match.status === 'LIVE' || match.status === 'PAUSED') && match.lastGoalScorer" class="extra">{{ match.lastGoalScorer }}</span>
    </template>
    <template #status>
      <i v-if="match.status === 'LIVE'" class="live-dot" aria-hidden="true" />
      <span v-if="soon" class="soon">Скоро</span>
      <span v-else-if="outcome" class="mark" :class="outcome.toLowerCase()">{{ outcomeMark[outcome] }}</span>
      <ForfeitBadge :match="match" />
    </template>
  </MatchBoardRow>
</template>

<style scoped>
.extra {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--muted);
}
.soon {
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--status-soon-ink);
  white-space: nowrap;
}
.mark {
  width: 1.35rem;
  height: 1.35rem;
  display: grid;
  place-items: center;
  border-radius: 4px;
  color: #fff;
  font-size: 0.68rem;
  font-weight: 800;
  flex: 0 0 auto;
}
.mark.win { background: #1b8a4a; }
.mark.draw { background: #c47b00; }
.mark.loss { background: var(--danger); }
@media (max-width: 720px) {
  .extra { display: none; }
  .mark { width: 22px; height: 22px; border-radius: 5px; font-size: 11px; }
}
</style>
