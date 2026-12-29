<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api/client'
import NewYearGarland from '../components/NewYearGarland.vue'
import PlayerAvatar from '../components/PlayerAvatar.vue'
import TeamCrest from '../components/TeamCrest.vue'
import { countLabel } from '../lib/homeOverview'
import {
  RECAP_FINAL_THANKS,
  RECAP_FINAL_TITLE,
  RECAP_SCOPE_NOTE,
  comebackBallWord,
  gameMinute,
  recapCharacterLayout,
  recapClutchCaption,
  recapClutchGoals,
  recapCommonScoreLine,
  recapFairPlayCaption,
  recapFairPlaySub,
  recapFairPlayValue,
  recapFinite,
  recapHasCharacter,
  recapHatTricksCaption,
  recapHatTricksTag,
  recapHatTricksValue,
  recapHotDayCaption,
  recapHotDayLine,
  recapIronManCaption,
  recapIsEmpty,
  recapNameParts,
  recapRateLabel,
  recapSameMatch,
  recapNb,
  recapScore,
  recapScorerMeta,
  recapSlides,
  recapSniperCaption,
  recapStatBits,
  recapSniperMeta,
  recapSniperValue,
  recapTeamsLine,
  type RecapPayload,
  type RecapSlide,
} from '../lib/recapSlides'
import { copyText } from '../lib/useCopy'

withDefaults(defineProps<{
  overSite?: boolean
}>(), {
  overSite: false,
})

const router = useRouter()
const loading = ref(true)
const failed = ref(false)
const payload = ref<RecapPayload | null>(null)
const index = ref(0)
const toast = ref('')
const touchX = ref<number | null>(null)
const slideDir = ref<'fwd' | 'back'>('fwd')
const moving = ref(false)
const wideQuery = '(min-width: 900px)'
const wide = ref(typeof window !== 'undefined' && window.matchMedia(wideQuery).matches)
let wideMedia: MediaQueryList | null = null
let toastTimer = 0

const slides = computed(() => recapSlides(payload.value))
const slide = computed<RecapSlide | null>(() => slides.value[index.value] || null)
const empty = computed(() => !loading.value && !failed.value && recapIsEmpty(payload.value))
const bgClass = computed(() => {
  const id = slide.value?.id
  if (id === 'summary') return 'bg1'
  if (id === 'attack') return 'bg2'
  if (id === 'timing') return 'bg3'
  if (id === 'teams') return 'bg4'
  if (id === 'matches') return 'bg5'
  if (id === 'character') return 'bg7'
  if (id === 'personal') return 'bg2'
  return 'bg6'
})
const scorers = computed(() => payload.value?.attack?.topScorers || [])
const scorer1 = computed(() => scorers.value[0] || null)
const scorer2 = computed(() => scorers.value[1] || null)
const scorer3 = computed(() => scorers.value[2] || null)
const buckets = computed(() => payload.value?.goalsByTime?.buckets || [])
const timingPeak = computed(() => Math.max(0, ...buckets.value.map((bucket) => recapFinite(bucket.goals) || 0)))
const perMatch = computed(() => recapRateLabel(payload.value?.summary?.goalsPerMatch))
const finalLine = computed(() => {
  const summary = payload.value?.summary
  if (!summary) return ''
  const parts: string[] = []
  const matches = recapFinite(summary.matchesPlayed)
  const goals = recapFinite(summary.goals)
  const teams = recapFinite(summary.teams)
  if (matches != null) parts.push(recapNb(matches, countLabel(matches, 'матч', 'матча', 'матчей')))
  if (goals != null) parts.push(recapNb(goals, countLabel(goals, 'гол', 'гола', 'голов')))
  if (teams != null) parts.push(recapNb(teams, countLabel(teams, 'команда', 'команды', 'команд')))
  return parts.join(' · ')
})
const mergedWin = computed(() => recapSameMatch(
  payload.value?.matchRecords?.biggestWin,
  payload.value?.matchRecords?.highestScoringMatch,
))
const commonScore = computed(() => recapCommonScoreLine(payload.value?.matchRecords?.mostCommonScore))
const goldSize = computed(() => (wide.value ? 88 : 64))
const sideSize = computed(() => (wide.value ? 72 : 52))
const chipSize = computed(() => (wide.value ? 40 : 32))
const duoChipSize = computed(() => (wide.value ? 40 : 32))
const bentoFace = computed(() => (wide.value ? 36 : 28))
const showCharacter = computed(() => recapHasCharacter(payload.value))
const characterLayout = computed(() => recapCharacterLayout(payload.value))
const clutchGoals = computed(() => recapClutchGoals(payload.value))
const hotDay = computed(() => payload.value?.funStats?.hottestDay || null)
const hotDayGoals = computed(() => recapFinite(hotDay.value?.goals))
const sniper = computed(() => payload.value?.funStats?.bestGoalsPerMatch || null)
const hatTricks = computed(() => payload.value?.funStats?.hatTricks || null)
const ironMan = computed(() => payload.value?.funStats?.ironMan || null)
const fairPlay = computed(() => payload.value?.funStats?.fairPlayTeam || null)

function barHeight(goals?: number | null) {
  const n = recapFinite(goals)
  if (!n || timingPeak.value <= 0) return '0px'
  return `${Math.max(10, Math.round((n / timingPeak.value) * 100))}px`
}

function peakBar(goals?: number | null) {
  const n = recapFinite(goals) || 0
  return timingPeak.value > 0 && n === timingPeak.value
}

function bucketTick(bucket: { fromMinute?: number | null; toMinute?: number | null; label?: string | null }) {
  if (bucket.toMinute == null) return '40+'
  if (bucket.fromMinute == null) return bucket.label || ''
  return String(bucket.fromMinute)
}

function person(name?: string | null) {
  return recapNameParts(name)
}

function syncWide() {
  wide.value = !!wideMedia?.matches
}

async function load() {
  loading.value = true
  failed.value = false
  try {
    const { data } = await api.get<RecapPayload>('/recap/2026')
    payload.value = data
    index.value = 0
  } catch {
    payload.value = null
    failed.value = true
  } finally {
    loading.value = false
  }
}

function goHome() {
  router.push('/')
}

function close() {
  const back = window.history.state && window.history.state.back
  if (back) router.back()
  else goHome()
}

function next() {
  if (index.value >= slides.value.length - 1) return
  slideDir.value = 'fwd'
  moving.value = true
  index.value += 1
}

function prev() {
  if (index.value <= 0) return
  slideDir.value = 'back'
  moving.value = true
  index.value -= 1
}

function onTap(event: MouseEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const x = event.clientX - box.left
  if (x < box.width * 0.32) prev()
  else next()
}

function onCardClick(event: MouseEvent) {
  const hit = event.target as HTMLElement | null
  if (hit?.closest('button, a, [role="button"]')) return
  if (wide.value) return
  onTap(event)
}

function onStageClick(event: MouseEvent) {
  if (wide.value) {
    if (event.target === event.currentTarget) close()
  }
}

function onTouchStart(event: TouchEvent) {
  touchX.value = event.changedTouches[0]?.clientX ?? null
}

function onTouchEnd(event: TouchEvent) {
  if (touchX.value == null) return
  const dx = (event.changedTouches[0]?.clientX ?? touchX.value) - touchX.value
  touchX.value = null
  if (dx <= -40) next()
  else if (dx >= 40) prev()
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'ArrowRight') next()
  if (event.key === 'ArrowLeft') prev()
  if (event.key === 'Escape') close()
}

async function copyLink() {
  const ok = await copyText(`${window.location.origin}/recap/2026`)
  toast.value = ok ? 'Ссылка скопирована' : 'Не удалось скопировать ссылку'
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 1800)
}

onMounted(() => {
  document.documentElement.classList.add('recap-lock')
  wideMedia = window.matchMedia(wideQuery)
  syncWide()
  wideMedia.addEventListener('change', syncWide)
  window.addEventListener('keydown', onKey)
  load()
})

onUnmounted(() => {
  document.documentElement.classList.remove('recap-lock')
  wideMedia?.removeEventListener('change', syncWide)
  window.removeEventListener('keydown', onKey)
  window.clearTimeout(toastTimer)
})
</script>

<template>
  <section class="recap" :class="{ overlay: overSite }">
    <div v-if="loading" class="stage skeleton-stage" aria-busy="true" aria-label="Загрузка итогов">
      <div class="card sk">
        <div class="bar"></div>
        <div class="bone wide"></div>
        <div class="bone"></div>
        <div class="bone short"></div>
      </div>
    </div>

    <div v-else-if="failed" class="stage" @click="onStageClick">
      <div class="card state" @click.stop>
        <p>Не удалось загрузить итоги года</p>
        <div class="state-actions">
          <button class="primary" type="button" @click="load">Повторить</button>
          <button class="secondary" type="button" @click="goHome">На главную</button>
        </div>
      </div>
    </div>

    <div v-else-if="empty" class="stage" @click="onStageClick">
      <div class="card state" @click.stop>
        <p>До встречи на паркете в новом сезоне!</p>
        <div class="state-actions">
          <button class="primary" type="button" @click="goHome">На главную</button>
        </div>
      </div>
    </div>

    <div
      v-else
      class="stage"
      @click="onStageClick"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <button class="side prev" type="button" aria-label="Назад" @click.stop="prev">‹</button>
      <article class="card" :class="bgClass" @click.stop="onCardClick">
        <div class="top">
          <div class="progress" aria-hidden="true">
            <i v-for="(item, slideIndex) in slides" :key="item.id" :class="{ on: slideIndex <= index }" />
          </div>
          <NewYearGarland v-if="slide?.id === 'final'" even inline />
          <div class="chrome">
            <img src="/brand/logo-mark.png" alt="" />
            <button class="x" type="button" aria-label="Закрыть" @click.stop="close">✕</button>
          </div>
        </div>
        <div class="pane">
        <Transition :name="slideDir === 'back' ? 'slide-back' : 'slide-fwd'" :css="moving">
        <div v-if="slide?.id === 'summary'" :key="'summary'" class="body">
          <p class="wm-num" aria-hidden="true">26</p>
          <div class="lead">
            <p class="kicker">Итоги 2026</p>
            <h1>Цифры года</h1>
            <p v-if="recapFinite(payload?.summary?.goals) != null" class="giant">{{ recapFinite(payload?.summary?.goals) }}</p>
            <p v-if="perMatch" class="sub">{{ perMatch }} голов за матч</p>
            <p class="note">{{ RECAP_SCOPE_NOTE }}</p>
          </div>
          <div class="stack">
            <div class="tiles">
              <div v-if="recapFinite(payload?.summary?.matchesPlayed) != null" class="glass">
                <b>{{ recapFinite(payload?.summary?.matchesPlayed) }}</b>
                <span>матчи</span>
              </div>
              <div v-if="recapFinite(payload?.summary?.players) != null" class="glass">
                <b>{{ recapFinite(payload?.summary?.players) }}</b>
                <span>игроки</span>
              </div>
              <div v-if="recapFinite(payload?.summary?.teams) != null" class="glass">
                <b>{{ recapFinite(payload?.summary?.teams) }}</b>
                <span>команды</span>
              </div>
              <div v-if="recapFinite(payload?.summary?.tournamentsCount) != null" class="glass">
                <b>{{ recapFinite(payload?.summary?.tournamentsCount) }}</b>
                <span>турниры</span>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="slide?.id === 'attack'" :key="'attack'" class="body attack">
          <p class="wm-num" aria-hidden="true">#1</p>
          <div class="lead">
            <p class="kicker">Атака</p>
            <h1>Герои атаки 2026</h1>
            <div class="podium" :class="{ solo: !scorer2 && !scorer3 }">
              <div v-if="scorer2" class="step silver">
                <PlayerAvatar
                  :src="scorer2.avatarUrl"
                  :name="scorer2.playerName"
                  :first-name="person(scorer2.playerName).firstName"
                  :last-name="person(scorer2.playerName).lastName"
                  :size="sideSize"
                />
                <span class="rank">#2</span>
                <b>{{ scorer2.playerName }}</b>
                <span v-if="scorer2.teamName">{{ scorer2.teamName }}</span>
                <span v-if="recapScorerMeta(scorer2)" class="meta stat-line">
                  <template v-for="(bit, i) in recapStatBits(recapScorerMeta(scorer2))" :key="bit">
                    <span v-if="i > 0" class="stat-sep"> · </span>
                    <span class="stat-bit">{{ bit }}</span>
                  </template>
                </span>
                <strong v-if="recapFinite(scorer2.goals) != null" class="haul">{{ recapFinite(scorer2.goals) }}</strong>
                <i class="riser" />
              </div>
              <div v-if="scorer1" class="step gold">
                <PlayerAvatar
                  :src="scorer1.avatarUrl"
                  :name="scorer1.playerName"
                  :first-name="person(scorer1.playerName).firstName"
                  :last-name="person(scorer1.playerName).lastName"
                  :size="goldSize"
                />
                <span class="rank">★ #1</span>
                <b>{{ scorer1.playerName }}</b>
                <span v-if="scorer1.teamName">{{ scorer1.teamName }}</span>
                <span v-if="recapScorerMeta(scorer1)" class="meta stat-line">
                  <template v-for="(bit, i) in recapStatBits(recapScorerMeta(scorer1))" :key="bit">
                    <span v-if="i > 0" class="stat-sep"> · </span>
                    <span class="stat-bit">{{ bit }}</span>
                  </template>
                </span>
                <strong v-if="recapFinite(scorer1.goals) != null" class="haul">{{ recapFinite(scorer1.goals) }}</strong>
                <i class="riser" />
              </div>
              <div v-if="scorer3" class="step bronze">
                <PlayerAvatar
                  :src="scorer3.avatarUrl"
                  :name="scorer3.playerName"
                  :first-name="person(scorer3.playerName).firstName"
                  :last-name="person(scorer3.playerName).lastName"
                  :size="sideSize"
                />
                <span class="rank">#3</span>
                <b>{{ scorer3.playerName }}</b>
                <span v-if="scorer3.teamName">{{ scorer3.teamName }}</span>
                <span v-if="recapScorerMeta(scorer3)" class="meta stat-line">
                  <template v-for="(bit, i) in recapStatBits(recapScorerMeta(scorer3))" :key="bit">
                    <span v-if="i > 0" class="stat-sep"> · </span>
                    <span class="stat-bit">{{ bit }}</span>
                  </template>
                </span>
                <strong v-if="recapFinite(scorer3.goals) != null" class="haul">{{ recapFinite(scorer3.goals) }}</strong>
                <i class="riser" />
              </div>
            </div>
          </div>
          <div class="stack">
            <div class="side-cards">
              <div v-if="payload?.attack?.topGoalContributions" class="glass compact person-chip">
                <PlayerAvatar
                  :src="payload.attack.topGoalContributions.avatarUrl"
                  :name="payload.attack.topGoalContributions.playerName"
                  :first-name="person(payload.attack.topGoalContributions.playerName).firstName"
                  :last-name="person(payload.attack.topGoalContributions.playerName).lastName"
                  :size="chipSize"
                />
                <div class="who">
                  <span>Гол + пас</span>
                  <b>{{ payload.attack.topGoalContributions.playerName }}</b>
                </div>
                <em v-if="recapFinite(payload.attack.topGoalContributions.total) != null">{{ recapFinite(payload.attack.topGoalContributions.total) }}</em>
              </div>
              <div v-if="payload?.attack?.topAssister" class="glass compact person-chip">
                <PlayerAvatar
                  :src="payload.attack.topAssister.avatarUrl"
                  :name="payload.attack.topAssister.playerName"
                  :first-name="person(payload.attack.topAssister.playerName).firstName"
                  :last-name="person(payload.attack.topAssister.playerName).lastName"
                  :size="chipSize"
                />
                <div class="who">
                  <span>Ассистент года</span>
                  <b>{{ payload.attack.topAssister.playerName }}</b>
                </div>
                <em v-if="recapFinite(payload.attack.topAssister.assists) != null">{{ recapFinite(payload.attack.topAssister.assists) }}</em>
              </div>
              <div v-if="payload?.goalRecords?.bestSingleMatchPerformance" class="glass compact person-chip">
                <PlayerAvatar
                  :src="payload.goalRecords.bestSingleMatchPerformance.avatarUrl"
                  :name="payload.goalRecords.bestSingleMatchPerformance.playerName"
                  :first-name="person(payload.goalRecords.bestSingleMatchPerformance.playerName).firstName"
                  :last-name="person(payload.goalRecords.bestSingleMatchPerformance.playerName).lastName"
                  :size="chipSize"
                />
                <div class="who">
                  <span>За 1 матч (рекорд)</span>
                  <b>{{ payload.goalRecords.bestSingleMatchPerformance.playerName }}</b>
                </div>
                <em v-if="recapFinite(payload.goalRecords.bestSingleMatchPerformance.goals) != null">{{ recapFinite(payload.goalRecords.bestSingleMatchPerformance.goals) }}</em>
              </div>
              <div v-if="payload?.attack?.topDuo" class="glass compact person-chip ice duo-chip">
                <div class="duo">
                  <PlayerAvatar
                    :src="payload.attack.topDuo.scorerAvatarUrl"
                    :name="payload.attack.topDuo.scorerName"
                    :first-name="person(payload.attack.topDuo.scorerName).firstName"
                    :last-name="person(payload.attack.topDuo.scorerName).lastName"
                    :size="duoChipSize"
                  />
                  <PlayerAvatar
                    :src="payload.attack.topDuo.assisterAvatarUrl"
                    :name="payload.attack.topDuo.assisterName"
                    :first-name="person(payload.attack.topDuo.assisterName).firstName"
                    :last-name="person(payload.attack.topDuo.assisterName).lastName"
                    :size="duoChipSize"
                  />
                </div>
                <div class="who">
                  <span>Связка года</span>
                  <b v-if="payload.attack.topDuo.scorerName" class="duo-name">{{ payload.attack.topDuo.scorerName }}</b>
                  <b v-if="payload.attack.topDuo.assisterName" class="duo-name">{{ payload.attack.topDuo.assisterName }}</b>
                </div>
                <em v-if="recapFinite(payload.attack.topDuo.goalsTogether) != null">{{ recapFinite(payload.attack.topDuo.goalsTogether) }}</em>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="slide?.id === 'timing'" :key="'timing'" class="body">
          <div class="lead">
            <p class="kicker">Время</p>
            <h1>Когда летят голы</h1>
            <div v-if="buckets.length" class="glass hist">
              <div class="hist-plot">
                <div v-for="bucket in buckets" :key="bucket.label || bucket.fromMinute || 'bucket'" class="bar-col">
                  <span class="n">{{ recapFinite(bucket.goals) || 0 }}</span>
                  <i :class="{ peak: peakBar(bucket.goals) }" :style="{ height: barHeight(bucket.goals) }" />
                  <span class="t">{{ bucketTick(bucket) }}</span>
                </div>
              </div>
            </div>
          </div>
          <div class="stack">
            <div v-if="payload?.goalsByTime?.firstHalfShare != null || payload?.goalsByTime?.secondHalfShare != null" class="glass halves">
              <div class="half-track">
                <i class="h1" :style="{ flexGrow: recapFinite(payload?.goalsByTime?.firstHalfShare) || 0 }" />
                <i class="h2" :style="{ flexGrow: recapFinite(payload?.goalsByTime?.secondHalfShare) || 0 }" />
              </div>
              <div class="half-legend">
                <span v-if="payload?.goalsByTime?.firstHalfShare != null" class="stat-bit">{{ recapNb(recapNb('1-й', 'тайм'), `${payload.goalsByTime.firstHalfShare}%`) }}</span>
                <span v-if="payload?.goalsByTime?.secondHalfShare != null" class="stat-bit">{{ recapNb(recapNb('2-й', 'тайм'), `${payload.goalsByTime.secondHalfShare}%`) }}</span>
              </div>
              <p v-if="payload?.goalsByTime?.mostProductiveBucket" class="peak-line">
                🔥 Пик голов — {{ payload.goalsByTime.mostProductiveBucket.label }}
              </p>
            </div>
            <div v-if="payload?.goalRecords?.fastestGoal || payload?.goalRecords?.latestGoal" class="row">
              <div v-if="payload?.goalRecords?.fastestGoal" class="glass compact person-chip timed">
                <PlayerAvatar
                  :src="payload.goalRecords.fastestGoal.avatarUrl"
                  :name="payload.goalRecords.fastestGoal.playerName"
                  :first-name="person(payload.goalRecords.fastestGoal.playerName).firstName"
                  :last-name="person(payload.goalRecords.fastestGoal.playerName).lastName"
                  :size="chipSize"
                />
                <div class="who">
                  <span>⚡ Быстрейший</span>
                  <b>{{ payload.goalRecords.fastestGoal.playerName }}</b>
                  <span v-if="recapTeamsLine(payload.goalRecords.fastestGoal.homeTeamName, payload.goalRecords.fastestGoal.awayTeamName)">
                    {{ recapTeamsLine(payload.goalRecords.fastestGoal.homeTeamName, payload.goalRecords.fastestGoal.awayTeamName) }}
                  </span>
                  <em>{{ gameMinute(payload.goalRecords.fastestGoal.gameTimeSeconds) }}</em>
                </div>
              </div>
              <div v-if="payload?.goalRecords?.latestGoal" class="glass compact person-chip timed">
                <PlayerAvatar
                  :src="payload.goalRecords.latestGoal.avatarUrl"
                  :name="payload.goalRecords.latestGoal.playerName"
                  :first-name="person(payload.goalRecords.latestGoal.playerName).firstName"
                  :last-name="person(payload.goalRecords.latestGoal.playerName).lastName"
                  :size="chipSize"
                />
                <div class="who">
                  <span>🔔 Позднейший</span>
                  <b>{{ payload.goalRecords.latestGoal.playerName }}</b>
                  <span v-if="recapTeamsLine(payload.goalRecords.latestGoal.homeTeamName, payload.goalRecords.latestGoal.awayTeamName)">
                    {{ recapTeamsLine(payload.goalRecords.latestGoal.homeTeamName, payload.goalRecords.latestGoal.awayTeamName) }}
                  </span>
                  <em>{{ gameMinute(payload.goalRecords.latestGoal.gameTimeSeconds) }}</em>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="slide?.id === 'teams'" :key="'teams'" class="body">
          <div class="lead">
            <p class="kicker">Клубы</p>
            <h1>Команды и «Стена»</h1>
            <div v-if="payload?.teamRecords?.bestAttack" class="glass gold hero-person spread">
              <TeamCrest :src="payload.teamRecords.bestAttack.logoUrl" :name="payload.teamRecords.bestAttack.teamName" :size="40" />
              <div class="who">
                <span class="rank">Самая забивная команда</span>
                <b>{{ payload.teamRecords.bestAttack.teamName }}</b>
              </div>
              <strong v-if="recapFinite(payload.teamRecords.bestAttack.goals) != null" class="haul">{{ recapFinite(payload.teamRecords.bestAttack.goals) }}</strong>
            </div>
          </div>
          <div class="stack">
            <div v-if="payload?.teamRecords?.bestDefense" class="glass person-chip">
              <TeamCrest :src="payload.teamRecords.bestDefense.logoUrl" :name="payload.teamRecords.bestDefense.teamName" :size="36" />
              <div class="who">
                <span>🧱 Лучшая оборона</span>
                <b>{{ payload.teamRecords.bestDefense.teamName }}</b>
                <span v-if="recapRateLabel(payload.teamRecords.bestDefense.goalsAgainstAverage)" class="stat-bit">{{ recapNb(recapRateLabel(payload.teamRecords.bestDefense.goalsAgainstAverage), recapNb('за', 'матч')) }}</span>
              </div>
            </div>
            <div v-if="payload?.teamRecords?.longestWinStreak" class="glass person-chip">
              <TeamCrest :src="payload.teamRecords.longestWinStreak.logoUrl" :name="payload.teamRecords.longestWinStreak.teamName" :size="36" />
              <div class="who">
                <span>🔥 Серия побед</span>
                <b>{{ payload.teamRecords.longestWinStreak.teamName }}</b>
              </div>
              <em v-if="recapFinite(payload.teamRecords.longestWinStreak.streak) != null">{{ recapFinite(payload.teamRecords.longestWinStreak.streak) }}</em>
            </div>
            <div v-if="payload?.goalkeepersAndSaves?.mostCleanSheets" class="glass person-chip">
              <PlayerAvatar
                :src="payload.goalkeepersAndSaves.mostCleanSheets.avatarUrl"
                :name="payload.goalkeepersAndSaves.mostCleanSheets.playerName"
                :first-name="person(payload.goalkeepersAndSaves.mostCleanSheets.playerName).firstName"
                :last-name="person(payload.goalkeepersAndSaves.mostCleanSheets.playerName).lastName"
                :size="36"
              />
              <div class="who">
                <span>🧤 Сухие матчи</span>
                <b>{{ payload.goalkeepersAndSaves.mostCleanSheets.playerName }}</b>
              </div>
              <em v-if="recapFinite(payload.goalkeepersAndSaves.mostCleanSheets.cleanSheets) != null">{{ recapFinite(payload.goalkeepersAndSaves.mostCleanSheets.cleanSheets) }}</em>
            </div>
          </div>
        </div>

        <div v-else-if="slide?.id === 'matches'" :key="'matches'" class="body">
          <div class="lead">
            <p class="kicker">Паркет</p>
            <h1>Матчи и эмоции 2026</h1>
            <div v-if="payload?.matchRecords?.biggestWin" class="glass red board">
              <span>{{ mergedWin ? 'Крупнейшая победа · Самый результативный' : 'Крупнейшая победа' }}</span>
              <div class="match-sides">
                <div class="club">
                  <TeamCrest :src="payload.matchRecords.biggestWin.homeTeamLogoUrl" :name="payload.matchRecords.biggestWin.homeTeamName" :size="32" />
                  <b>{{ payload.matchRecords.biggestWin.homeTeamName }}</b>
                </div>
                <strong class="scoreline">{{ recapScore(payload.matchRecords.biggestWin.homeScore, payload.matchRecords.biggestWin.awayScore) }}</strong>
                <div class="club away">
                  <b>{{ payload.matchRecords.biggestWin.awayTeamName }}</b>
                  <TeamCrest :src="payload.matchRecords.biggestWin.awayTeamLogoUrl" :name="payload.matchRecords.biggestWin.awayTeamName" :size="32" />
                </div>
              </div>
            </div>
          </div>
          <div class="stack">
            <div v-if="payload?.matchRecords?.biggestComeback" class="glass board">
              <span>🔄 Камбэк года</span>
              <div class="match-sides">
                <div class="club">
                  <TeamCrest :src="payload.matchRecords.biggestComeback.homeTeamLogoUrl" :name="payload.matchRecords.biggestComeback.homeTeamName" :size="28" />
                  <b>{{ payload.matchRecords.biggestComeback.homeTeamName }}</b>
                </div>
                <strong class="scoreline sm">{{ recapScore(payload.matchRecords.biggestComeback.homeScore, payload.matchRecords.biggestComeback.awayScore) }}</strong>
                <div class="club away">
                  <b>{{ payload.matchRecords.biggestComeback.awayTeamName }}</b>
                  <TeamCrest :src="payload.matchRecords.biggestComeback.awayTeamLogoUrl" :name="payload.matchRecords.biggestComeback.awayTeamName" :size="28" />
                </div>
              </div>
              <span v-if="recapFinite(payload.matchRecords.biggestComeback.deficit) != null">
                с {{ recapFinite(payload.matchRecords.biggestComeback.deficit) }} {{ comebackBallWord(payload.matchRecords.biggestComeback.deficit) }}
              </span>
            </div>
            <div v-if="payload?.matchRecords?.highestScoringMatch && !mergedWin" class="glass board">
              <span>⚡ Самый результативный</span>
              <div class="match-sides">
                <div class="club">
                  <TeamCrest :src="payload.matchRecords.highestScoringMatch.homeTeamLogoUrl" :name="payload.matchRecords.highestScoringMatch.homeTeamName" :size="28" />
                  <b>{{ payload.matchRecords.highestScoringMatch.homeTeamName }}</b>
                </div>
                <strong class="scoreline sm">{{ recapScore(payload.matchRecords.highestScoringMatch.homeScore, payload.matchRecords.highestScoringMatch.awayScore) }}</strong>
                <div class="club away">
                  <b>{{ payload.matchRecords.highestScoringMatch.awayTeamName }}</b>
                  <TeamCrest :src="payload.matchRecords.highestScoringMatch.awayTeamLogoUrl" :name="payload.matchRecords.highestScoringMatch.awayTeamName" :size="28" />
                </div>
              </div>
            </div>
            <div v-if="commonScore || payload?.discipline?.totalYellowCards != null || payload?.discipline?.totalRedCards != null" class="row stats-row">
              <div v-if="commonScore" class="glass compact cards-tile">
                <span>Частый счёт</span>
                <b>{{ commonScore }}</b>
              </div>
              <div v-if="payload?.discipline?.totalYellowCards != null" class="glass compact cards-tile">
                <i class="card-chip yellow" aria-hidden="true" />
                <b>{{ payload.discipline.totalYellowCards }}</b>
                <span>жёлтые</span>
              </div>
              <div v-if="payload?.discipline?.totalRedCards != null" class="glass compact cards-tile">
                <i class="card-chip red" aria-hidden="true" />
                <b>{{ payload.discipline.totalRedCards }}</b>
                <span>красные</span>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="slide?.id === 'character' && showCharacter" :key="'character'" class="body character">
          <div class="lead">
            <p class="kicker">Характер</p>
            <h1>Валидол и характер 2026</h1>
          </div>
          <div class="bento" :class="{ 'no-hero': !characterLayout.hero }">
            <div v-if="characterLayout.hero === 'clutch'" class="glass bento-hero clutch">
              <p class="hero-wm" aria-hidden="true">{{ clutchGoals }}</p>
              <span class="bento-tag">🔥 Концовка · последние 2 мин</span>
              <div class="hero-main">
                <b class="hero-num">{{ clutchGoals }}</b>
                <span v-if="recapClutchCaption(clutchGoals)" class="bento-unit">{{ recapClutchCaption(clutchGoals) }}</span>
              </div>
            </div>
            <div v-else-if="characterLayout.hero === 'hotDay' && hotDay" class="glass bento-hero hot">
              <p v-if="hotDayGoals != null" class="hero-wm" aria-hidden="true">{{ hotDayGoals }}</p>
              <span class="bento-tag">📅 Самый горячий день</span>
              <div class="hero-main">
                <b v-if="hotDayGoals != null" class="hero-num">{{ hotDayGoals }}</b>
                <span v-if="recapHotDayCaption(hotDayGoals)" class="bento-unit">{{ recapHotDayCaption(hotDayGoals) }}</span>
                <span v-if="recapHotDayLine(hotDay)" class="hero-sub">{{ recapHotDayLine(hotDay) }}</span>
              </div>
            </div>
            <div class="bento-right">
              <div class="bento-cards">
                <div
                  v-for="tile in characterLayout.tiles"
                  :key="tile.id"
                  class="glass bento-tile"
                  :class="[tile.id, { wide: tile.wide }]"
                >
                  <template v-if="tile.id === 'sniper' && sniper">
                    <span class="bento-tag">⚡ Снайпер</span>
                    <div class="bento-row">
                      <div v-if="recapSniperValue(sniper)" class="bento-stat">
                        <em class="bento-num">{{ recapSniperValue(sniper) }}</em>
                        <span class="bento-unit">{{ recapSniperCaption() }}</span>
                      </div>
                      <div class="bento-face">
                        <PlayerAvatar
                          :src="sniper.avatarUrl"
                          :name="sniper.playerName"
                          :first-name="person(sniper.playerName).firstName"
                          :last-name="person(sniper.playerName).lastName"
                          :size="bentoFace"
                        />
                        <div class="bento-who">
                          <b>{{ sniper.playerName }}</b>
                          <span v-if="recapSniperMeta(sniper)" class="stat-line">
                            <template v-for="(bit, i) in recapStatBits(recapSniperMeta(sniper))" :key="bit">
                              <span v-if="i > 0" class="stat-sep"> · </span>
                              <span :class="bit.includes(' ') ? undefined : 'stat-bit'">{{ bit }}</span>
                            </template>
                          </span>
                        </div>
                      </div>
                    </div>
                  </template>
                  <template v-else-if="tile.id === 'hatTricks' && hatTricks">
                    <span class="bento-tag">{{ recapHatTricksTag(hatTricks) }}</span>
                    <div class="bento-row">
                      <div v-if="recapHatTricksValue(hatTricks)" class="bento-stat">
                        <em class="bento-num">{{ recapHatTricksValue(hatTricks) }}</em>
                        <span v-if="recapHatTricksCaption(hatTricks)" class="bento-unit">{{ recapHatTricksCaption(hatTricks) }}</span>
                      </div>
                      <div v-if="hatTricks.leader?.playerName" class="bento-face">
                        <PlayerAvatar
                          :src="hatTricks.leader.avatarUrl"
                          :name="hatTricks.leader.playerName"
                          :first-name="person(hatTricks.leader.playerName).firstName"
                          :last-name="person(hatTricks.leader.playerName).lastName"
                          :size="bentoFace"
                        />
                        <div class="bento-who">
                          <b>{{ hatTricks.leader.playerName }}</b>
                          <span v-if="hatTricks.leader.teamName">{{ hatTricks.leader.teamName }}</span>
                        </div>
                      </div>
                    </div>
                  </template>
                  <template v-else-if="tile.id === 'ironMan' && ironMan">
                    <span class="bento-tag">🦾 Железный человек</span>
                    <div class="bento-row">
                      <div v-if="recapFinite(ironMan.matches) != null" class="bento-stat">
                        <em class="bento-num">{{ recapFinite(ironMan.matches) }}</em>
                        <span v-if="recapIronManCaption(ironMan.matches)" class="bento-unit">{{ recapIronManCaption(ironMan.matches) }}</span>
                      </div>
                      <div class="bento-face">
                        <PlayerAvatar
                          :src="ironMan.avatarUrl"
                          :name="ironMan.playerName"
                          :first-name="person(ironMan.playerName).firstName"
                          :last-name="person(ironMan.playerName).lastName"
                          :size="bentoFace"
                        />
                        <div class="bento-who">
                          <b>{{ ironMan.playerName }}</b>
                          <span v-if="ironMan.teamName">{{ ironMan.teamName }}</span>
                        </div>
                      </div>
                    </div>
                  </template>
                  <template v-else-if="tile.id === 'fairPlay' && fairPlay">
                    <span class="bento-tag">😇 Fair Play года</span>
                    <div class="bento-row">
                      <div v-if="recapFairPlayValue(fairPlay)" class="bento-stat">
                        <em class="bento-num mint">{{ recapFairPlayValue(fairPlay) }}</em>
                        <span v-if="recapFairPlayCaption(fairPlay)" class="bento-unit">{{ recapFairPlayCaption(fairPlay) }}</span>
                      </div>
                      <div class="bento-face">
                        <TeamCrest :src="fairPlay.logoUrl" :name="fairPlay.teamName" :size="bentoFace" />
                        <div class="bento-who">
                          <b>{{ fairPlay.teamName }}</b>
                          <span v-if="recapFairPlaySub(fairPlay)" class="stat-bit">{{ recapFairPlaySub(fairPlay) }}</span>
                        </div>
                      </div>
                    </div>
                  </template>
                </div>
              </div>
              <div v-if="characterLayout.hotBar && hotDay" class="glass bento-tile hot-bar">
                <div class="bento-who">
                  <span class="bento-tag">📅 Самый горячий игровой день</span>
                  <b v-if="recapHotDayLine(hotDay)" class="stat-line">
                    <template v-for="(bit, i) in recapStatBits(recapHotDayLine(hotDay))" :key="bit">
                      <span v-if="i > 0" class="stat-sep"> · </span>
                      <span :class="bit.includes(' ') ? undefined : 'stat-bit'">{{ bit }}</span>
                    </template>
                  </b>
                </div>
                <div v-if="hotDayGoals != null" class="bento-stat">
                  <em class="bento-num ice">{{ hotDayGoals }}</em>
                  <span v-if="recapHotDayCaption(hotDayGoals)" class="bento-unit">{{ recapHotDayCaption(hotDayGoals) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="slide?.id === 'personal'" :key="'personal'" class="body">
          <div class="lead">
            <p class="kicker">Личное</p>
            <h1>Твой 2026</h1>
            <div class="glass gold hero-person">
              <div class="who">
                <b>{{ payload?.personal?.playerName }}</b>
                <span v-if="payload?.personal?.teamName">{{ payload.personal.teamName }}</span>
              </div>
            </div>
          </div>
          <div class="stack">
            <div class="tiles">
              <div v-if="recapFinite(payload?.personal?.appearances) != null" class="glass">
                <b>{{ recapFinite(payload?.personal?.appearances) }}</b>
                <span>матчи</span>
              </div>
              <div v-if="recapFinite(payload?.personal?.goals) != null" class="glass">
                <b>{{ recapFinite(payload?.personal?.goals) }}</b>
                <span>голы</span>
              </div>
              <div v-if="recapFinite(payload?.personal?.assists) != null" class="glass">
                <b>{{ recapFinite(payload?.personal?.assists) }}</b>
                <span>передачи</span>
              </div>
              <div v-if="payload?.personal?.bestMatch && recapFinite(payload.personal.bestMatch.goals) != null" class="glass">
                <b>{{ recapFinite(payload.personal.bestMatch.goals) }}</b>
                <span>лучший матч</span>
              </div>
            </div>
          </div>
        </div>

        <div v-else :key="'final'" class="body final">
          <div class="final-main">
            <div class="mark-wrap">
              <img class="final-mark" src="/brand/logo-mark.png" alt="" />
            </div>
            <p class="kicker">Лига ИТМО</p>
            <h1 class="greet">{{ RECAP_FINAL_TITLE }}</h1>
            <p class="thanks">{{ RECAP_FINAL_THANKS }}</p>
            <p v-if="finalLine" class="final-line">{{ finalLine }}</p>
          </div>
          <div class="final-actions">
            <button class="primary" type="button" @click.stop="copyLink">Скопировать ссылку</button>
            <button class="secondary" type="button" @click.stop="goHome">На главную</button>
          </div>
          <p class="note foot-note">{{ RECAP_SCOPE_NOTE }}</p>
        </div>
        </Transition>
        </div>
      </article>
      <button class="side next" type="button" aria-label="Дальше" @click.stop="next">›</button>
    </div>

    <p v-if="toast" class="toast" role="status">{{ toast }}</p>
  </section>
</template>

<style scoped>
.recap {
  position: fixed;
  inset: 0;
  z-index: 70;
  min-width: 0;
  overflow: hidden;
  background: #04153d;
  color: #fff;
}
.recap.overlay {
  background: rgba(3, 12, 34, 0.56);
  backdrop-filter: blur(10px);
}
.stage {
  min-height: 100dvh;
  min-width: 0;
  display: grid;
  place-items: center;
  position: relative;
}
.card {
  width: 100%;
  height: 100dvh;
  min-width: 0;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}
.card.bg1 {
  background:
    radial-gradient(circle at 85% 18%, rgba(82,196,247,0.42), transparent 48%),
    radial-gradient(circle at 12% 85%, rgba(255,209,102,0.22), transparent 46%),
    linear-gradient(160deg, #041d54 0%, #00153d 55%, #07286b 100%);
}
.card.bg2 {
  background:
    radial-gradient(circle at 50% 14%, rgba(255,209,102,0.34), transparent 48%),
    linear-gradient(165deg, #0d2359 0%, #031338 58%, #102a66 100%);
}
.card.bg3 {
  background:
    radial-gradient(circle at 20% 24%, rgba(56,211,159,0.28), transparent 46%),
    radial-gradient(circle at 85% 80%, rgba(82,196,247,0.28), transparent 48%),
    linear-gradient(160deg, #03214d 0%, #001438 60%, #072b61 100%);
}
.card.bg4 {
  background:
    radial-gradient(circle at 80% 20%, rgba(99,102,241,0.34), transparent 48%),
    radial-gradient(circle at 15% 78%, rgba(56,211,159,0.24), transparent 48%),
    linear-gradient(165deg, #071e52 0%, #031236 58%, #0a2a66 100%);
}
.card.bg5 {
  background:
    radial-gradient(circle at 82% 22%, rgba(244,63,94,0.30), transparent 48%),
    radial-gradient(circle at 15% 82%, rgba(255,209,102,0.22), transparent 46%),
    linear-gradient(165deg, #1b174a 0%, #071236 58%, #132259 100%);
}
.card.bg7 {
  background:
    radial-gradient(circle at 18% 20%, rgba(244,63,94,0.26), transparent 46%),
    radial-gradient(circle at 82% 78%, rgba(255,209,102,0.22), transparent 48%),
    linear-gradient(165deg, #2a1238 0%, #071236 58%, #1a2158 100%);
}
.card.bg6,
.card.sk,
.card.state {
  background:
    radial-gradient(circle at 50% 36%, rgba(82,196,247,0.36), transparent 52%),
    radial-gradient(circle at 50% 80%, rgba(255,209,102,0.18), transparent 46%),
    linear-gradient(165deg, #041d54 0%, #001438 65%, #072663 100%);
}
.top { padding: 12px 16px 0; min-width: 0; }
.progress {
  display: flex;
  gap: 3px;
  height: 3px;
}
.progress i {
  flex: 1;
  height: 100%;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.16);
}
.progress i.on { background: #52c4f7; }
.chrome {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0 4px;
}
.chrome img { width: 28px; height: 28px; object-fit: contain; }
.x, .side {
  border: 0;
  background: transparent;
  color: #fff;
  cursor: pointer;
}
.x { font-size: 1.2rem; }
.pane {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.body {
  position: absolute;
  inset: 0;
  padding: 12px 16px 24px;
  overflow-x: hidden;
  overflow-y: auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.lead, .stack, .who { min-width: 0; }
.kicker {
  margin: 0;
  color: #aee4ff;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-size: 0.75rem;
}
h1 {
  margin: 0.35rem 0 0.8rem;
  font-family: var(--font-display);
  color: #fff;
  font-size: 1.55rem;
}
.greet { text-transform: uppercase; }
.giant {
  margin: 0;
  font-family: var(--font-display);
  font-size: 68px;
  line-height: 0.9;
  font-weight: 800;
  background: linear-gradient(180deg, #f0f9ff 0%, #52c4f7 52%, #ffd166 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.sub { margin: 0.45rem 0 0; color: #d5e6f5; font-weight: 700; }
.note {
  margin: 0.55rem 0 0;
  color: #9db8d4;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.35;
}
.foot-note {
  margin: 8px 0 0;
  text-align: center;
}
.thanks {
  margin: 0 0 0.5rem;
  color: #d5e6f5;
  font-weight: 700;
}
.wm-num {
  position: absolute;
  right: 8px;
  top: 8px;
  margin: 0;
  font-family: var(--font-display);
  font-size: 130px;
  line-height: 0.8;
  font-weight: 800;
  opacity: 0.045;
  pointer-events: none;
}
.stack {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.glass {
  background: rgba(255,255,255,0.085);
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 14px;
  backdrop-filter: blur(8px);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.glass span, .glass em { color: #d5e6f5; font-style: normal; font-size: 0.82rem; }
.glass b { color: #fff; min-width: 0; overflow-wrap: break-word; }
.glass.gold {
  background: linear-gradient(135deg, rgba(255,209,102,0.30), rgba(255,209,102,0.08));
  border-color: rgba(255,209,102,0.42);
}
.glass.ice {
  background: rgba(82,196,247,0.14);
  border-color: rgba(82,196,247,0.32);
}
.glass.red {
  background: linear-gradient(135deg, rgba(244,63,94,0.28), rgba(244,63,94,0.08));
  border-color: rgba(244,63,94,0.38);
}
.tiles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.tiles .glass b {
  font-family: var(--font-display);
  font-size: 1.35rem;
}
.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  min-width: 0;
}
.stats-row {
  grid-template-columns: 1.2fr 0.9fr 0.9fr;
}
.compact { gap: 2px; }
.compact em {
  font-family: var(--font-display);
  font-size: 1.15rem;
  color: #ffd166;
  font-weight: 800;
}
.person-chip {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}
.person-chip.timed { grid-template-columns: auto minmax(0, 1fr); }
.person-chip .who { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.person-chip .who b:not(.duo-name),
.step b,
.bento-who b:not(.stat-line),
.bento-who > span:not(.stat-line):not(.stat-bit) {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  max-width: 100%;
  min-width: 0;
  white-space: normal;
  word-break: normal;
  overflow-wrap: break-word;
  hyphens: manual;
  line-height: 1.2;
}
.duo-chip .duo-name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
  min-width: 0;
  word-break: normal;
  overflow-wrap: break-word;
}
.person-chip .who em {
  font-family: var(--font-display);
  font-size: 1.15rem;
  color: #ffd166;
  font-weight: 800;
}
.duo {
  display: flex;
  align-items: center;
}
.duo :deep(.player-avatar + .player-avatar) { margin-left: -10px; }
.duo-chip { grid-template-columns: auto minmax(0, 1fr) auto; }
.side-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.podium {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.18fr) minmax(0, 1fr);
  align-items: end;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  width: 100%;
  margin-top: 4px;
}
.podium.solo { grid-template-columns: minmax(0, 1fr); justify-items: center; }
.step {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  min-width: 0;
  max-width: 100%;
  width: 100%;
  overflow: hidden;
  gap: 4px;
}
.step b {
  color: #fff;
  font-size: 0.82rem;
  align-self: stretch;
  max-width: 100%;
}
.stat-line {
  max-width: 100%;
  min-width: 0;
}
.stat-bit { white-space: nowrap; }
.stat-sep { white-space: pre-wrap; }
.bento-who .stat-line {
  display: block;
  overflow: hidden;
  line-height: 1.2;
  max-height: calc(1.2em * 2);
}
.step span {
  color: #d5e6f5;
  font-size: 0.68rem;
  max-width: 100%;
  min-width: 0;
  overflow-wrap: break-word;
}
.step .meta {
  color: #9db8d4;
  display: block;
  text-align: center;
  max-width: 100%;
}
.body.attack .stack { margin-top: 12px; }
.step .rank {
  color: #ffe599;
  font-weight: 800;
  font-size: 0.72rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.step .haul {
  font-family: var(--font-display);
  font-size: 1.55rem;
  line-height: 1;
  color: #ffd166;
}
.step .riser {
  display: block;
  width: 100%;
  border-radius: 10px 10px 0 0;
}
.step.gold .riser {
  height: 52px;
  background: linear-gradient(180deg, rgba(255,209,102,0.55), rgba(255,209,102,0.12));
}
.step.silver .riser {
  height: 36px;
  background: linear-gradient(180deg, rgba(197,208,222,0.5), rgba(197,208,222,0.1));
}
.step.bronze .riser {
  height: 26px;
  background: linear-gradient(180deg, rgba(205,127,50,0.5), rgba(205,127,50,0.1));
}
.hero-person {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 12px;
}
.hero-person.spread {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  width: 100%;
}
.hero-person .who { display: flex; flex-direction: column; gap: 2px; }
.rank { color: #ffe599; font-weight: 800; font-size: 0.72rem; letter-spacing: 0.04em; text-transform: uppercase; }
.haul {
  font-family: var(--font-display);
  font-size: 2rem;
  color: #ffd166;
}
.board {
  align-items: flex-start;
  padding: 14px 16px;
  gap: 8px;
}
.match-sides {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}
.club {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.club.away { justify-content: flex-end; text-align: right; }
.club b {
  overflow-wrap: break-word;
  font-size: 0.85rem;
}
.scoreline {
  font-family: var(--font-display);
  font-size: 28px;
  line-height: 1;
  color: #fff;
  white-space: nowrap;
}
.scoreline.sm { font-size: 22px; }
.hist { padding: 12px 10px 8px; }
.hist-plot {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 132px;
  overflow: hidden;
}
.bar-col {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
}
.bar-col i {
  display: block;
  width: 100%;
  max-width: 18px;
  border-radius: 6px 6px 2px 2px;
  background: linear-gradient(180deg, #7dd3fc, #52c4f7);
}
.bar-col i.peak {
  background: linear-gradient(180deg, #ffe082, #f59e0b);
  box-shadow: 0 0 12px rgba(245, 158, 11, 0.55);
}
.bar-col .n {
  color: #fff;
  font-size: 0.68rem;
  font-weight: 800;
  line-height: 1;
}
.bar-col .t {
  color: #c5ddf3;
  font-size: 0.62rem;
  line-height: 1;
  white-space: nowrap;
}
.halves { gap: 8px; }
.half-track {
  display: flex;
  height: 10px;
  border-radius: 99px;
  overflow: hidden;
  background: rgba(255,255,255,0.08);
}
.half-track .h1 { background: #52c4f7; }
.half-track .h2 { background: #ffd166; }
.half-legend {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.78rem;
  color: #d5e6f5;
}
.peak-line { margin: 0; color: #ffe599; font-weight: 700; }
.cards-tile {
  align-items: center;
  text-align: center;
}
.card-chip {
  display: block;
  width: 18px;
  height: 24px;
  border-radius: 4px;
}
.card-chip.yellow {
  background: #facc15;
  box-shadow: 0 0 10px rgba(250, 204, 21, 0.55);
}
.card-chip.red {
  background: #f43f5e;
  box-shadow: 0 0 10px rgba(244, 63, 94, 0.55);
}
.bento {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}
.bento.no-hero { grid-template-columns: 1fr; }
.bento-hero {
  position: relative;
  overflow: hidden;
  justify-content: flex-start;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  padding: 16px;
}
.hero-main {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.bento-hero.clutch {
  background: linear-gradient(155deg, rgba(251,113,133,0.26), rgba(255,209,102,0.12));
  border-color: rgba(255,209,102,0.42);
}
.bento-hero.hot {
  background: linear-gradient(155deg, rgba(103,213,255,0.22), rgba(255,209,102,0.1));
  border-color: rgba(103,213,255,0.38);
}
.hero-wm {
  position: absolute;
  right: -2%;
  bottom: -12%;
  margin: 0;
  font-family: var(--font-display);
  font-size: 140px;
  line-height: 0.75;
  font-weight: 800;
  color: #fff;
  opacity: 0.07;
  pointer-events: none;
}
.glass .hero-num,
.hero-num {
  position: relative;
  margin: 0;
  font-family: var(--font-display);
  font-size: 52px;
  line-height: 0.85;
  font-weight: 800;
  background: linear-gradient(180deg, #fff3b0 0%, #ffd166 48%, #fb7185 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.hero-sub {
  position: relative;
  color: #d5e6f5;
  font-weight: 700;
  overflow-wrap: break-word;
}
.bento-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  line-height: 1;
}
.bento-unit {
  font-size: 10px;
  line-height: 1;
  font-weight: 700;
  color: #9ec4e0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.hero-main .bento-unit {
  font-size: 11px;
  white-space: normal;
}
.glass .bento-tag {
  position: relative;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: #67d5ff;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  font-size: 0.68rem;
  line-height: 1.2;
  overflow: hidden;
  flex-shrink: 0;
  min-width: 0;
  max-height: none;
  white-space: normal;
}
.bento-right {
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr auto;
  gap: 10px;
  min-width: 0;
  min-height: 0;
}
.bento-cards {
  display: contents;
}
.bento-tile {
  gap: 6px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  justify-content: space-between;
  padding: 11px 14px;
}
.bento-tile.wide,
.bento-tile.hot-bar { grid-column: 1 / -1; }
.glass.bento-tile.hot-bar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: auto;
  margin: 0;
  padding: 12px 16px;
  min-height: 0;
  overflow: hidden;
}
.bento-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  min-height: 0;
}
.bento-face {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  width: 100%;
}
.bento-who {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  gap: 1px;
  min-width: 0;
}
.bento-who b,
.bento-who span {
  min-width: 0;
}
.glass .bento-num,
.bento-num {
  font-family: var(--font-display);
  font-size: 26px;
  line-height: 0.9;
  font-weight: 800;
  color: #ffd166;
  font-style: normal;
}
.glass .bento-num.mint,
.bento-num.mint { color: #6ee7b7; }
.glass .bento-num.ice,
.bento-num.ice {
  color: #67d5ff;
  line-height: 1;
  font-size: 30px;
}
.body.character {
  gap: 10px;
  overflow-x: hidden;
  overflow-y: auto;
}
.body.character .lead h1 { margin-bottom: 0.2rem; }
.body.final {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  align-items: center;
  text-align: center;
}
.final-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  min-width: 0;
}
.mark-wrap {
  display: grid;
  place-items: center;
  width: 132px;
  height: 132px;
  margin-bottom: 0.6rem;
  border-radius: 24px;
  background: rgba(255,255,255,0.085);
  border: 1px solid rgba(255,255,255,0.15);
  backdrop-filter: blur(8px);
  box-shadow: 0 0 28px rgba(82, 196, 247, 0.35);
}
.final-mark {
  width: 88px;
  height: 88px;
  object-fit: contain;
  filter: drop-shadow(0 0 18px rgba(82, 196, 247, 0.85)) drop-shadow(0 0 36px rgba(174, 228, 255, 0.45));
}
.final-main h1 { margin-bottom: 0.6rem; }
.final-line { margin: 0; color: #d5e6f5; font-weight: 700; }
.final-actions {
  margin-top: auto;
  width: min(320px, 100%);
}
.primary, .secondary {
  display: block;
  width: 100%;
  height: 44px;
  margin-top: 10px;
  border-radius: 999px;
  font-family: var(--font-display);
  font-weight: 700;
  cursor: pointer;
}
.primary { border: 0; background: #52c4f7; color: #00205b; }
.secondary { border: 1px solid rgba(174, 228, 255, 0.4); background: transparent; color: #e8f6ff; }
.card.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  text-align: center;
  gap: 18px;
}
.state p {
  margin: 0;
  max-width: 18rem;
  color: #fff;
  font-size: 1.15rem;
  line-height: 1.35;
}
.state-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(280px, 100%);
}
.state-actions .primary,
.state-actions .secondary { margin-top: 0; }
.side { display: none; }
.toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  margin: 0;
  padding: 8px 14px;
  border-radius: 999px;
  background: #e8f6ff;
  color: #00205b;
  font-weight: 700;
  z-index: 2;
}
.skeleton-stage { background: transparent; }
.bar, .bone {
  margin: 16px 22px 0;
  border-radius: 10px;
  background: rgba(82, 196, 247, 0.16);
}
.bar { height: 4px; }
.bone { height: 18px; width: 62%; }
.bone.wide { height: 36px; width: 78%; margin-top: 28px; }
.bone.short { width: 40%; }
:deep(.player-avatar img) {
  object-fit: cover;
  object-position: top center;
}
@media (max-width: 899px) {
  .recap,
  .recap.overlay { background: #071226; backdrop-filter: none; }
  .scoreline { font-size: 22px; }
  .scoreline.sm { font-size: 18px; }
  .step.gold .riser { height: 40px; }
  .step.silver .riser { height: 28px; }
  .step.bronze .riser { height: 20px; }
  .step .haul { font-size: 1.25rem; }
  .bento {
    flex: 0 0 auto;
    align-content: start;
  }
  .bento-hero {
    justify-content: flex-start;
    padding: 16px;
    gap: 8px;
    min-height: 0;
  }
  .bento-right {
    grid-template-rows: auto;
    align-content: start;
  }
  .bento-tile {
    min-height: min-content;
    overflow: hidden;
    justify-content: flex-start;
  }
  .glass .bento-tag {
    letter-spacing: 0.02em;
  }
  .hot-bar .bento-unit {
    white-space: normal;
    text-align: right;
  }
}
@media (max-width: 400px) {
  .side-cards { grid-template-columns: 1fr; }
  .duo-chip {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "duo num"
      "who who";
  }
  .duo-chip .duo { grid-area: duo; }
  .duo-chip .who { grid-area: who; min-width: 60px; }
  .duo-chip > em { grid-area: num; }
  .duo-chip :deep(.player-avatar) {
    width: 32px;
    height: 32px;
  }
}
@media (max-width: 360px) {
  .bento-right { grid-template-columns: 1fr; }
}
@media (min-width: 900px) {
  .recap:not(.overlay) { background: #04153d; }
  .stage {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 24px 16px;
    box-sizing: border-box;
  }
  .card {
    width: 960px;
    max-width: calc(100vw - 120px);
    height: 500px;
    min-height: 500px;
    max-height: 500px;
    border-radius: 28px;
    padding: 20px 36px 32px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
    box-sizing: border-box;
    overflow: hidden;
  }
  .top { padding: 0; }
  .body {
    padding: 8px 0 0;
    overflow: hidden;
    flex: 1;
    display: grid;
    align-items: center;
  }
  .body:not(.final):not(.character) {
    grid-template-columns: 1.08fr 0.92fr;
    gap: 32px;
    align-items: center;
    justify-items: stretch;
  }
  .body:not(.final):not(.character) .lead,
  .body:not(.final):not(.character) .stack {
    align-self: center;
  }
  .body.character {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    gap: 10px;
    overflow: hidden;
  }
  .bento {
    grid-template-columns: 0.92fr 1.55fr;
    gap: 16px;
  }
  .bento.no-hero { grid-template-columns: 1fr; }
  .bento-hero { justify-content: space-between; }
  .bento-right { gap: 10px; }
  .glass .hero-num,
  .hero-num { font-size: 76px; }
  .glass.bento-tile:not(.hot-bar) { padding: 11px 14px; }
  .bento-row {
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }
  .bento-row .bento-stat {
    order: 1;
    margin-left: auto;
    align-items: flex-end;
    text-align: right;
  }
  .hot-bar .bento-stat {
    align-items: flex-end;
    text-align: right;
    flex: 0 0 auto;
  }
  .bento-face { flex: 1; width: auto; }
  .glass .bento-num,
  .bento-num { font-size: 32px; }
  .glass .bento-num.ice,
  .bento-num.ice {
    font-size: 30px;
    line-height: 1;
  }
  .bento-unit { font-size: 11px; }
  .hero-wm { font-size: 168px; }
  .side-cards {
    grid-template-columns: 1fr;
  }
  .stack { margin-top: 0; }
  .body.attack .stack { margin-top: 0; }
  .glass { padding: 16px 20px; }
  .giant { font-size: 80px; }
  h1 { font-size: 32px; }
  .body.final {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 8px;
  }
  .final-main { flex: 0 0 auto; }
  .body.final .mark-wrap {
    width: 96px;
    height: 96px;
    margin-bottom: 0.2rem;
  }
  .body.final .final-mark { width: 64px; height: 64px; }
  .body.final h1 { margin-bottom: 0.35rem; }
  .foot-note { margin-top: 0; flex: 0 0 auto; }
  .side {
    display: grid;
    place-items: center;
    flex: 0 0 48px;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    font-size: 1.8rem;
  }
  .final-actions {
    display: flex;
    flex-direction: row;
    justify-content: center;
    gap: 12px;
    width: auto;
    max-width: 100%;
    margin-top: 0;
  }
  .final-actions .primary,
  .final-actions .secondary {
    margin-top: 0;
    width: auto;
    min-width: 0;
    flex: 0 0 auto;
  }
  .hist-plot { height: 180px; }
  .bar-col i { max-width: 22px; }
  .scoreline { font-size: 40px; }
  .scoreline.sm { font-size: 28px; }
  .step.gold .riser { height: 64px; }
  .step.silver .riser { height: 44px; }
  .step.bronze .riser { height: 32px; }
  .step .haul { font-size: 1.8rem; }
}
.slide-fwd-enter-active,
.slide-fwd-leave-active,
.slide-back-enter-active,
.slide-back-leave-active {
  position: absolute;
  inset: 0;
  transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms cubic-bezier(0.22, 1, 0.36, 1);
}
.slide-fwd-leave-to {
  transform: translateX(-48px) scale(0.97);
  opacity: 0;
}
.slide-fwd-enter-from {
  transform: translateX(48px) scale(0.98);
  opacity: 0;
}
.slide-back-leave-to {
  transform: translateX(48px) scale(0.97);
  opacity: 0;
}
.slide-back-enter-from {
  transform: translateX(-48px) scale(0.98);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .slide-fwd-enter-active,
  .slide-fwd-leave-active,
  .slide-back-enter-active,
  .slide-back-leave-active {
    transition: none;
  }
  .slide-fwd-leave-to,
  .slide-fwd-enter-from,
  .slide-back-leave-to,
  .slide-back-enter-from {
    transform: none;
    opacity: 1;
  }
}
</style>
