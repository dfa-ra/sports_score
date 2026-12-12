<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { advancingRank } from '../lib/matchPresentation'
import { FORM_LEGEND, MUTUAL_LEGEND } from '../lib/forfeit'
import { stageFullName } from '../lib/qualifyStages'
import type { StandingGroup } from '../lib/standings'
import { useTeamDirectory } from '../lib/useTeamDirectory'
import StandingForm from './StandingForm.vue'
import TeamCrest from './TeamCrest.vue'

const props = defineProps<{
  tables: StandingGroup[]
  places?: number[] | null
  /** When set, each place is coloured by its stage instead of one shared list. */
  stageOf?: (groupId: string | null, place: number) => string
}>()

function stageId(groupId: string | null, place: number) {
  return props.stageOf?.(groupId, place) || ''
}

const desktopTip = ref(false)
let desktopQuery: MediaQueryList | null = null
function syncTip() {
  desktopTip.value = !!desktopQuery?.matches
}
onMounted(() => {
  desktopQuery = window.matchMedia('(min-width: 721px)')
  syncTip()
  desktopQuery.addEventListener('change', syncTip)
})
onUnmounted(() => desktopQuery?.removeEventListener('change', syncTip))

function circleTip(groupId: string | null, place: number) {
  if (!desktopTip.value) return undefined
  return stageFullName(stageId(groupId, place)) || undefined
}

function stageName(groupId: string | null, place: number) {
  return stageFullName(stageId(groupId, place)) || undefined
}

function dismissTip(event: KeyboardEvent) {
  ;(event.currentTarget as HTMLElement).classList.add('tip-off')
}

function clearTip(event: FocusEvent) {
  ;(event.currentTarget as HTMLElement).classList.remove('tip-off')
}

const teams = useTeamDirectory()

function clubName(row: { teamId?: string; teamName?: string }) {
  const known = row.teamId ? teams.teams.value[row.teamId]?.name : ''
  const fromRow = (row.teamName || '').trim()
  if (known) return known
  if (fromRow && fromRow !== 'Unknown') return fromRow
  return fromRow || 'Команда'
}
</script>

<template>
  <div class="groups">
    <section v-for="(table, index) in tables" :key="table.id || index" class="group">
      <h3 v-if="table.name">{{ table.name }}</h3>
      <div class="desk">
        <div class="line head">
          <span>#</span>
          <span>Команда</span>
          <span>И</span>
          <span class="stat">В</span>
          <span class="stat">Н</span>
          <span class="stat">П</span>
          <span>Мячи</span>
          <span>О</span>
          <span class="form-col"><span>Форма</span></span>
        </div>
        <RouterLink
          v-for="(row, rowIndex) in table.rows"
          :key="row.teamId"
          class="line"
          :class="{ mark: !stageId(table.id, rowIndex + 1) && advancingRank(rowIndex, places), q: !!stageId(table.id, rowIndex + 1) }"
          :data-qualify="stageId(table.id, rowIndex + 1) || null"
          :to="`/teams/${row.teamId}`"
        >
          <span><i
            class="rank"
            :class="{ ice: !stageId(table.id, rowIndex + 1) && advancingRank(rowIndex, places), q: !!stageId(table.id, rowIndex + 1) }"
            :tabindex="stageId(table.id, rowIndex + 1) ? 0 : undefined"
            :title="circleTip(table.id, rowIndex + 1)"
            :aria-label="stageName(table.id, rowIndex + 1)"
            @keydown.escape.prevent="dismissTip"
            @blur="clearTip"
          >{{ rowIndex + 1 }}<span v-if="stageName(table.id, rowIndex + 1)" class="stage-tip" aria-hidden="true">{{ stageName(table.id, rowIndex + 1) }}</span></i></span>
          <span class="club">
            <TeamCrest :src="teams.logo(row.teamId)" :name="clubName(row)" :size="28" />
            <span class="club-name">
              <b :title="clubName(row)">{{ clubName(row) }}</b>
              <span class="form-inline">
                <StandingForm :form="row.form" />
              </span>
            </span>
          </span>
          <span>{{ row.played }}</span>
          <span class="stat">{{ row.wins }}</span>
          <span class="stat">{{ row.draws }}</span>
          <span class="stat">{{ row.losses }}</span>
          <span>{{ row.goalsFor }}:{{ row.goalsAgainst }}</span>
          <span class="pts">{{ row.points }}</span>
          <span class="form-col">
            <StandingForm :form="row.form" />
          </span>
        </RouterLink>
      </div>
      <div class="phone">
        <RouterLink
          v-for="(row, rowIndex) in table.rows"
          :key="`m-${row.teamId}`"
          class="mrow"
          :class="{ q: !!stageId(table.id, rowIndex + 1) }"
          :data-qualify="stageId(table.id, rowIndex + 1) || null"
          :to="`/teams/${row.teamId}`"
        >
          <i
            class="rank"
            :class="{ ice: !stageId(table.id, rowIndex + 1) && advancingRank(rowIndex, places), q: !!stageId(table.id, rowIndex + 1) }"
            :tabindex="stageId(table.id, rowIndex + 1) ? 0 : undefined"
            :title="circleTip(table.id, rowIndex + 1)"
            :aria-label="stageName(table.id, rowIndex + 1)"
            @keydown.escape.prevent="dismissTip"
            @blur="clearTip"
          >{{ rowIndex + 1 }}<span v-if="stageName(table.id, rowIndex + 1)" class="stage-tip" aria-hidden="true">{{ stageName(table.id, rowIndex + 1) }}</span></i>
          <span class="club">
            <TeamCrest :src="teams.logo(row.teamId)" :name="clubName(row)" :size="28" />
            <span>
              <b :title="clubName(row)">{{ clubName(row) }}</b>
              <span class="form-inline">
                <StandingForm :form="row.form" />
              </span>
              <small>И {{ row.played }} · В {{ row.wins }} · Н {{ row.draws }} · П {{ row.losses }} · {{ row.goalsFor }}:{{ row.goalsAgainst }}</small>
            </span>
          </span>
          <span class="pts"><b>{{ row.points }}</b><small>очк.</small></span>
        </RouterLink>
      </div>
      <p class="legend">{{ table.mutualForfeit ? FORM_LEGEND + ' ' + MUTUAL_LEGEND : FORM_LEGEND }}</p>
    </section>
  </div>
</template>

<style scoped>
.groups { display: grid; gap: 1rem; min-width: 0; }
.group h3 {
  margin: 0 0 0.35rem;
  color: var(--navy);
  font-size: 0.95rem;
  letter-spacing: 0.04em;
}
.desk {
  display: grid;
  grid-template-columns: calc(2.2rem + var(--standing-row-inset)) minmax(0, 1fr) 2rem 2rem 2rem 2rem var(--standing-goals) var(--standing-points) var(--standing-form-track);
  box-sizing: border-box;
  padding: 0;
  min-width: 0;
}
.line {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
  min-height: 2.7rem;
  padding: 0.2rem 0;
  border-bottom: 1px solid var(--line);
  color: inherit;
  text-decoration: none;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-feature-settings: "tnum";
}
.line.head {
  min-height: 2rem;
  color: var(--muted);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
/* The name column is the wide track. «Команда» sits on its left edge, with the names. */
.line.head > span:nth-child(2) {
  text-align: left;
}
.line.mark { background: rgba(76, 180, 229, 0.08); }
.club {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  text-align: left;
}
.club-name { display: grid; min-width: 0; }
.club b {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 700;
}
.pts {
  width: var(--standing-points);
  min-width: var(--standing-points);
  max-width: var(--standing-points);
  justify-self: center;
  text-align: center;
  font-weight: 800;
  color: var(--navy);
}
.form-col {
  display: flex;
  justify-content: flex-end;
  justify-self: end;
  align-items: flex-start;
  box-sizing: border-box;
  width: calc(var(--standing-form-col) + var(--standing-row-inset));
  min-width: calc(var(--standing-form-col) + var(--standing-row-inset));
  max-width: calc(var(--standing-form-col) + var(--standing-row-inset));
  padding-right: var(--standing-row-inset);
  text-align: right;
  white-space: nowrap;
}
.line.head .form-col { align-items: center; }
.line.head .form-col span { margin-left: auto; }
.form-inline { display: none; }
.line > span:first-child {
  box-sizing: border-box;
  padding-left: var(--standing-row-inset);
}
.line.head span { white-space: nowrap; }
.legend { margin: 0.45rem 0 0; color: var(--muted); font-size: 0.78rem; line-height: 1.35; }
.rank {
  position: relative;
  width: 1.45rem;
  height: 1.45rem;
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  font-style: normal;
  font-weight: 800;
  font-size: 0.75rem;
  color: var(--muted);
  background: #eef2f6;
}
.rank.ice { background: var(--ice); color: var(--navy); }
.line, .mrow { color: #00205b; }
.line.q, .mrow.q {
  background: var(--q-row);
  box-shadow: inset var(--q-bar-width, 0px) 0 0 var(--q-bar, transparent);
}
.rank.q {
  background: var(--q-circle);
  color: var(--q-digit, #00205b);
  border: var(--q-stroke-width, 0px) solid var(--q-stroke, transparent);
}
.phone { display: none; }
/* Section container is tourtable, and only the tournament table layout defines it.
   773–904px: drop В/Н/П and keep the 98px form. The name text is still at least ~140px.
   ≤772px: that text would fall under ~140px, so the same form sits under the name. */
@container tourtable (max-width: 904px) {
  .desk {
    grid-template-columns: var(--tour-table-compact-columns);
  }
  .desk .stat { display: none; }
  .desk .pts {
    width: auto;
    min-width: 0;
    max-width: 100%;
  }
  .desk .club b { min-width: 2rem; }
  .desk .line.head > span:nth-child(2) {
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: left;
  }
}
@container tourtable (max-width: 772px) {
  .desk { grid-template-columns: var(--tour-table-name-columns); }
  .desk .form-col { display: none; }
  .desk .form-inline {
    display: flex;
    flex-wrap: nowrap;
    align-items: flex-start;
    margin-top: 2px;
    --standing-form-slot: 16px;
    --standing-form-gap: 4px;
    --standing-form-col: calc(4 * var(--standing-form-slot) + 3 * var(--standing-form-gap));
  }
}
@media (max-width: 720px) {
  .desk { display: none; }
  .phone { display: grid; }
  .mrow {
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr) auto;
    column-gap: 6px;
    align-items: center;
    box-sizing: border-box;
    min-height: 44px;
    padding: 6px 12px 6px 12px;
    border-left: 4px solid transparent;
    border-bottom: 1px solid var(--line);
    color: inherit;
    text-decoration: none;
    min-width: 0;
  }
  .mrow.q {
    border-left-color: var(--q-bar);
    box-shadow: none;
  }
  .mrow .rank,
  .mrow .rank.q,
  .mrow .rank.ice {
    width: 22px;
    height: 22px;
    box-sizing: border-box;
    flex-shrink: 0;
  }
  .mrow .club b { white-space: normal; }
  .form-inline {
    display: flex;
    flex-wrap: nowrap;
    align-items: flex-start;
    margin-top: 2px;
  }
  .mrow small { display: block; color: #00205b; font-size: 0.72rem; }
  .mrow .pts { display: grid; justify-items: end; color: var(--navy); line-height: 1.1; }
  .mrow .pts small { font-weight: 700; }
  .rank.q {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--q-circle);
    color: var(--q-digit, #00205b);
    border: var(--q-stroke-width, 0px) solid var(--q-stroke, transparent);
  }
}
.rank:focus { outline: none; }
.rank:focus-visible {
  outline: 2px solid #4cb4e5;
  outline-offset: 2px;
}
.stage-tip {
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: calc(100% + 8px);
  transform: translateX(-50%);
  display: none;
  padding: 0.2rem 0.45rem;
  border-radius: 6px;
  background: #00205b;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  font-style: normal;
  line-height: 1.2;
  letter-spacing: 0;
  white-space: nowrap;
  pointer-events: none;
}
.rank:focus-visible:not(.tip-off) .stage-tip { display: block; }
</style>
