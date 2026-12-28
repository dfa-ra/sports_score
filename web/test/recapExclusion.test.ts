import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  applyRecapExclusionResponse,
  recapExclusionPath,
  RECAP_EXCLUDE_LABEL,
  RECAP_EXCLUDED_OK,
  RECAP_EXCLUSION_ERROR,
  RECAP_HIDDEN_BADGE,
  RECAP_INCLUDE_LABEL,
  RECAP_INCLUDED_NOTE,
  RECAP_INCLUDED_OK,
  tournamentExcludedFromRecap,
} from '../src/lib/recapExclusion.ts'

const view = readFileSync(new URL('../src/views/TournamentDetailView.vue', import.meta.url), 'utf8')

test('excludeFromRecap is true only when the DTO flag is exactly true', () => {
  assert.equal(tournamentExcludedFromRecap(undefined), false)
  assert.equal(tournamentExcludedFromRecap(null), false)
  assert.equal(tournamentExcludedFromRecap({}), false)
  assert.equal(tournamentExcludedFromRecap({ excludeFromRecap: false }), false)
  assert.equal(tournamentExcludedFromRecap({ excludeFromRecap: null }), false)
  assert.equal(tournamentExcludedFromRecap({ excludeFromRecap: true }), true)
})

test('PATCH path matches the recap-exclusion contract', () => {
  assert.equal(recapExclusionPath('tour-9'), '/tournaments/tour-9/recap-exclusion')
})

test('local tournament state follows the PATCH response, then the requested flag', () => {
  const current = { id: 't1', name: 'Кубок', excludeFromRecap: false }
  assert.deepEqual(
    applyRecapExclusionResponse(current, { id: 't1', name: 'Кубок', excludeFromRecap: true }, true),
    { id: 't1', name: 'Кубок', excludeFromRecap: true },
  )
  assert.equal(applyRecapExclusionResponse(current, {}, true).excludeFromRecap, true)
  assert.equal(applyRecapExclusionResponse(current, { excludeFromRecap: false }, true).excludeFromRecap, false)
})

test('the admin settings block owns the recap toggle and labels', () => {
  const adminOpen = view.indexOf('<AdminOnly v-if="tournament && auth.canManageLeague"')
  const settings = view.indexOf('<h2>Настройки турнира</h2>')
  const recapBar = view.indexOf('class="recap-bar"')
  const form = view.indexOf('<form class="stack" novalidate @submit.prevent="save">')
  const adminEnd = view.indexOf('</AdminOnly>')
  assert.ok(adminOpen >= 0)
  assert.ok(settings > adminOpen && recapBar > settings && recapBar < form && form < adminEnd)

  assert.match(view, /api\.patch\(recapExclusionPath\(id\), \{ excludeFromRecap: next \}\)/)
  assert.match(view, /:disabled="recapPending"/)
  assert.match(view, /RECAP_HIDDEN_BADGE/)
  assert.match(view, /RECAP_INCLUDE_LABEL/)
  assert.match(view, /RECAP_EXCLUDE_LABEL/)
  assert.match(view, /RECAP_INCLUDED_NOTE/)
  assert.match(view, /RECAP_EXCLUDED_OK/)
  assert.match(view, /RECAP_INCLUDED_OK/)
  assert.match(view, /apiError\(e, RECAP_EXCLUSION_ERROR\)/)
  assert.doesNotMatch(view, /\/backend\//)

  assert.equal(RECAP_EXCLUDE_LABEL, 'Убрать из итогов года')
  assert.equal(RECAP_INCLUDE_LABEL, 'Вернуть в итоги года')
  assert.equal(RECAP_HIDDEN_BADGE, 'Скрыт из итогов года')
  assert.equal(RECAP_INCLUDED_NOTE, 'Турнир входит в «Итоги года».')
  assert.equal(RECAP_EXCLUDED_OK, 'Турнир скрыт из итогов года.')
  assert.equal(RECAP_INCLUDED_OK, 'Турнир снова в итогах года.')
  assert.equal(RECAP_EXCLUSION_ERROR, 'Не удалось изменить участие в итогах года.')
})
