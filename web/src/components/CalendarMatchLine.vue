<script setup lang="ts">
import { computed } from 'vue'
import { sideName } from '../lib/calendarFeed'
import MatchBoardRow from './MatchBoardRow.vue'

const props = withDefaults(defineProps<{
  match: any
  homeName: string
  awayName: string
  homeLogo?: string | null
  awayLogo?: string | null
  showBadge?: boolean
  timeOnly?: boolean
}>(), {
  homeLogo: null,
  awayLogo: null,
  showBadge: false,
  timeOnly: false,
})

const homeLabel = computed(() => sideName(props.homeName, props.match?.homeTeamName))
const awayLabel = computed(() => sideName(props.awayName, props.match?.awayTeamName))
</script>

<template>
  <MatchBoardRow
    show-star
    :show-badge="showBadge"
    :time-only="timeOnly"
    :to="`/matches/${match.id}`"
    :match="match"
    :home-name="homeLabel"
    :away-name="awayLabel"
    :home-logo="homeLogo"
    :away-logo="awayLogo"
  />
</template>
