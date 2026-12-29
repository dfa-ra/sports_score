import assert from 'node:assert/strict'
import test from 'node:test'
import {
  recapCharacterLayout,
  recapClutchCaption,
  recapFairPlayCaption,
  recapFairPlayLine,
  recapFairPlaySub,
  recapFairPlayValue,
  recapHatTricksCaption,
  recapHatTricksTag,
  recapHatTricksValue,
  recapHotDayCaption,
  recapNb,
  recapHotDayLine,
  recapIronManCaption,
  recapSniperCaption,
  recapSniperMeta,
  recapSniperValue,
  ruPlural,
  type RecapPayload,
} from '../src/lib/recapSlides.ts'

const full: RecapPayload = {
  year: 2026,
  summary: { matchesPlayed: 2 },
  goalsByTime: { lastTwoMinutesGoals: 68 },
  funStats: {
    bestGoalsPerMatch: {
      playerName: 'Смирнов Иван',
      teamName: 'ПИК',
      goals: 19,
      appearances: 6,
      goalsPerMatch: 3.2,
    },
    hatTricks: { total: 40, leader: { playerName: 'Никита', teamName: 'ПИК', count: 3 } },
    ironMan: { playerName: 'Козлов Пётр', teamName: 'Невский', matches: 9 },
    fairPlayTeam: { teamName: 'Кронверк', cards: 0, matches: 6, cardsPerMatch: 0 },
    hottestDay: { date: '2026-11-01', goals: 84, matches: 13 },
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

test('ruPlural picks one / few / many, including teens', () => {
  assert.equal(ruPlural(1, 'гол', 'гола', 'голов'), 'гол')
  assert.equal(ruPlural(21, 'гол', 'гола', 'голов'), 'гол')
  assert.equal(ruPlural(2, 'гол', 'гола', 'голов'), 'гола')
  assert.equal(ruPlural(3, 'хет-трик', 'хет-трика', 'хет-триков'), 'хет-трика')
  assert.equal(ruPlural(4, 'матч', 'матча', 'матчей'), 'матча')
  assert.equal(ruPlural(0, 'карточка', 'карточки', 'карточек'), 'карточек')
  assert.equal(ruPlural(5, 'гол', 'гола', 'голов'), 'голов')
  assert.equal(ruPlural(11, 'гол', 'гола', 'голов'), 'голов')
  assert.equal(ruPlural(84, 'гол', 'гола', 'голов'), 'гола')
})

test('slide 6 unit captions follow Russian plural forms including 11–14', () => {
  assert.equal(recapHatTricksCaption({ leader: { playerName: 'Никита', count: 1 } }), 'хет-трик')
  assert.equal(recapHatTricksCaption({ leader: { playerName: 'Никита', count: 3 } }), 'хет-трика')
  assert.equal(recapHatTricksCaption({ leader: { playerName: 'Никита', count: 5 } }), 'хет-триков')
  assert.equal(recapHatTricksCaption({ leader: { playerName: 'Никита', count: 11 } }), 'хет-триков')
  assert.equal(recapHatTricksCaption({ leader: { playerName: 'Никита', count: 12 } }), 'хет-триков')
  assert.equal(recapHatTricksCaption({ leader: { playerName: 'Никита', count: 13 } }), 'хет-триков')
  assert.equal(recapHatTricksCaption({ leader: { playerName: 'Никита', count: 14 } }), 'хет-триков')
  assert.equal(recapIronManCaption(1), 'матч')
  assert.equal(recapIronManCaption(3), 'матча')
  assert.equal(recapIronManCaption(9), 'матчей')
  assert.equal(recapIronManCaption(11), 'матчей')
  assert.equal(recapIronManCaption(14), 'матчей')
  assert.equal(recapFairPlayCaption({ teamName: 'Кронверк', cards: 1 }), 'карточка')
  assert.equal(recapFairPlayCaption({ teamName: 'Кронверк', cards: 0 }), 'карточек')
  assert.equal(recapFairPlayCaption({ teamName: 'Кронверк', cards: 11 }), 'карточек')
  assert.equal(recapFairPlayCaption({ teamName: 'Кронверк', cards: 14 }), 'карточек')
})

test('slide 6 numbers are personal values with unit captions', () => {
  assert.equal(recapClutchCaption(68), `голов в последние ${recapNb(2, 'минуты')}`)
  assert.equal(recapClutchCaption(1), `гол в последние ${recapNb(2, 'минуты')}`)
  assert.equal(recapClutchCaption(3), `гола в последние ${recapNb(2, 'минуты')}`)
  assert.equal(recapSniperValue(full.funStats?.bestGoalsPerMatch), '3,2')
  assert.equal(recapSniperCaption(), recapNb('гола за', 'матч'))
  assert.equal(
    recapSniperMeta(full.funStats?.bestGoalsPerMatch),
    `ПИК · ${recapNb(19, 'голов')} за ${recapNb(6, 'игр')}`,
  )
  assert.equal(recapHatTricksValue(full.funStats?.hatTricks), '3')
  assert.equal(recapHatTricksCaption(full.funStats?.hatTricks), 'хет-трика')
  assert.equal(recapHatTricksTag(full.funStats?.hatTricks), `🎯 Хет-трики года · ${recapNb('всего', 40)}`)
  assert.equal(recapHatTricksValue({ total: 40, leader: null }), '40')
  assert.equal(recapHatTricksCaption({ total: 40, leader: null }), `хет-триков ${recapNb('за', 'сезон')}`)
  assert.equal(recapHatTricksTag({ total: 40, leader: null }), '🎯 Хет-трики года')
  assert.equal(recapIronManCaption(9), 'матчей')
  assert.equal(recapIronManCaption(1), 'матч')
  assert.equal(recapIronManCaption(3), 'матча')
  assert.equal(recapFairPlayValue(full.funStats?.fairPlayTeam), '0')
  assert.equal(recapFairPlayCaption(full.funStats?.fairPlayTeam), 'карточек')
  assert.equal(recapFairPlaySub(full.funStats?.fairPlayTeam), recapNb('за', recapNb(6, 'матчей')))
  assert.equal(recapFairPlayValue({ teamName: 'Кронверк', cardsPerMatch: 0 }), '')
  assert.equal(recapHotDayCaption(84), `гола ${recapNb('за', 'день')}`)
  assert.equal(recapHotDayCaption(1), `гол ${recapNb('за', 'день')}`)
  assert.equal(recapHotDayCaption(5), `голов ${recapNb('за', 'день')}`)
  assert.equal(recapHotDayLine(full.funStats?.hottestDay), `${recapNb(1, 'ноя')} · ${recapNb(13, 'матчей')}`)
  assert.equal(
    recapFairPlayLine({ teamName: 'Кронверк', cards: 2, matches: 12, cardsPerMatch: 0.2 }),
    `${recapNb(2, 'карточки')} за ${recapNb(12, 'матчей')} · ${recapNb('0,2', recapNb('за', 'матч'))}`,
  )
})
