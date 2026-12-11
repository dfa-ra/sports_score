<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { presentMatchRow, type MatchRowSource } from '../lib/matchRow'
import { useFavorites } from '../stores/favorites'

const props = withDefaults(defineProps<{
  to?: string
  match?: MatchRowSource | null
  homeName?: string
  awayName?: string
  homeLogo?: string | null
  awayLogo?: string | null
  showStar?: boolean
  showBadge?: boolean
  showResult?: boolean
  highlightTeamId?: string | null
  timeOnly?: boolean
  carousel?: boolean
  skeleton?: boolean
}>(), {
  to: '',
  match: null,
  homeName: '',
  awayName: '',
  homeLogo: null,
  awayLogo: null,
  showStar: false,
  showBadge: false,
  showResult: false,
  highlightTeamId: null,
  timeOnly: false,
  carousel: false,
  skeleton: false,
})

const fav = useFavorites()
const homeBroken = ref(false)
const awayBroken = ref(false)

const model = computed(() => presentMatchRow(props.match, {
  homeName: props.homeName,
  awayName: props.awayName,
  homeLogo: props.homeLogo,
  awayLogo: props.awayLogo,
  showBadge: props.showBadge,
  showResult: props.showResult,
  highlightTeamId: props.highlightTeamId,
  timeOnly: props.timeOnly,
}))

const href = computed(() => {
  if (props.to) return props.to
  if (props.match?.id) return `/matches/${props.match.id}`
  return ''
})

const starred = computed(() => fav.hasMatch(props.match?.id))

function tapStar() {
  if (!props.match?.id) return
  fav.toggleMatch(props.match.id)
}
</script>

<template>
  <div v-if="skeleton" class="board skel" :class="{ carousel }" aria-hidden="true">
    <div class="body">
      <span class="bone when"></span>
      <span class="bone side"></span>
      <span class="bone score"></span>
      <span class="bone side"></span>
      <span class="bone aside"></span>
    </div>
  </div>
  <div
    v-else
    class="board"
    :class="{ 'has-star': showStar, live: model.live, carousel }"
  >
    <component :is="href ? RouterLink : 'div'" class="body" v-bind="href ? { to: href } : {}">
      <button
        v-if="showStar"
        class="star"
        type="button"
        :class="{ on: starred }"
        :aria-label="starred ? 'Убрать из избранного' : 'В избранное'"
        @click.prevent.stop="tapStar"
      >★</button>
      <span class="when">
        <b v-if="model.dateLabel" class="date">{{ model.dateLabel }}</b>
        <span v-if="model.timeLabel" class="time">{{ model.timeLabel }}</span>
      </span>
      <span class="side home">
        <span class="logo">
          <img
            v-if="model.homeLogo && !homeBroken"
            :src="model.homeLogo"
            alt=""
            width="28"
            height="28"
            @error="homeBroken = true"
          />
          <span v-else class="letters">{{ model.homeInitials }}</span>
        </span>
        <span class="name" :class="{ dim: model.homeDim }" :title="model.homeName">{{ model.homeName }}</span>
        <b class="pts" :class="{ dim: model.homeDim || model.dashed }">{{ model.homeScore }}</b>
      </span>
      <span class="mid" :class="{ dim: model.dashed }">
        <span class="line">
          <span class="gh">
            <span class="fit">
              <span class="num" :class="{ dim: model.homeDim || model.dashed }">{{ model.homeScore }}</span>
              <span class="ghost" aria-hidden="true">{{ model.awayScore }}</span>
            </span>
          </span>
          <span class="sep">:</span>
          <span class="ga">
            <span class="fit">
              <span class="num" :class="{ dim: model.awayDim || model.dashed }">{{ model.awayScore }}</span>
              <span class="ghost" aria-hidden="true">{{ model.homeScore }}</span>
            </span>
          </span>
        </span>
        <small v-if="model.penalty" class="pens">{{ model.penalty }}</small>
      </span>
      <span class="side away">
        <span class="logo">
          <img
            v-if="model.awayLogo && !awayBroken"
            :src="model.awayLogo"
            alt=""
            width="28"
            height="28"
            @error="awayBroken = true"
          />
          <span v-else class="letters">{{ model.awayInitials }}</span>
        </span>
        <span class="name" :class="{ dim: model.awayDim }" :title="model.awayName">{{ model.awayName }}</span>
        <b class="pts" :class="{ dim: model.awayDim || model.dashed }">{{ model.awayScore }}</b>
      </span>
      <span class="aside">
        <span v-if="model.showBadge" class="tbadge" :title="model.badge">{{ model.badge }}</span>
        <span class="aside-line">
          <i v-if="model.result" class="mark" :class="model.resultKind">{{ model.result }}</i>
          <span v-if="model.asideText" class="aside-text">{{ model.asideText }}</span>
          <span
            v-if="model.chip"
            class="chip"
            :class="model.chip.kind"
            :aria-label="model.chip.label"
          >
            <i v-if="model.chip.kind === 'live'" class="dot" aria-hidden="true"></i>
            {{ model.chip.text }}
          </span>
        </span>
      </span>
      <span class="mob">
        <span class="mmeta">
          <span v-if="model.showBadge" class="tbadge" :title="model.badge">{{ model.badge }}</span>
          <span v-if="model.mobileMeta" class="mwhen">{{ model.mobileMeta }}</span>
        </span>
        <span class="mstatus">
          <i v-if="model.result" class="mark" :class="model.resultKind">{{ model.result }}</i>
          <span
            v-if="model.chip"
            class="chip"
            :class="model.chip.kind"
            :aria-label="model.chip.label"
          >
            <i v-if="model.chip.kind === 'live'" class="dot" aria-hidden="true"></i>
            {{ model.chip.text }}
          </span>
          <span v-else-if="model.mobileStatus" class="mword">{{ model.mobileStatus }}</span>
        </span>
      </span>
    </component>
  </div>
</template>

<style scoped>
.board {
  min-width: 0;
  max-width: 100%;
  background: #fff;
  border-top: 1px solid var(--line);
  color: inherit;
}
.board.live { background: rgba(229, 72, 77, 0.05); }
.body {
  display: grid;
  /* Equal 128px sides from 721px. The star shares the left track with the kickoff. */
  grid-template-columns: 128px 1fr auto 1fr 128px;
  column-gap: 8px;
  align-items: center;
  box-sizing: border-box;
  min-height: 60px;
  padding: 12px var(--card-pad);
  color: inherit;
  text-decoration: none;
  min-width: 0;
}
.body:hover { background: #f5f8fc; color: inherit; }
.body:focus-visible {
  outline: 2px solid #4cb4e5;
  outline-offset: -2px;
}
.star {
  grid-column: 1;
  grid-row: 1;
  position: relative;
  z-index: 1;
  width: 16px;
  height: 16px;
  justify-self: start;
  align-self: center;
  border: 0;
  padding: 0;
  background: transparent;
  color: #c5ced8;
  font-size: 14px;
  line-height: 16px;
  cursor: pointer;
}
.star.on { color: #4cb4e5; }
.when {
  grid-column: 1;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  line-height: 1.15;
}
.has-star .when { padding-left: 22px; }
.side.home { grid-column: 2; grid-row: 1; }
.mid { grid-column: 3; grid-row: 1; }
.side.away { grid-column: 4; grid-row: 1; }
.aside { grid-column: 5; grid-row: 1; }
.date {
  color: #00205b;
  font-size: 14px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.time {
  color: #5c6d82;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.side {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.side.home { flex-direction: row-reverse; justify-content: flex-start; }
.side.home .name { text-align: right; }
.name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #00205b;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.2;
}
.name.dim { color: #8a99ad; }
.logo {
  width: 28px;
  height: 28px;
  flex: 0 0 28px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: rgba(76, 180, 229, 0.16);
}
.logo img {
  width: 28px;
  height: 28px;
  object-fit: contain;
  display: block;
}
.letters {
  color: #00205b;
  font-size: 10px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0.02em;
}
.mid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: baseline;
  justify-self: center;
  gap: 0 1px;
  color: #00205b;
  font-size: 26px;
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.line {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  width: max-content;
  max-width: 100%;
  min-width: 0;
}
.fit {
  display: inline-grid;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.fit > span { grid-area: 1 / 1; }
.gh .fit { justify-items: end; }
.ga .fit { justify-items: start; }
.num, .ghost { white-space: nowrap; }
.ghost {
  visibility: hidden;
  pointer-events: none;
  user-select: none;
}
.sep { text-align: center; }
.mid .num.dim,
.mid.dim { color: #8a99ad; }
.pens {
  flex: 1 0 100%;
  text-align: center;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  color: #5c6d82;
}
.pts { display: none; }
.aside {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 2px;
  width: 128px;
  max-width: 128px;
  justify-self: end;
  min-width: 0;
}
.aside-line {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  min-width: 0;
}
.aside-text {
  color: #5c6d82;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.25;
  text-align: right;
}
.tbadge {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(76, 180, 229, 0.16);
  color: #00205b;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.4;
  font-style: normal;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  border-radius: 999px;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 800;
  line-height: 1.4;
  font-style: normal;
  white-space: nowrap;
}
.chip.live {
  background: rgba(229, 72, 77, 0.12);
  color: #e5484d;
}
.chip .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e5484d;
  flex: 0 0 auto;
}
.chip.postponed {
  background: #fcf0d6;
  color: #85560a;
}
.chip.forfeit {
  background: #e5484d;
  color: #fff;
}
.mark {
  width: 18px;
  height: 18px;
  display: inline-grid;
  place-items: center;
  border-radius: 4px;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  font-style: normal;
  flex: 0 0 auto;
}
.mark.win { background: #1b8a4a; }
.mark.draw { background: #c47b00; }
.mark.loss { background: #e5484d; }
.mob { display: none; }
.bone {
  display: block;
  height: 12px;
  border-radius: 999px;
  background: linear-gradient(90deg, #e8eef5 25%, #f7f9fb 50%, #e8eef5 75%);
  background-size: 200% 100%;
}
.bone.when { width: 48px; }
.bone.side { width: 70%; }
.bone.side:nth-child(2) { justify-self: end; }
.bone.score { width: 48px; justify-self: center; }
.bone.aside { width: 72px; justify-self: end; }
.skel .body { min-height: 60px; pointer-events: none; }

@media (max-width: 720px) {
  .body,
  .has-star .body {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 8px;
    min-height: 0;
    align-items: stretch;
  }
  .has-star .body { grid-template-columns: 16px minmax(0, 1fr); }
  .when,
  .mid,
  .aside { display: none; }
  .star { grid-column: 1; grid-row: 1; align-self: center; justify-self: center; }
  .side.home,
  .side.away { grid-column: 1 / -1; }
  .mob {
    display: flex;
    grid-column: 1 / -1;
    grid-row: 1;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }
  .has-star .mob { grid-column: 2; grid-row: 1; }
  .side.home { grid-row: 2; }
  .side.away { grid-row: 3; }
  .mmeta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 6px;
    min-width: 0;
    color: #5c6d82;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
  }
  .mstatus {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: flex-end;
    gap: 4px;
    max-width: 46%;
  }
  .mword {
    color: #5c6d82;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }
  .side {
    grid-column: 1 / -1;
    justify-content: flex-start;
  }
  .side.home { flex-direction: row; justify-content: flex-start; }
  .side .name,
  .side.home .name {
    flex: 1 1 auto;
    overflow: visible;
    text-overflow: unset;
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: left;
  }
  .logo,
  .logo img {
    width: 24px;
    height: 24px;
    flex-basis: 24px;
  }
  .pts {
    display: block;
    margin-left: auto;
    flex: 0 0 auto;
    color: #00205b;
    font-size: 20px;
    font-weight: 800;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .pts.dim { color: #8a99ad; }
  .skel .body { min-height: 90px; }
}

.board.carousel .body,
.board.carousel.has-star .body {
  grid-template-columns: minmax(0, 1fr);
  row-gap: 8px;
  min-height: 0;
  align-items: stretch;
}
.board.carousel.has-star .body { grid-template-columns: 16px minmax(0, 1fr); }
.board.carousel .when,
.board.carousel .mid,
.board.carousel .aside { display: none; }
.board.carousel .star { grid-column: 1; grid-row: 1; align-self: center; justify-self: center; }
.board.carousel .side.home,
.board.carousel .side.away { grid-column: 1 / -1; }
.board.carousel .mob {
  display: flex;
  grid-column: 1 / -1;
  grid-row: 1;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.board.carousel.has-star .mob { grid-column: 2; grid-row: 1; }
.board.carousel .side.home { grid-row: 2; }
.board.carousel .side.away { grid-row: 3; }
.board.carousel .mmeta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
  color: #5c6d82;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
}
.board.carousel .mstatus {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  max-width: 46%;
}
.board.carousel .mword {
  color: #5c6d82;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.board.carousel .side {
  grid-column: 1 / -1;
  justify-content: flex-start;
}
.board.carousel .side.home { flex-direction: row; }
.board.carousel .side .name,
.board.carousel .side.home .name {
  flex: 1 1 auto;
  overflow: visible;
  text-overflow: unset;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: left;
}
.board.carousel .logo,
.board.carousel .logo img {
  width: 24px;
  height: 24px;
  flex-basis: 24px;
}
.board.carousel .pts {
  display: block;
  margin-left: auto;
  flex: 0 0 auto;
  color: #00205b;
  font-size: 20px;
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.board.carousel .pts.dim { color: #8a99ad; }
</style>
