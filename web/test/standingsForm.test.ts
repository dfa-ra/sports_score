import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { formEntries } from '../src/lib/matchPresentation.ts'
import { standingFormAriaLabel, standingFormFromNewestFirst, standingFormPipTitle, standingFormSlots } from '../src/lib/standings.ts'

const table = readFileSync(new URL('../src/components/StandingTable.vue', import.meta.url), 'utf8')
const groups = readFileSync(new URL('../src/components/CardsStandings.vue', import.meta.url), 'utf8')
const page = readFileSync(new URL('../src/views/TableView.vue', import.meta.url), 'utf8')
const form = readFileSync(new URL('../src/components/StandingForm.vue', import.meta.url), 'utf8')
const css = readFileSync(new URL('../src/styles/main.css', import.meta.url), 'utf8')
const matchPage = readFileSync(new URL('../src/views/MatchDetailView.vue', import.meta.url), 'utf8')
const tournamentPage = readFileSync(new URL('../src/views/TournamentDetailView.vue', import.meta.url), 'utf8')

function letters(formMarks: Parameters<typeof standingFormSlots>[0]) {
  return standingFormSlots(formMarks).map((slot) => slot?.result ?? null)
}

test('zero played matches are four empty slots', () => {
  assert.equal(standingFormSlots([]).length, 4)
  assert.deepEqual(letters([]), [null, null, null, null])
  assert.deepEqual(letters(undefined), [null, null, null, null])
  assert.deepEqual(letters(null), [null, null, null, null])
})

test('one played match sits in the rightmost slot', () => {
  const slots = standingFormSlots([{ result: 'L', technical: true }])
  assert.deepEqual(letters([{ result: 'W', technical: false }]), [null, null, null, 'W'])
  assert.equal(slots[3]?.result, 'L')
  assert.equal(slots[3]?.technical, true)
  assert.equal(slots[0], null)
  assert.equal(slots[2], null)
})

test('two played matches keep empty slots on the left and the newest on the right', () => {
  const slots = standingFormSlots([
    { result: 'W', technical: false },
    { result: 'L', technical: true },
  ])
  assert.deepEqual(letters([
    { result: 'W', technical: false },
    { result: 'L', technical: true },
  ]), [null, null, 'W', 'L'])
  assert.equal(slots[2]?.technical, false)
  assert.equal(slots[3]?.technical, true)
  assert.equal(slots[0], null)
})

test('three played matches pack to the right with the newest last', () => {
  const slots = standingFormSlots([
    { result: 'D', technical: false },
    { result: 'W', technical: false },
    { result: 'L', technical: true },
  ])
  assert.deepEqual(letters([
    { result: 'D', technical: false },
    { result: 'W', technical: false },
    { result: 'L', technical: true },
  ]), [null, 'D', 'W', 'L'])
  assert.equal(slots[3]?.technical, true)
  assert.equal(slots[0], null)
})

test('more than four form marks keep the last four without changing their order', () => {
  const five = [
    { result: 'D', technical: false },
    { result: 'W', technical: false },
    { result: 'L', technical: true },
    { result: 'W', technical: false },
    { result: 'L', technical: true },
  ]
  const copy = JSON.parse(JSON.stringify(five))
  assert.deepEqual(letters(five), ['W', 'L', 'W', 'L'])
  assert.deepEqual(standingFormSlots(five).map((slot) => slot?.technical ?? null), [false, true, false, true])
  assert.deepEqual(five, copy)

  const seven = ['W', 'D', 'L', 'W', 'W', 'D', 'L']
  assert.deepEqual(letters(seven), ['W', 'W', 'D', 'L'])
})

test('a mutual forfeit counts as played and stays newest on the right', () => {
  const slots = standingFormSlots([
    { result: 'W', technical: false },
    { result: 'D', technical: false },
    { result: 'W', technical: false },
    { result: 'L', technical: true },
    { result: 'L', technical: true },
  ])
  assert.deepEqual(slots.map((slot) => slot?.result), ['D', 'W', 'L', 'L'])
  assert.deepEqual(slots.map((slot) => slot?.technical), [false, false, true, true])
})

test('a newest-first list is shown oldest on the left and newest on the right', () => {
  assert.deepEqual(
    standingFormFromNewestFirst(['В', 'Н', 'П']).map((slot) => slot?.result ?? null),
    [null, 'П', 'Н', 'В'],
  )
  assert.deepEqual(
    standingFormFromNewestFirst([
      { letter: 'П', technical: true },
      { letter: 'В', technical: false },
    ]).map((slot) => ({ result: slot?.result ?? null, technical: slot?.technical ?? null })),
    [
      { result: null, technical: null },
      { result: null, technical: null },
      { result: 'В', technical: false },
      { result: 'П', technical: true },
    ],
  )
})

test('an empty slot is not a technical forfeit and string marks stay results', () => {
  const slots = standingFormSlots(['В', 'П'])
  assert.equal(slots[0], null)
  assert.equal(slots[1], null)
  assert.deepEqual(slots[2], { result: 'В', technical: false })
  assert.deepEqual(slots[3], { result: 'П', technical: false })
})

test('standings tables use a fixed form column instead of a content-sized one', () => {
  for (const source of [table, groups, page]) {
    assert.equal(source.includes('minmax(5.6rem, auto)'), false)
    assert.match(source, /var\(--standing-form-col\)/)
  }
  assert.match(table, /StandingForm/)
  assert.match(groups, /StandingForm/)
  assert.match(form, /standingFormSlots/)
  assert.match(form, /flex-wrap:\s*nowrap/)
  assert.match(form, /class="pip blank"|'blank'/)
  assert.match(form, />ТП</)
  const desktop = css.slice(0, css.indexOf('@media (max-width: 720px)'))
  const mobile = css.slice(css.indexOf('@media (max-width: 720px)'))
  assert.match(desktop, /--standing-form-slot:\s*18px/)
  assert.match(desktop, /--standing-form-gap:\s*4px/)
  assert.match(mobile, /--standing-form-slot:\s*16px/)
  assert.match(mobile, /--standing-form-gap:\s*4px/)
  assert.equal(desktop.includes('--standing-form-slot: 16px'), false)
  assert.equal(css.includes('--standing-form-gap: 3px'), false)
  assert.match(form, /1\.5px solid #c5d0dc/)
  assert.match(form, /pip\.pending/)
  assert.match(table, /subgrid/)
  assert.match(groups, /subgrid/)
  assert.match(page, /subgrid/)
  assert.match(table, /var\(--standing-goals\)/)
  assert.match(groups, /var\(--standing-goals\)/)
  assert.match(desktop, /--standing-goals:\s*4\.75rem/)
  assert.match(desktop, /--standing-o-form-gap:\s*12px/)
  assert.match(desktop, /--standing-points:\s*2\.75rem/)
  assert.match(desktop, /--standing-row-inset:\s*14px/)
  assert.match(desktop, /--standing-form-track:/)
  assert.match(table, /padding-right:\s*var\(--standing-row-inset\)/)
  assert.match(groups, /padding-right:\s*var\(--standing-row-inset\)/)
  assert.equal(table.includes('padding: 0 0.85rem'), false)
  assert.equal(groups.includes('padding: 0 0.85rem'), false)
  assert.match(mobile, /--standing-goals:\s*52px/)
  assert.match(table, /var\(--standing-points\)/)
  assert.match(table, /var\(--standing-form-track\)/)
  assert.match(groups, /var\(--standing-points\)/)
  assert.match(groups, /var\(--standing-form-track\)/)
  assert.match(table, /padding-left:\s*16px/)
  assert.match(groups, /column-gap:\s*6px/)
  assert.match(table, /justify-content:\s*flex-end/)
  assert.match(groups, /justify-content:\s*flex-end/)
  assert.match(page, /StandingForm pending/)
  assert.match(page, /class="sk-logo"/)
  assert.match(page, /width:\s*60%/)
  assert.match(tournamentPage, /class="skel-logo"/)
  assert.match(matchPage, /StandingForm/)
  assert.match(matchPage, /standingFormFromNewestFirst/)
  assert.match(matchPage, /последние 4/)
  assert.match(tournamentPage, /StandingForm pending/)
  assert.equal(matchPage.includes('нет матчей'), false)
})

test('form aria-label lists played results and the pip title uses opponent and score only together', () => {
  const four = standingFormSlots(['W', 'W', 'D', 'L'])
  assert.equal(standingFormAriaLabel(four), 'Последние 4 матча: победа, победа, ничья, поражение')
  assert.equal(standingFormPipTitle(four[0]), 'Победа')
  assert.equal(standingFormPipTitle(four[2]), 'Ничья')
  assert.equal(standingFormPipTitle(four[3]), 'Поражение')
  assert.equal(standingFormPipTitle(null), undefined)

  const two = standingFormSlots([{ result: 'В' }, { result: 'П', technical: true }])
  assert.equal(standingFormAriaLabel(two), 'Последние матчи: победа, поражение')
  assert.equal(standingFormAriaLabel(standingFormSlots([])), 'Матчей пока нет')
  assert.equal(standingFormAriaLabel(standingFormSlots(['Н'])), 'Последние матчи: ничья')

  assert.equal(standingFormPipTitle({ result: 'W', score: '3:1' }), 'Победа')
  assert.equal(standingFormPipTitle({ result: 'W', opponent: 'QA-В Бета' }), 'Победа')
  assert.equal(
    standingFormPipTitle({ result: 'W', score: '3:1', opponent: 'QA-В Бета' }),
    'Победа · 3:1 · QA-В Бета',
  )

  const team = 'home-id'
  const entries = formEntries([
    {
      id: 'away-win',
      status: 'FINISHED',
      homeTeamId: 'other',
      awayTeamId: team,
      homeTeamName: 'QA-В Бета',
      homeScore: 1,
      awayScore: 3,
      startedAt: '2026-10-01T12:00:00Z',
    },
    {
      id: 'home-win',
      status: 'FINISHED',
      homeTeamId: team,
      awayTeamId: 'other',
      awayTeamName: 'QA-В Бета',
      homeScore: 3,
      awayScore: 1,
      startedAt: '2026-11-01T12:00:00Z',
    },
  ], team)
  const fromMatches = standingFormFromNewestFirst(entries)
  assert.equal(standingFormAriaLabel(fromMatches), 'Последние матчи: победа, победа')
  assert.equal(standingFormPipTitle(fromMatches[2]), 'Победа · 3:1 · QA-В Бета')
  assert.equal(standingFormPipTitle(fromMatches[3]), 'Победа · 3:1 · QA-В Бета')

  const scoreOnly = standingFormFromNewestFirst(formEntries([
    {
      id: 'named-missing',
      status: 'FINISHED',
      homeTeamId: team,
      awayTeamId: 'other',
      homeScore: 2,
      awayScore: 0,
      startedAt: '2026-11-02T12:00:00Z',
    },
  ], team))
  assert.equal(standingFormPipTitle(scoreOnly[3]), 'Победа')

  assert.match(form, /:role="pending \? undefined : 'img'"/)
  assert.match(form, /standingFormAriaLabel/)
  assert.match(form, /standingFormPipTitle/)
  assert.match(form, /:aria-hidden="pending \|\| !mark \? 'true' : undefined"/)
})

test('tournament table uses a compact column set while its section is from 773px to 904px', () => {
  assert.match(tournamentPage, /container-type:\s*inline-size/)
  assert.match(tournamentPage, /container-name:\s*tourtable/)
  assert.match(tournamentPage, /--tour-table-compact-columns:\s*calc\(2\.2rem \+ var\(--standing-row-inset\)\) minmax\(5rem, 1fr\) 1\.75rem 3\.5rem 2rem var\(--standing-form-track\)/)
  assert.match(groups, /@container tourtable \(max-width: 904px\)/)
  assert.match(groups, /grid-template-columns:\s*var\(--tour-table-compact-columns\)/)
  assert.match(groups, /\.desk \.stat \{ display: none; \}/)
  assert.match(groups, /\.desk \.club b \{ min-width: 2rem; \}/)
  assert.match(groups, /class="stat"/)
  assert.match(groups, /:title="clubName\(row\)"/)
  assert.match(tournamentPage, /@container tourtable \(max-width: 904px\)/)
  assert.match(tournamentPage, /grid-template-columns:\s*var\(--tour-table-compact-columns\)/)
  assert.match(tournamentPage, /class="skel-stat"/)
  const desktop = groups.slice(0, groups.indexOf('@container tourtable (max-width: 904px)'))
  assert.match(desktop, /grid-template-columns: calc\(2\.2rem \+ var\(--standing-row-inset\)\) minmax\(0, 1fr\) 2rem 2rem 2rem 2rem var\(--standing-goals\) var\(--standing-points\) var\(--standing-form-track\)/)
  assert.equal(desktop.includes('.desk .form-col { display: none; }'), false)
  assert.match(groups, /@media \(max-width: 720px\) \{\s*\.desk \{ display: none; \}/)
  assert.match(tournamentPage, /@media \(max-width: 720px\) \{\s*\.keys-wdl \{ display: inline; \}/)
  assert.match(tournamentPage, /\.table-skel \.skel-line \{\s*display: grid;/)
  assert.equal(page.includes('container-name: tourtable'), false)
  assert.equal(page.includes('@container tourtable'), false)
  assert.equal(groups.includes('@media (min-width: 721px) and (max-width: 904px)'), false)
  assert.equal(tournamentPage.includes('@media (min-width: 721px) and (max-width: 904px)'), false)
  assert.equal(groups.includes('@media (max-width: 772px)'), false)
  assert.equal(tournamentPage.includes('@media (max-width: 772px)'), false)
  const compactSkel = tournamentPage.slice(
    tournamentPage.indexOf('@container tourtable (max-width: 904px)'),
    tournamentPage.indexOf('@container tourtable (max-width: 772px)'),
  )
  assert.match(compactSkel, /grid-template-columns:\s*var\(--tour-table-compact-columns\)/)
  assert.match(compactSkel, /grid-column:\s*6/)
  assert.match(compactSkel, /\.table-skel \.skel-stat:nth-child\(4\) \{ grid-column: 3; \}/)
  assert.match(compactSkel, /\.table-skel \.skel-stat:nth-child\(5\) \{ grid-column: 4;/)
  assert.match(compactSkel, /\.table-skel \.skel-stat:nth-child\(6\) \{ grid-column: 5; \}/)
  assert.equal(compactSkel.includes('--tour-table-name-columns'), false)
})

test('tournament table puts the mobile form under the name while its section is at most 772px', () => {
  assert.match(tournamentPage, /--tour-table-name-columns:\s*calc\(2\.2rem \+ var\(--standing-row-inset\)\) minmax\(calc\(150px \+ 28px \+ 0\.45rem\), 1fr\) 1\.75rem 3\.5rem 2rem/)
  assert.match(groups, /@container tourtable \(max-width: 772px\)/)
  assert.match(groups, /grid-template-columns:\s*var\(--tour-table-name-columns\)/)
  assert.match(groups, /\.desk \.form-col \{ display: none; \}/)
  assert.match(groups, /\.desk \.form-inline \{/)
  assert.match(groups, /--standing-form-slot:\s*16px/)
  assert.match(groups, /class="form-inline"/)
  const narrow = groups.slice(groups.indexOf('@container tourtable (max-width: 772px)'))
  assert.match(narrow, /--standing-form-slot:\s*16px/)
  assert.equal(narrow.includes('--standing-form-slot: 18px'), false)
  const stackedSkel = tournamentPage.slice(
    tournamentPage.indexOf('@container tourtable (max-width: 772px)'),
    tournamentPage.indexOf('@media (max-width: 720px)', tournamentPage.indexOf('@container tourtable (max-width: 772px)')),
  )
  assert.match(stackedSkel, /grid-template-columns:\s*var\(--tour-table-name-columns\)/)
  assert.match(stackedSkel, /width:\s*76px/)
  assert.match(stackedSkel, /height:\s*16px/)
  assert.match(stackedSkel, /--standing-form-slot:\s*16px/)
  assert.match(stackedSkel, /\.table-skel \.skel-stat:nth-child\(4\) \{ grid-column: 3; \}/)
  assert.match(stackedSkel, /\.table-skel \.skel-stat:nth-child\(5\) \{ grid-column: 4;/)
  assert.match(stackedSkel, /\.table-skel \.skel-stat:nth-child\(6\) \{ grid-column: 5; \}/)
  assert.equal(stackedSkel.includes('.table-skel .skel-stat { display: none; }'), false)
})
