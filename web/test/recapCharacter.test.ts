import assert from 'node:assert/strict'
import test from 'node:test'
import {
  recapCharacterLayout,
  recapFairPlayLine,
  recapFairPlaySub,
  recapFairPlayValue,
  recapHotDayLine,
  recapSniperMeta,
  recapSniperValue,
  type RecapPayload,
} from '../src/lib/recapSlides.ts'

const full: RecapPayload = {
  year: 2026,
  summary: { matchesPlayed: 2 },
  goalsByTime: { lastTwoMinutesGoals: 9 },
  funStats: {
    bestGoalsPerMatch: { playerName: 'Смирнов Иван', teamName: 'Физтех', appearances: 12, goalsPerMatch: 1.5 },
    hatTricks: { total: 6, leader: { playerName: 'Смирнов Иван', count: 3 } },
    ironMan: { playerName: 'Козлов Пётр', teamName: 'Невский', matches: 18 },
    fairPlayTeam: { teamName: 'Кронверк', cards: 2, matches: 12, cardsPerMatch: 0.2 },
    hottestDay: { date: '2026-11-15', goals: 22, matches: 4 },
  },
}

test('clutch hero keeps a 2x2 right grid and a hottest-day bar', () => {
  assert.deepEqual(recapCharacterLayout(full), {
    hero: 'clutch',
    tiles: [
      { id: 'sniper', wide: false },
      { id: 'hatTricks', wide: false },
      { id: 'ironMan', wide: false },
      { id: 'fairPlay', wide: false },
    ],
    hotBar: true,
  })
})

test('zero clutch goals promote hottest day and do not duplicate it', () => {
  const onDev: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    goalsByTime: { lastTwoMinutesGoals: 0 },
    funStats: full.funStats,
  }
  assert.deepEqual(recapCharacterLayout(onDev), {
    hero: 'hotDay',
    tiles: [
      { id: 'sniper', wide: false },
      { id: 'hatTricks', wide: false },
      { id: 'ironMan', wide: false },
      { id: 'fairPlay', wide: false },
    ],
    hotBar: false,
  })
})

test('an odd compact card spans the full row so the grid has no hole', () => {
  const threeCards: RecapPayload = {
    year: 2026,
    funStats: {
      bestGoalsPerMatch: { playerName: 'Смирнов Иван', goalsPerMatch: 0.9 },
      ironMan: { playerName: 'Козлов Пётр', matches: 18 },
      fairPlayTeam: { teamName: 'Кронверк', cardsPerMatch: 0 },
      hottestDay: { date: '2026-11-15', goals: 22, matches: 4 },
    },
  }
  assert.deepEqual(recapCharacterLayout(threeCards), {
    hero: 'hotDay',
    tiles: [
      { id: 'sniper', wide: false },
      { id: 'ironMan', wide: false },
      { id: 'fairPlay', wide: true },
    ],
    hotBar: false,
  })
})

test('F1 copy helpers never print NaN and keep Russian labels', () => {
  assert.equal(recapSniperValue(full.funStats?.bestGoalsPerMatch), '1,5')
  assert.equal(recapSniperMeta(full.funStats?.bestGoalsPerMatch), 'Физтех · 12 игр')
  assert.equal(recapFairPlayValue(full.funStats?.fairPlayTeam), '0,2')
  assert.equal(recapFairPlaySub(full.funStats?.fairPlayTeam), '2 карточки · 12 матчей')
  assert.equal(recapHotDayLine(full.funStats?.hottestDay), '15 ноя · 4 матча')
  assert.equal(recapFairPlayValue({ teamName: 'Кронверк', cardsPerMatch: 0 }), '0,0')
  assert.equal(recapFairPlayLine({ teamName: 'Кронверк', cards: 2, matches: 12, cardsPerMatch: 0.2 }), '2 карточки за 12 матчей · 0,2 за матч')
})
