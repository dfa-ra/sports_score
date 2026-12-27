import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  playerCardKpis,
  playerCardMarks,
  playerCardOutcomeClass,
  playerCardScoreLine,
  playerCardScoreParts,
} from '../src/lib/playerCard.ts'

const panel = readFileSync(new URL('../src/components/PlayerCardPanel.vue', import.meta.url), 'utf8')
const detail = readFileSync(new URL('../src/views/PlayerDetailView.vue', import.meta.url), 'utf8')
const profile = readFileSync(new URL('../src/views/ProfileView.vue', import.meta.url), 'utf8')

test('hero KPIs fall back to history length and zeros', () => {
  assert.deepEqual(playerCardKpis({}), { appearances: 0, goals: 0, assists: 0 })
  assert.deepEqual(
    playerCardKpis({ matchHistory: [{ matchId: 'a' }, { matchId: 'b' }] }),
    { appearances: 2, goals: 0, assists: 0 },
  )
  assert.deepEqual(
    playerCardKpis({ statistics: { appearances: 6, goals: 3, assists: 1 }, matchHistory: [] }),
    { appearances: 6, goals: 3, assists: 1 },
  )
  assert.deepEqual(
    playerCardKpis({ statistics: { goals: 4 }, matchHistory: [{}, {}, {}] }),
    { appearances: 3, goals: 4, assists: 0 },
  )
})

test('null scores never print undefined', () => {
  assert.equal(playerCardScoreLine({ homeScore: null, awayScore: null }), '– : –')
  assert.equal(playerCardScoreLine({ homeScore: undefined, awayScore: 2 }), '– : –')
  assert.equal(playerCardScoreLine({ status: 'SCHEDULED', homeScore: 0, awayScore: 0 }), '– : –')
  assert.equal(playerCardScoreLine({ status: 'FINISHED', homeScore: 2, awayScore: 1 }), '2 : 1')
  assert.deepEqual(playerCardScoreParts({ homeScore: null, awayScore: undefined }), { home: '–', away: '–' })
  assert.equal(playerCardScoreLine({ homeScore: null, awayScore: null }).includes('undefined'), false)
})

test('match chips use the history fields and Russian assist plurals', () => {
  assert.deepEqual(playerCardMarks({ goals: 7, assists: 2, yellowCards: 1, redCards: 1, minutesPlayed: 40 }), [
    { key: 'goals', text: '7Г' },
    { key: 'assists', text: '2 ассиста' },
    { key: 'yellow', text: '1Ж' },
    { key: 'red', text: '1К' },
    { key: 'minutes', text: "40'" },
  ])
  assert.equal(playerCardMarks({ assists: 1 })[0]?.text, '1 ассист')
  assert.equal(playerCardMarks({ assists: 5 })[0]?.text, '5 ассистов')
  assert.deepEqual(playerCardMarks({ goals: 0, assists: 0 }), [])
})

test('result badge follows the stored outcome', () => {
  assert.equal(playerCardOutcomeClass('WIN'), 'win')
  assert.equal(playerCardOutcomeClass('DRAW'), 'draw')
  assert.equal(playerCardOutcomeClass('LOSS'), 'loss')
  assert.equal(playerCardOutcomeClass(null), '')
})

test('player card panel keeps call sites and variant A hooks', () => {
  assert.match(detail, /PlayerCardPanel/)
  assert.match(panel, /editable/)
  assert.match(panel, /class="hero"/)
  assert.match(panel, /class="hero-kpis"/)
  assert.match(panel, /class="club-pill"/)
  assert.match(panel, /Игры \(\{\{ history\.length \}\}\)/)
  assert.match(panel, /Цифры/)
  assert.match(panel, /playerCardScoreLine/)
  assert.doesNotMatch(profile, /PlayerCardPanel/)
})
