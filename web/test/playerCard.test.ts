import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  playerCardHasKpis,
  playerCardKpis,
  playerCardMarks,
  playerCardOutcomeClass,
  playerCardOutcomeMark,
  playerCardScoreLine,
  playerCardScoreParts,
} from '../src/lib/playerCard.ts'

const panel = readFileSync(new URL('../src/components/PlayerCardPanel.vue', import.meta.url), 'utf8')
const detail = readFileSync(new URL('../src/views/PlayerDetailView.vue', import.meta.url), 'utf8')
const profile = readFileSync(new URL('../src/views/ProfileView.vue', import.meta.url), 'utf8')

test('hero KPIs hide when statistics has none of the three fields', () => {
  assert.equal(playerCardHasKpis(undefined), false)
  assert.equal(playerCardHasKpis({ yellowCards: 1 }), false)
  assert.equal(playerCardHasKpis({ goals: 4 }), true)
  assert.deepEqual(playerCardKpis({}), { appearances: 0, goals: 0, assists: 0 })
  assert.deepEqual(
    playerCardKpis({ statistics: { appearances: 6, goals: 3, assists: 1 } }),
    { appearances: 6, goals: 3, assists: 1 },
  )
  assert.deepEqual(
    playerCardKpis({ statistics: { goals: 4 } }),
    { appearances: 0, goals: 4, assists: 0 },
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

test('match chips use Russian plurals for goals and assists', () => {
  assert.deepEqual(playerCardMarks({ goals: 7, assists: 2, yellowCards: 1, redCards: 1, minutesPlayed: 40 }), [
    { key: 'goals', text: '7 голов' },
    { key: 'assists', text: '2 ассиста' },
    { key: 'yellow', text: '1Ж' },
    { key: 'red', text: '1К' },
    { key: 'minutes', text: "40'" },
  ])
  assert.equal(playerCardMarks({ goals: 1 })[0]?.text, '1 гол')
  assert.equal(playerCardMarks({ goals: 2 })[0]?.text, '2 гола')
  assert.equal(playerCardMarks({ goals: 11 })[0]?.text, '11 голов')
  assert.equal(playerCardMarks({ assists: 1 })[0]?.text, '1 ассист')
  assert.equal(playerCardMarks({ assists: 5 })[0]?.text, '5 ассистов')
  assert.deepEqual(playerCardMarks({ goals: 0, assists: 0 }), [])
})

test('result badge follows the stored outcome and draw is Н', () => {
  assert.equal(playerCardOutcomeClass('WIN'), 'win')
  assert.equal(playerCardOutcomeClass('DRAW'), 'draw')
  assert.equal(playerCardOutcomeClass('LOSS'), 'loss')
  assert.equal(playerCardOutcomeClass(null), '')
  assert.equal(playerCardOutcomeMark('DRAW'), 'Н')
  assert.equal(playerCardOutcomeMark(null), '')
})

test('player card panel keeps call sites and variant A hooks', () => {
  assert.match(detail, /PlayerCardPanel/)
  assert.match(detail, /skel-hero/)
  assert.match(detail, /skel-row/)
  assert.match(detail, /AdminOnly/)
  assert.match(detail, /CopyChip/)
  assert.match(panel, /editable/)
  assert.match(panel, /class="hero"/)
  assert.match(panel, /class="hero-kpis"/)
  assert.match(panel, /class="club-pill"/)
  assert.match(panel, />\s*Игры\s*</)
  assert.doesNotMatch(panel, /Игры \(\{\{ history\.length \}\}\)/)
  assert.match(panel, />\s*Цифры\s*</)
  assert.doesNotMatch(panel, /Вся статистика/)
  assert.match(panel, /align="end"/)
  assert.match(panel, /align="start"/)
  assert.match(panel, /playerCardScoreLine/)
  assert.doesNotMatch(panel, /\.sides span/)
  assert.doesNotMatch(profile, /PlayerCardPanel/)
})
