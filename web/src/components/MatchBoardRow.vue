<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import ForfeitName from './ForfeitName.vue'
import ScorePop from './ScorePop.vue'
import TeamCrest from './TeamCrest.vue'
import { useFavorites } from '../stores/favorites'

const props = withDefaults(defineProps<{
  to?: string
  match?: any
  homeName?: string
  awayName?: string
  homeLogo?: string | null
  awayLogo?: string | null
  homeScore?: string
  awayScore?: string
  scoreDim?: boolean
  popScore?: boolean
  penalty?: string
  homeWeight?: string
  awayWeight?: string
  showStar?: boolean
  tone?: string
  skeleton?: boolean
}>(), {
  to: '',
  match: null,
  homeName: '',
  awayName: '',
  homeLogo: null,
  awayLogo: null,
  homeScore: '',
  awayScore: '',
  scoreDim: false,
  popScore: false,
  penalty: '',
  homeWeight: '',
  awayWeight: '',
  showStar: false,
  tone: '',
  skeleton: false,
})

const fav = useFavorites()
const starTap = ref(0)

function tapStar() {
  if (!props.match?.id) return
  fav.toggleMatch(props.match.id)
  starTap.value += 1
}
</script>

<template>
  <div v-if="skeleton" class="board skel" aria-hidden="true">
    <div class="body">
      <span class="bone when"></span>
      <span class="bone home"></span>
      <span class="bone score"></span>
      <span class="bone away"></span>
      <span class="bone status"></span>
    </div>
  </div>
  <div v-else class="board" :class="[tone, { 'has-star': showStar }]">
    <button
      v-if="showStar"
      class="star"
      type="button"
      :class="{ on: fav.hasMatch(match?.id) }"
      :aria-label="fav.hasMatch(match?.id) ? 'Убрать из избранного' : 'В избранное'"
      @click.stop="tapStar"
    ><span class="star-glyph" :key="starTap" :class="{ 'star-tap': starTap }">★</span></button>
    <component :is="to ? RouterLink : 'div'" class="body" v-bind="to ? { to } : {}">
      <span class="when">
        <slot name="when" />
      </span>
      <span class="side home" :class="homeWeight">
        <ForfeitName :match="match" side="home" :name="homeName" align="end" text-class="n" />
        <span class="logo">
          <TeamCrest :src="homeLogo" :name="homeName" :size="40" />
        </span>
      </span>
      <span class="sc" :class="{ dim: scoreDim }">
        <span class="line">
          <span class="gh">
            <span class="fit">
              <span class="num">
                <ScorePop v-if="popScore && !scoreDim" :value="homeScore" />
                <template v-else>{{ homeScore }}</template>
              </span>
              <span class="ghost" aria-hidden="true">{{ awayScore }}</span>
            </span>
          </span>
          <span class="sep">:</span>
          <span class="ga">
            <span class="fit">
              <span class="num">
                <ScorePop v-if="popScore && !scoreDim" :value="awayScore" />
                <template v-else>{{ awayScore }}</template>
              </span>
              <span class="ghost" aria-hidden="true">{{ homeScore }}</span>
            </span>
          </span>
        </span>
        <small v-if="penalty" class="pens">{{ penalty }}</small>
      </span>
      <span class="side away" :class="awayWeight">
        <span class="logo">
          <TeamCrest :src="awayLogo" :name="awayName" :size="40" />
        </span>
        <ForfeitName :match="match" side="away" :name="awayName" text-class="n" />
      </span>
      <span class="status">
        <slot name="status" />
      </span>
    </component>
  </div>
</template>

<style scoped>
.board {
  position: relative;
  container: matchboard / inline-size;
  min-width: 0;
  max-width: 100%;
  background: #fff;
  border-top: 1px solid var(--line);
  color: inherit;
}
.board.live { box-shadow: inset 3px 0 0 var(--status-live); background: #fff7f5; }
.board.paused { box-shadow: inset 3px 0 0 var(--status-warn); background: #fffaf1; }
.board.cancelled { color: var(--muted); }
.star {
  position: absolute;
  z-index: 1;
  left: 20px;
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  border: 0;
  padding: 0;
  background: transparent;
  color: #c5ced8;
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
}
.star.on { color: var(--ice); }
.body {
  display: grid;
  grid-template-columns: minmax(0, 120px) minmax(40px, 1fr) auto minmax(40px, 1fr) minmax(0, 120px);
  grid-template-areas: "when home score away status";
  align-items: center;
  box-sizing: border-box;
  min-height: 96px;
  padding: 0 20px;
  color: inherit;
  text-decoration: none;
  min-width: 0;
}
.body:hover { color: inherit; }
.when { grid-area: when; }
.home { grid-area: home; }
.sc { grid-area: score; }
.away { grid-area: away; }
.status { grid-area: status; }
.when {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 0.12rem;
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: 0.8125rem;
  line-height: 1.25;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.has-star .when { padding-left: 22px; }
.when :deep(b) { color: var(--navy); font-weight: 800; }
.when :deep(.tb),
.when :deep(p) {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.side {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-weight: 700;
}
.side.home { justify-content: flex-end; text-align: right; }
.side.away { justify-content: flex-start; text-align: left; padding-right: 8px; }
.side.win { font-weight: 800; }
.side.win :deep(.name-text) { font-weight: 800; }
.side.lose { color: var(--muted); font-weight: 600; }
.side.lose :deep(.name-text) { color: var(--muted); font-weight: 600; }
.side.own :deep(.name-text) { font-weight: 800; color: var(--navy); }
.side :deep(.name-stack) {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
}
.side :deep(.name-stack > .name-text) {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: normal;
  word-break: keep-all;
  overflow-wrap: normal;
  hyphens: none;
  -webkit-hyphens: none;
  font-size: 1rem;
  line-height: 1.25;
}
.logo {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: var(--accent-soft, #eef3f8);
  box-shadow: inset 0 0 0 1px var(--line-strong);
}
.logo :deep(img.team-crest) {
  width: 28px !important;
  height: 28px !important;
  min-width: 28px;
  min-height: 28px;
  padding: 0;
  background: transparent;
  box-shadow: none;
}
.logo :deep(.team-crest--fallback) {
  width: 40px !important;
  height: 40px !important;
  min-width: 40px;
  min-height: 40px;
  border-radius: 50%;
  background: transparent;
  box-shadow: none;
}
.sc {
  justify-self: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
  width: max-content;
  max-width: 100%;
  min-width: 0;
  margin-inline: 14px;
  padding: 0;
  text-align: center;
  font-family: var(--font-display);
  font-size: clamp(2.1rem, 5vw, 3.1rem);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.sc.dim { color: #9aa6bd; font-weight: 600; }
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
.pens {
  display: block;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  align-self: stretch;
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: center;
  font-size: 12px;
  letter-spacing: normal;
  font-weight: 600;
  line-height: 1.2;
  color: var(--muted);
}
.status {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  justify-self: end;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}
.status :deep(*) {
  min-width: 0;
}
.bone {
  display: block;
  height: 12px;
  border-radius: 999px;
  background: linear-gradient(90deg, #e8eef5 25%, #f7f9fb 50%, #e8eef5 75%);
  background-size: 200% 100%;
}
.bone.when { width: 72px; }
.bone.home { width: 70%; justify-self: end; }
.bone.away { width: 70%; }
.bone.score { width: 72px; justify-self: center; }
.bone.status { width: 64px; justify-self: end; }
.skel .body { pointer-events: none; }

/* Wide enough for a two-word line beside the logo. Side columns stay equal, so the colon stays centered. */
@container matchboard (min-width: 940px) {
  .body {
    grid-template-columns: minmax(0, 120px) minmax(280px, 1fr) auto minmax(280px, 1fr) minmax(0, 120px);
  }
}

/* A card just over 640px still has the 120px columns and a two-digit score.
   16px type is wider than the name column, so the clamp cuts a word.
   12px fits the longest word; the team tracks take that room and the side columns shrink together. */
@container matchboard (min-width: 640px) and (max-width: 819px) {
  .body {
    grid-template-columns: minmax(0, 120px) minmax(156px, 1fr) auto minmax(156px, 1fr) minmax(0, 120px);
  }
  .side :deep(.name-stack > .name-text) {
    font-size: 12px;
    white-space: normal;
    word-break: keep-all;
    overflow-wrap: normal;
  }
}

/* Narrower than 640px: time and status on top. Wider cards keep the 120px columns. */
@container matchboard (max-width: 639px) {
  .star {
    left: 12px;
    top: 12px;
    transform: none;
    width: 18px;
    height: 18px;
    font-size: 14px;
    color: #9aa7b8;
  }
  .star.on { color: #4cb4e5; }
  .star::before {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    width: 44px;
    height: 44px;
    transform: translate(-50%, -50%);
  }
  .body {
    grid-template-columns: minmax(26px, 1fr) auto minmax(26px, 1fr);
    grid-template-areas:
      "when when status"
      "home score away";
    row-gap: 8px;
    min-height: 0;
    padding: 12px var(--card-pad) 14px;
  }
  .has-star .when { padding-left: 20px; }
  .when, .status { align-self: center; }
  .side { gap: 4px; }
  .side.away { padding-right: 0; }
  .side :deep(.name-stack > .name-text) {
    font-size: 12px;
    white-space: normal;
    word-break: keep-all;
    overflow-wrap: normal;
    hyphens: none;
    -webkit-hyphens: none;
  }
  .logo {
    width: 26px;
    height: 26px;
    flex-basis: 26px;
  }
  .logo :deep(img.team-crest) {
    width: 18px !important;
    height: 18px !important;
    min-width: 18px;
    min-height: 18px;
  }
  .logo :deep(.team-crest--fallback) {
    width: 26px !important;
    height: 26px !important;
    min-width: 26px;
    min-height: 26px;
    font-size: 10px !important;
  }
  .sc {
    width: max-content;
    min-width: 0;
    margin-inline: 0;
    padding-inline: 5px;
    font-size: 24px;
    letter-spacing: 0;
  }
  .bone { height: 10px; }
  .bone.score { width: 48px; }
}

/* A 375 carousel slide is narrower than one team word beside the logo.
   The logo sits above the name so the word stays whole. Wider variant A rows keep logo and name in a row. */
@container matchboard (max-width: 280px) {
  .side {
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 4px;
  }
  .side.home { flex-direction: column-reverse; }
  .side :deep(.name-stack),
  .side :deep(.name-stack.end) {
    align-items: center;
    text-align: center;
    width: 100%;
  }
}
</style>
