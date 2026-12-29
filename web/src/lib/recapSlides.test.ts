import assert from 'node:assert/strict'
import test from 'node:test'
import {
  comebackBallWord,
  gameMinute,
  recapClutchGoals,
  recapCommonScoreLine,
  recapFairPlayLine,
  recapFinite,
  recapHasCharacter,
  recapHotDay,
  recapIsEmpty,
  recapNameParts,
  recapSameMatch,
  recapScore,
  recapNb,
  recapScorerMeta,
  recapSlides,
  recapStatBits,
  recapTeamsLine,
  type RecapPayload,
} from './recapSlides.ts'

test('empty recap has no slides', () => {
  assert.equal(recapIsEmpty({ year: 2026, summary: null, attack: null }), true)
  assert.deepEqual(recapSlides({ year: 2026, summary: null }), [])
})

test('null blocks are skipped and the final card stays', () => {
  const payload: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 4, goals: 9, goalsPerMatch: 2.3, teams: 4, players: 12, tournamentsCount: 1 },
    attack: { topScorers: [{ playerName: 'Смирнов Иван', goals: 3 }], topAssister: null, topGoalContributions: null, topDuo: null },
    goalRecords: null,
    goalsByTime: null,
    teamRecords: { bestAttack: { teamName: 'Физтех', goals: 8 }, bestDefense: null, longestWinStreak: null },
    matchRecords: null,
    goalkeepersAndSaves: null,
    discipline: { totalYellowCards: 2, totalRedCards: null, hottestMatch: null, cleanestTeam: null },
    funStats: null,
    personal: null,
  }
  assert.deepEqual(
    recapSlides(payload).map((slide) => slide.id),
    ['summary', 'attack', 'teams', 'matches', 'final'],
  )
})

test('timing slide appears only when goalsByTime has data', () => {
  const withTiming: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    goalsByTime: {
      buckets: [{ label: "5–10'", goals: 3 }],
      mostProductiveBucket: { label: "5–10'", goals: 3 },
      firstHalfGoals: 2,
      secondHalfGoals: 1,
      firstHalfShare: 66.7,
      secondHalfShare: 33.3,
      lastTwoMinutesGoals: 1,
    },
    goalkeepersAndSaves: { mostCleanSheets: { playerName: 'Волков Артём', cleanSheets: 2 } },
  }
  assert.deepEqual(
    recapSlides(withTiming).map((slide) => slide.id),
    ['summary', 'timing', 'teams', 'character', 'final'],
  )

  const withoutTiming: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    goalsByTime: null,
    goalkeepersAndSaves: { mostCleanSheets: { playerName: 'Волков Артём', cleanSheets: 2 } },
  }
  assert.deepEqual(
    recapSlides(withoutTiming).map((slide) => slide.id),
    ['summary', 'teams', 'final'],
  )
})

test('records slide keeps the match haul and leaves timed goals to the histogram', () => {
  const timedOnly: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    goalRecords: {
      fastestGoal: { playerName: 'Волков Максим', gameTimeSeconds: 540 },
      latestGoal: { playerName: 'Орлов Илья', gameTimeSeconds: 1980 },
      bestSingleMatchPerformance: null,
    },
    goalsByTime: {
      buckets: [{ label: "5–10'", goals: 3 }],
      mostProductiveBucket: { label: "5–10'", goals: 3 },
    },
  }
  assert.deepEqual(
    recapSlides(timedOnly).map((slide) => slide.id),
    ['summary', 'timing', 'final'],
  )

  const withHaul: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    goalRecords: {
      fastestGoal: { playerName: 'Волков Максим', gameTimeSeconds: 540 },
      latestGoal: { playerName: 'Орлов Илья', gameTimeSeconds: 1980 },
      bestSingleMatchPerformance: { playerName: 'Смирнов Иван', goals: 3 },
    },
    goalsByTime: {
      buckets: [{ label: "5–10'", goals: 3 }],
      mostProductiveBucket: { label: "5–10'", goals: 3 },
    },
  }
  assert.deepEqual(
    recapSlides(withHaul).map((slide) => slide.id),
    ['summary', 'attack', 'timing', 'final'],
  )
})

test('goal clock keeps seconds and never collapses a one-second goal to 0 minutes', () => {
  assert.equal(gameMinute(1), '0:01')
  assert.equal(gameMinute(59), '0:59')
  assert.equal(gameMinute(1980), '33:00')
  assert.equal(gameMinute(540), '9:00')
  assert.equal(gameMinute(0), '')
  assert.equal(gameMinute(null), '')
  assert.equal(gameMinute(Number.NaN), '')
})

test('comeback deficit uses the genitive ball form', () => {
  assert.equal(comebackBallWord(1), 'мяча')
  assert.equal(comebackBallWord(21), 'мяча')
  assert.equal(comebackBallWord(2), 'мячей')
  assert.equal(comebackBallWord(11), 'мячей')
  assert.equal(comebackBallWord(5), 'мячей')
})

test('personal slide appears only when the API sent a player block', () => {
  const payload: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 1 },
    personal: { playerName: 'Смирнов Иван', appearances: 1, goals: 1 },
  }
  assert.deepEqual(
    recapSlides(payload).map((slide) => slide.id),
    ['summary', 'personal', 'final'],
  )
})

test('character slide appears for fun stats or last-two-minute goals and hides when they are null', () => {
  const withFun: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    funStats: {
      ironMan: { playerName: 'Козлов Пётр', matches: 18 },
      hatTricks: null,
      bestGoalsPerMatch: null,
      fairPlayTeam: null,
      hottestDay: null,
    },
  }
  assert.equal(recapHasCharacter(withFun), true)
  assert.deepEqual(
    recapSlides(withFun).map((slide) => slide.id),
    ['summary', 'character', 'final'],
  )

  const oldBackend: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    funStats: undefined,
    goalsByTime: { buckets: [{ label: "0–5'", goals: 1 }] },
  }
  assert.equal(recapHasCharacter(oldBackend), false)
  assert.deepEqual(
    recapSlides(oldBackend).map((slide) => slide.id),
    ['summary', 'timing', 'final'],
  )

  const zeroClutch: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    goalsByTime: { lastTwoMinutesGoals: 0 },
  }
  assert.equal(recapClutchGoals(zeroClutch), null)
  assert.equal(recapHasCharacter(zeroClutch), false)
})

test('optional v3 numbers never print NaN, null or undefined', () => {
  assert.equal(recapFinite(null), null)
  assert.equal(recapFinite(undefined), null)
  assert.equal(recapFinite(Number.NaN), null)
  assert.equal(recapScore(15, 0), '15 : 0')
  assert.equal(recapScore(null, 2), '')
  assert.equal(recapScore(Number.NaN, 1), '')
  assert.equal(recapCommonScoreLine({ score: '4:2', count: 7 }), `4 : 2 · ${recapNb(7, 'раз')}`)
  assert.equal(recapCommonScoreLine({ score: '6 : 6', count: 1 }), `6 : 6 · ${recapNb(1, 'раз')}`)
  assert.equal(recapCommonScoreLine({ score: '4:2', count: 0 }), '')
  assert.equal(recapCommonScoreLine(null), '')
  assert.equal(recapTeamsLine('Физтех', 'Невский'), 'Физтех — Невский')
  assert.equal(recapTeamsLine('Физтех', null), 'Физтех')
  assert.equal(recapTeamsLine(undefined, undefined), '')
})

test('the same finished match is merged only when both ids are present and equal', () => {
  assert.equal(recapSameMatch({ matchId: 'm1' }, { matchId: 'm1' }), true)
  assert.equal(recapSameMatch({ matchId: 'm1' }, { matchId: 'm2' }), false)
  assert.equal(recapSameMatch({ matchId: null }, { matchId: null }), false)
  assert.equal(recapSameMatch({}, { matchId: 'm1' }), false)
})

test('recap names, dates and fair-play lines stay on Russian copy', () => {
  assert.deepEqual(recapNameParts('Смирнов Иван'), { lastName: 'Смирнов', firstName: 'Иван' })
  assert.deepEqual(recapNameParts('Белов'), { lastName: 'Белов', firstName: '' })
  assert.deepEqual(recapNameParts('  '), { lastName: '', firstName: '' })
  assert.equal(recapHotDay('2026-11-15'), recapNb(15, 'ноя'))
  assert.equal(recapHotDay('2026-01-03'), recapNb(3, 'янв'))
  assert.equal(recapHotDay(null), '')
  assert.equal(
    recapFairPlayLine({ teamName: 'Кронверк', cards: 2, matches: 12, cardsPerMatch: 0.2 }),
    `${recapNb(2, 'карточки')} за ${recapNb(12, 'матчей')} · ${recapNb('0,2', recapNb('за', 'матч'))}`,
  )
  assert.equal(
    recapScorerMeta({ playerName: 'Смирнов Иван', goals: 18, appearances: 10 }),
    `${recapNb(10, 'игр')} · ${recapNb('1,8', 'г/матч')}`,
  )
  assert.equal(recapScorerMeta({ playerName: 'Смирнов Иван', goals: 18, appearances: 0 }), '')
  assert.deepEqual(recapStatBits(`${recapNb(9, 'игр')} · ${recapNb('0,8', 'г/матч')}`), [recapNb(9, 'игр'), recapNb('0,8', 'г/матч')])
})
