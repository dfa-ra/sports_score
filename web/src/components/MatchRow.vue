<script setup lang="ts">
import { computed } from 'vue'
import { useTeamDirectory } from '../lib/useTeamDirectory'
import MatchBoardRow from './MatchBoardRow.vue'

const props = withDefaults(defineProps<{
  match: any
  homeName: string
  awayName: string
  highlightTeamId?: string | null
  showBadge?: boolean
}>(), {
  highlightTeamId: null,
  showBadge: false,
})

const teams = useTeamDirectory()
const homeLogo = computed(() => teams.logo(props.match?.homeTeamId) || props.match?.homeLogoUrl || null)
const awayLogo = computed(() => teams.logo(props.match?.awayTeamId) || props.match?.awayLogoUrl || null)
</script>

<template>
  <MatchBoardRow
    show-star
    :show-badge="showBadge"
    :show-result="!!highlightTeamId"
    :highlight-team-id="highlightTeamId"
    :to="`/matches/${match.id}`"
    :match="match"
    :home-name="homeName"
    :away-name="awayName"
    :home-logo="homeLogo"
    :away-logo="awayLogo"
  />
</template>
