import assert from 'node:assert/strict'
import test from 'node:test'
import { comebackBallWord, gameMinute, recapIsEmpty, recapSlides, type RecapPayload } from './recapSlides.ts'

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
    personal: null,
  }
  assert.deepEqual(
    recapSlides(payload).map((slide) => slide.id),
    ['summary', 'attack', 'teams', 'discipline', 'final'],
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
    ['summary', 'timing', 'keepers', 'final'],
  )

  const withoutTiming: RecapPayload = {
    year: 2026,
    summary: { matchesPlayed: 2 },
    goalsByTime: null,
    goalkeepersAndSaves: { mostCleanSheets: { playerName: 'Волков Артём', cleanSheets: 2 } },
  }
  assert.deepEqual(
    recapSlides(withoutTiming).map((slide) => slide.id),
    ['summary', 'keepers', 'final'],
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
    ['summary', 'records', 'timing', 'final'],
  )
})

test('goal clock keeps seconds and never collapses a one-second goal to 0 minutes', () => {
  assert.equal(gameMinute(1), '0:01')
  assert.equal(gameMinute(59), '0:59')
  assert.equal(gameMinute(1980), '33:00')
  assert.equal(gameMinute(540), '9:00')
  assert.equal(gameMinute(0), '')
  assert.equal(gameMinute(null), '')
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
