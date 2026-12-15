import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  DELETE_CONFLICT_TITLE,
  DELETE_FORBIDDEN_TEXT,
  DELETE_IMPACT_PLAIN,
  DELETE_MISSING_TEXT,
  DELETE_RETRY_TEXT,
  classifyDeleteError,
  deleteConfirmEnabled,
  deleteImpactFromLists,
  deleteImpactLine,
  deletedTournamentToast,
  tournamentNameMatches,
} from '../src/lib/deleteTournament.ts'

const view = readFileSync(new URL('../src/views/TournamentDetailView.vue', import.meta.url), 'utf8')
const card = readFileSync(new URL('../src/components/DeleteTournamentCard.vue', import.meta.url), 'utf8')
const dashboard = readFileSync(new URL('../src/views/admin/AdminDashboard.vue', import.meta.url), 'utf8')
const auth = readFileSync(new URL('../src/stores/auth.ts', import.meta.url), 'utf8')
const played = 'Нельзя удалить турнир: в нём есть сыгранные матчи'

test('the typed name matches ignoring case and end spaces', () => {
  assert.equal(tournamentNameMatches('  Кубок ИТМО ', 'кубок итмо'), true)
  assert.equal(tournamentNameMatches('кубок итмо', '  Кубок ИТМО'), true)
  assert.equal(tournamentNameMatches('Кубок  ИТМО', 'Кубок ИТМО'), false)
  assert.equal(tournamentNameMatches('Кубок', 'Кубок ИТМО'), false)
  assert.equal(deleteConfirmEnabled('  кубок ', 'Кубок'), true)
  assert.equal(deleteConfirmEnabled('Куб', 'Кубок'), false)
  assert.equal(deleteConfirmEnabled('  Кубок ', 'Кубок', true), false)
})

test('delete stays disabled until the name matches', () => {
  assert.match(card, /:disabled="!canDelete"/)
  assert.match(card, /deleteConfirmEnabled\(typed\.value, props\.tournamentName, pending\.value\)/)
  assert.match(card, /@submit\.prevent="submit"/)
  assert.match(card, /if \(!deleteConfirmEnabled\(typed\.value, props\.tournamentName, pending\.value\)\) return/)
})

test('409, 403, 401, 404 and 5xx keep the specified copy', () => {
  assert.deepEqual(classifyDeleteError({
    response: { status: 409, data: { message: played } },
  }), { kind: 'conflict', message: played })
  assert.equal(DELETE_CONFLICT_TITLE, 'Нельзя удалить турнир')
  assert.deepEqual(classifyDeleteError({ response: { status: 403, data: { message: 'forbidden' } } }), { kind: 'forbidden' })
  assert.deepEqual(classifyDeleteError({ response: { status: 401 } }), { kind: 'forbidden' })
  assert.equal(DELETE_FORBIDDEN_TEXT, 'Нет прав на удаление. Войдите как администратор.')
  assert.deepEqual(classifyDeleteError({ response: { status: 404, data: { message: 'gone' } } }), { kind: 'missing' })
  assert.equal(DELETE_MISSING_TEXT, 'Турнир уже удалён')
  assert.deepEqual(classifyDeleteError({ response: { status: 500, data: { message: 'boom' } } }), { kind: 'retry' })
  assert.deepEqual(classifyDeleteError({ response: { status: 503 } }), { kind: 'retry' })
  assert.deepEqual(classifyDeleteError(new Error('network')), { kind: 'retry' })
  assert.equal(DELETE_RETRY_TEXT, 'Не удалось удалить. Попробуйте ещё раз')
  assert.match(card, /DELETE_CONFLICT_TITLE/)
  assert.match(card, /DELETE_FORBIDDEN_TEXT/)
  assert.match(card, /DELETE_MISSING_TEXT/)
  assert.match(card, /DELETE_RETRY_TEXT/)
  assert.match(card, /Открыть матчи/)
  assert.match(card, /К списку турниров/)
  assert.match(card, /if \(outcome\.kind === 'retry'\) \{\s*retry\.value = true/)
  assert.doesNotMatch(card, /retry\.value = true[\s\S]{0,120}typed\.value = ''/)
})

test('counts are optional and the delete call adds no API fields', () => {
  assert.equal(deleteImpactLine(null, null), DELETE_IMPACT_PLAIN)
  assert.equal(deleteImpactLine(2, null), DELETE_IMPACT_PLAIN)
  assert.equal(deleteImpactFromLists({
    matches: null,
    matchesComplete: false,
    teams: null,
  }), DELETE_IMPACT_PLAIN)
  assert.equal(deleteImpactFromLists({
    matches: [{ status: 'SCHEDULED' }],
    matchesComplete: false,
    teams: [{}, {}],
  }), DELETE_IMPACT_PLAIN)
  assert.equal(deleteImpactFromLists({
    matches: [{ status: 'SCHEDULED' }, { status: 'FINISHED' }, { status: 'SCHEDULED' }],
    matchesComplete: true,
    teams: [{}, {}, {}],
  }), 'Удалятся: 2 запланированных матчей, сетка плей-офф, 3 заявок, правила выхода. Команды останутся.')
  assert.match(card, /api\.delete\(`\/tournaments\/\$\{id\}`\)/)
  assert.doesNotMatch(card, /scheduledCount|applicationCount|applicationsCount|entriesCount|deleteImpact/)
  assert.doesNotMatch(view, /scheduledCount|applicationCount|applicationsCount|entriesCount/)
  assert.match(view, /deleteImpactFromLists/)
  assert.equal(deletedTournamentToast('Кубок'), 'Турнир «Кубок» удалён')
})

test('the danger zone is the last admin-only card and the dialog follows the spec', () => {
  const adminEnd = view.indexOf('</AdminOnly>')
  const cardAt = view.indexOf('<DeleteTournamentCard')
  const sectionEnd = view.indexOf('</section>', cardAt)
  assert.ok(adminEnd > 0 && cardAt > adminEnd && sectionEnd > cardAt)
  assert.match(view, /v-if="tournament && auth\.canManageLeague"/)
  assert.match(auth, /const canManageLeague = computed\(\(\) => hasRole\('ADMIN'\)\)/)
  assert.match(card, /#fff8f7/)
  assert.match(card, /#f2c4c0/)
  assert.match(card, /#c0392b/)
  assert.match(card, /#e3a19c/)
  assert.match(card, /#5c6d82/)
  assert.match(card, /font-size: 13px/)
  assert.match(card, /max-width: 375px/)
  assert.match(card, /width: 440px/)
  assert.match(card, /rgba\(0, 20, 51, 0\.55\)/)
  assert.match(card, /max-width: 600px/)
  assert.match(card, /#d6453d/)
  assert.match(card, /#f5f8fb/)
  assert.match(card, /#fdecea/)
  assert.match(card, /#8e2a23/)
  assert.match(card, /nameInput\.value\?\.focus\(\)/)
  assert.match(card, /opener\.value\?\.focus\(\)/)
  assert.match(card, /event\.key !== 'Escape'/)
  assert.match(card, /@click\.self="closeDialog"/)
  assert.match(dashboard, /takeTournamentDeletedToast/)
  assert.match(dashboard, /role="status"/)
})
