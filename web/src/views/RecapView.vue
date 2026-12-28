<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api/client'
import PlayerAvatar from '../components/PlayerAvatar.vue'
import { newYearCopy } from '../lib/newYear'
import { comebackBallWord, gameMinute, recapIsEmpty, recapSlides, type RecapPayload, type RecapSlide } from '../lib/recapSlides'
import { copyText } from '../lib/useCopy'

const router = useRouter()
const loading = ref(true)
const failed = ref(false)
const payload = ref<RecapPayload | null>(null)
const index = ref(0)
const toast = ref('')
const touchX = ref<number | null>(null)
let toastTimer = 0

const slides = computed(() => recapSlides(payload.value))
const slide = computed<RecapSlide | null>(() => slides.value[index.value] || null)
const empty = computed(() => !loading.value && !failed.value && recapIsEmpty(payload.value))
const timingPeak = computed(() => {
  const goals = (payload.value?.goalsByTime?.buckets || []).map((bucket) => bucket.goals || 0)
  return Math.max(0, ...goals)
})
const yearTitle = computed(() => newYearCopy().greetingYear)

function barHeight(goals?: number | null) {
  if (!goals || timingPeak.value <= 0) return '0%'
  return `${Math.max(8, Math.round((goals / timingPeak.value) * 100))}%`
}

function peakBar(goals?: number | null) {
  return timingPeak.value > 0 && (goals || 0) === timingPeak.value
}

function bucketTick(bucket: { fromMinute?: number | null; toMinute?: number | null; label?: string | null }) {
  if (bucket.toMinute == null) return "40+"
  if (bucket.fromMinute == null) return bucket.label || ''
  return String(bucket.fromMinute)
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
  if (index.value < slides.value.length - 1) index.value += 1
}

function prev() {
  if (index.value > 0) index.value -= 1
}

function onTap(event: MouseEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const x = event.clientX - box.left
  if (x < box.width * 0.32) prev()
  else next()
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

function score(home?: number | null, away?: number | null) {
  if (home == null || away == null) return ''
  return `${home}:${away}`
}

onMounted(() => {
  document.documentElement.classList.add('recap-lock')
  window.addEventListener('keydown', onKey)
  load()
})

onUnmounted(() => {
  document.documentElement.classList.remove('recap-lock')
  window.removeEventListener('keydown', onKey)
  window.clearTimeout(toastTimer)
})
</script>

<template>
  <section class="recap">
    <div v-if="loading" class="stage skeleton-stage" aria-busy="true" aria-label="Загрузка итогов">
      <div class="card sk">
        <div class="bar"></div>
        <div class="bone wide"></div>
        <div class="bone"></div>
        <div class="bone short"></div>
      </div>
    </div>

    <div v-else-if="failed" class="stage">
      <div class="card state">
        <p>Не удалось загрузить итоги года</p>
        <div class="state-actions">
          <button class="primary" type="button" @click="load">Повторить</button>
          <button class="secondary" type="button" @click="goHome">На главную</button>
        </div>
      </div>
    </div>

    <div v-else-if="empty" class="stage">
      <div class="card state">
        <p>До встречи на паркете в новом сезоне!</p>
        <div class="state-actions">
          <button class="primary" type="button" @click="goHome">На главную</button>
        </div>
      </div>
    </div>

    <div
      v-else
      class="stage"
      @click="onTap"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <button class="side prev" type="button" aria-label="Назад" @click.stop="prev">‹</button>
      <article class="card">
        <div class="top">
          <div class="progress" aria-hidden="true">
            <i v-for="(item, slideIndex) in slides" :key="item.id" :class="{ on: slideIndex <= index }" />
          </div>
          <div class="chrome">
            <img src="/brand/logo-mark.png" alt="" />
            <button class="x" type="button" aria-label="Закрыть" @click.stop="close">✕</button>
          </div>
        </div>

        <div v-if="slide?.id === 'summary'" class="body">
          <p class="kicker">Итоги 2026</p>
          <h1>Цифры года</h1>
          <ul class="nums">
            <li v-if="payload?.summary?.matchesPlayed"><b>{{ payload.summary.matchesPlayed }}</b><span>матчей</span></li>
            <li v-if="payload?.summary?.goals"><b>{{ payload.summary.goals }}</b><span>голов</span></li>
            <li v-if="payload?.summary?.goalsPerMatch"><b>{{ payload.summary.goalsPerMatch }}</b><span>голов за матч</span></li>
            <li v-if="payload?.summary?.teams"><b>{{ payload.summary.teams }}</b><span>команд</span></li>
            <li v-if="payload?.summary?.players"><b>{{ payload.summary.players }}</b><span>игроков</span></li>
            <li v-if="payload?.summary?.tournamentsCount"><b>{{ payload.summary.tournamentsCount }}</b><span>турниров</span></li>
          </ul>
        </div>

        <div v-else-if="slide?.id === 'attack'" class="body">
          <p class="kicker">Атака</p>
          <h1>Герои атаки</h1>
          <ol v-if="payload?.attack?.topScorers?.length" class="people">
            <li v-for="row in payload.attack.topScorers" :key="row.playerId || row.playerName || 'scorer'">
              <PlayerAvatar :src="row.avatarUrl" :name="row.playerName" :size="36" />
              <div class="who">
                <b>{{ row.playerName }}</b>
                <span>{{ row.teamName }} · {{ row.goals }} голов</span>
              </div>
            </li>
          </ol>
          <div v-if="payload?.attack?.topAssister" class="fact">
            <span>Ассистент года</span>
            <b>{{ payload.attack.topAssister.playerName }}</b>
            <span>{{ payload.attack.topAssister.teamName }} · {{ payload.attack.topAssister.assists }}</span>
          </div>
          <div v-if="payload?.attack?.topGoalContributions" class="fact">
            <span>Гол+пас</span>
            <b>{{ payload.attack.topGoalContributions.playerName }}</b>
            <span>{{ payload.attack.topGoalContributions.teamName }} · {{ payload.attack.topGoalContributions.total }}</span>
          </div>
          <div v-if="payload?.attack?.topDuo" class="fact">
            <span>Связка года</span>
            <b>{{ payload.attack.topDuo.scorerName }} и {{ payload.attack.topDuo.assisterName }}</b>
            <span>{{ payload.attack.topDuo.teamName }} · {{ payload.attack.topDuo.goalsTogether }}</span>
          </div>
        </div>

        <div v-else-if="slide?.id === 'records'" class="body">
          <p class="kicker">Скорость</p>
          <h1>Рекорды</h1>
          <p v-if="payload?.goalRecords?.bestSingleMatchPerformance" class="line">
            За матч: <b>{{ payload.goalRecords.bestSingleMatchPerformance.playerName }}</b>
            · {{ payload.goalRecords.bestSingleMatchPerformance.goals }}
          </p>
        </div>

        <div v-else-if="slide?.id === 'timing'" class="body">
          <p class="kicker">Время</p>
          <h1>Когда забивают в Лиге ИТМО</h1>
          <div v-if="payload?.goalsByTime?.buckets?.length" class="hist" aria-hidden="true">
            <div v-for="bucket in payload.goalsByTime.buckets" :key="bucket.label || bucket.fromMinute || 'bucket'" class="bar-col">
              <i :class="{ peak: peakBar(bucket.goals) }" :style="{ height: barHeight(bucket.goals) }" />
              <span>{{ bucketTick(bucket) }}</span>
            </div>
          </div>
          <p v-if="payload?.goalsByTime?.mostProductiveBucket" class="line">
            Чаще всего: <b>{{ payload.goalsByTime.mostProductiveBucket.label }}</b>
            · {{ payload.goalsByTime.mostProductiveBucket.goals }}
          </p>
          <p v-if="payload?.goalsByTime?.firstHalfShare" class="line">
            1-й тайм: <b>{{ payload.goalsByTime.firstHalfShare }}%</b>
            <template v-if="payload.goalsByTime.firstHalfGoals"> · {{ payload.goalsByTime.firstHalfGoals }}</template>
          </p>
          <p v-if="payload?.goalsByTime?.secondHalfShare" class="line">
            2-й тайм: <b>{{ payload.goalsByTime.secondHalfShare }}%</b>
            <template v-if="payload.goalsByTime.secondHalfGoals"> · {{ payload.goalsByTime.secondHalfGoals }}</template>
          </p>
          <p v-if="payload?.goalsByTime?.lastTwoMinutesGoals" class="line">
            Последние 2 минуты: <b>{{ payload.goalsByTime.lastTwoMinutesGoals }}</b>
          </p>
          <p v-if="payload?.goalRecords?.fastestGoal" class="line">
            Самый быстрый гол: <b>{{ payload.goalRecords.fastestGoal.playerName }}</b>
            · {{ gameMinute(payload.goalRecords.fastestGoal.gameTimeSeconds) }}
          </p>
          <p v-if="payload?.goalRecords?.latestGoal" class="line">
            Самый поздний гол: <b>{{ payload.goalRecords.latestGoal.playerName }}</b>
            · {{ gameMinute(payload.goalRecords.latestGoal.gameTimeSeconds) }}
          </p>
        </div>

        <div v-else-if="slide?.id === 'teams'" class="body">
          <p class="kicker">Клубы</p>
          <h1>Команды года</h1>
          <p v-if="payload?.teamRecords?.bestAttack" class="line">
            Атака: <b>{{ payload.teamRecords.bestAttack.teamName }}</b>
            · {{ payload.teamRecords.bestAttack.goals }}
          </p>
          <p v-if="payload?.teamRecords?.bestDefense" class="line">
            Оборона: <b>{{ payload.teamRecords.bestDefense.teamName }}</b>
            · {{ payload.teamRecords.bestDefense.goalsAgainstAverage }} за матч
          </p>
          <p v-if="payload?.teamRecords?.longestWinStreak" class="line">
            Серия побед: <b>{{ payload.teamRecords.longestWinStreak.teamName }}</b>
            · {{ payload.teamRecords.longestWinStreak.streak }}
          </p>
        </div>

        <div v-else-if="slide?.id === 'matches'" class="body">
          <p class="kicker">Паркет</p>
          <h1>Матчи года</h1>
          <p v-if="payload?.matchRecords?.highestScoringMatch" class="line">
            Самый результативный:
            <b>{{ payload.matchRecords.highestScoringMatch.homeTeamName }}
              {{ score(payload.matchRecords.highestScoringMatch.homeScore, payload.matchRecords.highestScoringMatch.awayScore) }}
              {{ payload.matchRecords.highestScoringMatch.awayTeamName }}</b>
          </p>
          <p v-if="payload?.matchRecords?.biggestWin" class="line">
            Крупная победа:
            <b>{{ payload.matchRecords.biggestWin.winnerTeamName }}</b>
            · {{ score(payload.matchRecords.biggestWin.homeScore, payload.matchRecords.biggestWin.awayScore) }}
          </p>
          <p v-if="payload?.matchRecords?.biggestComeback" class="line">
            Камбэк: <b>{{ payload.matchRecords.biggestComeback.teamName }}</b>
            · с {{ payload.matchRecords.biggestComeback.deficit }} {{ comebackBallWord(payload.matchRecords.biggestComeback.deficit) }}
          </p>
        </div>

        <div v-else-if="slide?.id === 'keepers'" class="body">
          <p class="kicker">Ворота</p>
          <h1>Вратари</h1>
          <p v-if="payload?.goalkeepersAndSaves?.mostCleanSheets" class="line">
            Сухие матчи: <b>{{ payload.goalkeepersAndSaves.mostCleanSheets.playerName }}</b>
            · {{ payload.goalkeepersAndSaves.mostCleanSheets.cleanSheets }}
          </p>
        </div>

        <div v-else-if="slide?.id === 'discipline'" class="body">
          <p class="kicker">Карточки</p>
          <h1>Дисциплина</h1>
          <p v-if="payload?.discipline?.totalYellowCards" class="line">Жёлтые: <b>{{ payload.discipline.totalYellowCards }}</b></p>
          <p v-if="payload?.discipline?.totalRedCards" class="line">Красные: <b>{{ payload.discipline.totalRedCards }}</b></p>
          <p v-if="payload?.discipline?.hottestMatch" class="line">
            Горячий матч:
            <b>{{ payload.discipline.hottestMatch.homeTeamName }} — {{ payload.discipline.hottestMatch.awayTeamName }}</b>
            · {{ payload.discipline.hottestMatch.cards }}
          </p>
          <p v-if="payload?.discipline?.cleanestTeam" class="line">
            Чистая команда: <b>{{ payload.discipline.cleanestTeam.teamName }}</b>
          </p>
        </div>

        <div v-else-if="slide?.id === 'personal'" class="body">
          <p class="kicker">Личное</p>
          <h1>Твой 2026</h1>
          <p class="line"><b>{{ payload?.personal?.playerName }}</b></p>
          <p v-if="payload?.personal?.teamName" class="line">{{ payload.personal.teamName }}</p>
          <p v-if="payload?.personal?.appearances" class="line">Матчи: <b>{{ payload.personal.appearances }}</b></p>
          <p v-if="payload?.personal?.goals" class="line">Голы: <b>{{ payload.personal.goals }}</b></p>
          <p v-if="payload?.personal?.assists" class="line">Передачи: <b>{{ payload.personal.assists }}</b></p>
          <p v-if="payload?.personal?.bestMatch" class="line">
            Лучший матч: {{ payload.personal.bestMatch.goals }}
          </p>
        </div>

        <div v-else class="body final">
          <div class="final-main">
            <img class="final-mark" src="/brand/logo-mark.png" alt="" />
            <p class="kicker">Лига ИТМО</p>
            <h1>{{ yearTitle }}</h1>
            <p class="line">Спасибо за сезон. Дальше — новый год на паркете.</p>
          </div>
          <div class="final-actions">
            <button class="primary" type="button" @click.stop="copyLink">Скопировать ссылку</button>
            <button class="secondary" type="button" @click.stop="goHome">На главную</button>
          </div>
        </div>
      </article>
      <button class="side next" type="button" aria-label="Дальше" @click.stop="next">›</button>
    </div>

    <p v-if="toast" class="toast" role="status">{{ toast }}</p>
  </section>
</template>

<style scoped>
.recap {
  min-height: 100dvh;
  background: #071226;
  color: #fff;
  overflow: hidden;
}
.stage {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  position: relative;
}
.card {
  width: 100%;
  height: 100dvh;
  background: #00205b;
  display: grid;
  grid-template-rows: auto 1fr;
  overflow: hidden;
}
.top { padding: 12px 16px 0; }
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
.progress i.on {
  background: #52c4f7;
}
.chrome {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0 4px;
}
.chrome img { width: 28px; height: 28px; object-fit: contain; }
.x, .side {
  border: 0;
  background: transparent;
  color: #fff;
  cursor: pointer;
}
.x { font-size: 1.2rem; }
.body {
  padding: 18px 22px 28px;
  overflow: auto;
}
.kicker {
  margin: 0;
  color: #aee4ff;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-size: 0.75rem;
}
h1 {
  margin: 0.35rem 0 1rem;
  font-family: var(--font-display);
  color: #fff;
  font-size: 1.7rem;
}
.nums {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.nums li {
  background: rgba(82, 196, 247, 0.12);
  border-radius: 16px;
  padding: 12px;
}
.nums b { display: block; font-size: 1.6rem; font-family: var(--font-display); }
.nums span { color: #c5ddf3; font-size: 0.85rem; }
.people { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 8px; }
.people li, .fact {
  background: rgba(82, 196, 247, 0.12);
  border-radius: 16px;
  padding: 8px 12px;
}
.people li { display: flex; gap: 10px; align-items: center; }
.who, .fact { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.fact { margin: 0 0 8px; }
.people b, .fact b, .line b { color: #fff; }
.people span, .fact span, .line { color: #d5e6f5; }
.line { margin: 0 0 0.7rem; }
.hist {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 92px;
  margin: 0 0 1rem;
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
  background: #52c4f7;
}
.bar-col i.peak { background: #ffd166; }
.body.final {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}
.final-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.final-mark {
  width: 108px;
  height: 108px;
  object-fit: contain;
  margin-bottom: 0.8rem;
  filter: drop-shadow(0 0 18px rgba(82, 196, 247, 0.85)) drop-shadow(0 0 36px rgba(174, 228, 255, 0.45));
}
.final-main h1 { margin-bottom: 0.6rem; }
.final-actions { margin-top: auto; }
.bar-col span {
  color: #c5ddf3;
  font-size: 0.62rem;
  line-height: 1;
  white-space: nowrap;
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
.state-actions .secondary {
  margin-top: 0;
}
.side {
  display: none;
}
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
}
.skeleton-stage { background: #071226; }
.sk { background: #00205b; }
.bar, .bone {
  margin: 16px 22px 0;
  border-radius: 10px;
  background: rgba(82, 196, 247, 0.16);
}
.bar { height: 4px; }
.bone { height: 18px; width: 62%; }
.bone.wide { height: 36px; width: 78%; margin-top: 28px; }
.bone.short { width: 40%; }
@media (min-width: 641px) {
  .card {
    width: 390px;
    height: 700px;
    max-height: 88vh;
    border-radius: 22px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
  }
  .side {
    display: grid;
    place-items: center;
    position: absolute;
    top: 50%;
    width: 48px;
    height: 48px;
    margin-top: -24px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    font-size: 1.8rem;
  }
  .prev { left: calc(50% - 270px); }
  .next { right: calc(50% - 270px); }
}
</style>
