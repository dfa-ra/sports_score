import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  DELETE_CONFLICT_BODY,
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
const lib = readFileSync(new URL('../src/lib/deleteTournament.ts', import.meta.url), 'utf8')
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
  assert.match(card, /DELETE_CONFLICT_BODY/)
  assert.equal(DELETE_CONFLICT_BODY, 'В нём есть сыгранные матчи. Удалить можно только турнир, где ни один матч не начинался.')
  assert.doesNotMatch(card, /serverText|outcome\.message/)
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
  assert.equal(deleteImpactLine(2, null), 'Удалятся: 2 запланированных матча, сетка плей-офф, заявки, правила выхода. Команды останутся.')
  assert.equal(deleteImpactLine(null, 4), 'Удалятся: запланированные матчи, сетка плей-офф, 4 заявки, правила выхода. Команды останутся.')
  assert.equal(deleteImpactLine(0, 0), 'Удалятся: сетка плей-офф, правила выхода. Команды останутся.')
  assert.equal(deleteImpactLine(0, null), 'Удалятся: сетка плей-офф, заявки, правила выхода. Команды останутся.')
  assert.equal(deleteImpactLine(null, 0), 'Удалятся: запланированные матчи, сетка плей-офф, правила выхода. Команды останутся.')
  for (const [count, matches, entries] of [
    [1, '1 запланированный матч', '1 заявка'],
    [2, '2 запланированных матча', '2 заявки'],
    [5, '5 запланированных матчей', '5 заявок'],
    [11, '11 запланированных матчей', '11 заявок'],
    [21, '21 запланированный матч', '21 заявка'],
    [22, '22 запланированных матча', '22 заявки'],
    [25, '25 запланированных матчей', '25 заявок'],
  ] as const) {
    assert.equal(
      deleteImpactLine(count, count),
      `Удалятся: ${matches}, сетка плей-офф, ${entries}, правила выхода. Команды останутся.`,
    )
  }
  assert.equal(deleteImpactFromLists({
    matches: null,
    matchesComplete: false,
    teams: null,
  }), DELETE_IMPACT_PLAIN)
  assert.equal(deleteImpactFromLists({
    matches: [{ status: 'SCHEDULED' }, { status: 'FINISHED' }],
    matchesComplete: false,
    teams: [{}, {}],
  }), 'Удалятся: запланированные матчи, сетка плей-офф, 2 заявки, правила выхода. Команды останутся.')
  assert.equal(deleteImpactFromLists({
    matches: [{ status: 'FINISHED' }],
    matchesComplete: true,
    teams: [],
  }), 'Удалятся: сетка плей-офф, правила выхода. Команды останутся.')
  assert.equal(deleteImpactFromLists({
    matches: null,
    matchesComplete: false,
    teams: [],
  }), 'Удалятся: запланированные матчи, сетка плей-офф, правила выхода. Команды останутся.')
  assert.equal(deleteImpactFromLists({
    matches: [{ status: 'SCHEDULED' }, { status: 'FINISHED' }, { status: 'SCHEDULED' }],
    matchesComplete: true,
    teams: null,
  }), 'Удалятся: 2 запланированных матча, сетка плей-офф, заявки, правила выхода. Команды останутся.')
  assert.equal(deleteImpactFromLists({
    matches: [{ status: 'SCHEDULED' }, { status: 'FINISHED' }, { status: 'SCHEDULED' }],
    matchesComplete: true,
    teams: [{}, {}, {}],
  }), 'Удалятся: 2 запланированных матча, сетка плей-офф, 3 заявки, правила выхода. Команды останутся.')
  assert.match(lib, /status === 'SCHEDULED'/)
  assert.doesNotMatch(lib, /matchesCount/)
  const impactCall = view.slice(view.indexOf('const deleteImpact'), view.indexOf('function publishTournamentTitle'))
  assert.doesNotMatch(impactCall, /matchesCount/)
  assert.match(card, /api\.delete\(`\/tournaments\/\$\{id\}`\)/)
  assert.doesNotMatch(card, /scheduledCount|applicationCount|applicationsCount|entriesCount|deleteImpact/)
  assert.doesNotMatch(view, /scheduledCount|applicationCount|applicationsCount|entriesCount/)
  assert.match(view, /deleteImpactFromLists/)
  assert.equal(deletedTournamentToast('Кубок'), 'Турнир «Кубок» удалён')
  assert.equal(card.match(/query: \{ tab: 'tournaments' \}/g)?.length, 2)
})

test('the danger zone is the last block inside AdminOnly and the dialog follows the spec', () => {
  const openTag = view.indexOf('<AdminOnly')
  const cardAt = view.indexOf('<DeleteTournamentCard')
  const adminEnd = view.indexOf('</AdminOnly>')
  assert.ok(openTag >= 0 && cardAt > openTag && cardAt < adminEnd)
  assert.ok(view.lastIndexOf('CreateMatchForm') < cardAt)
  assert.equal(view.indexOf('<DeleteTournamentCard', cardAt + 1), -1)
  assert.match(view, /v-if="tournament && auth\.canManageLeague"/)
  assert.match(view, /@matches="showMatchesTab"/)
  assert.match(view, /setTab\('matches'\)/)
  assert.match(view, /window\.scrollTo/)
  assert.match(auth, /const canManageLeague = computed\(\(\) => hasRole\('ADMIN'\)\)/)
  assert.match(card, /class="btn zone-open" type="button" @click="openDialog">Удалить турнир/)
  assert.doesNotMatch(card, /zone-open"[^>]*disabled/)
  assert.doesNotMatch(card, /window\.confirm/)
  assert.match(card, /emit\('matches'\)/)
  assert.match(card, /#fff8f7/)
  assert.match(card, /#f2c4c0/)
  assert.match(card, /#c0392b/)
  assert.match(card, /#e3a19c/)
  assert.match(card, /#5c6d82/)
  assert.match(card, /font-size: 13px/)
  assert.match(card, /max-width: 375px/)
  assert.match(card, /width: 440px/)
  assert.match(card, /padding: 24px/)
  assert.match(card, /rgba\(0, 20, 51, 0\.55\)/)
  assert.match(card, /max-width: 599px/)
  assert.match(card, /max-height: 90vh/)
  assert.match(card, /overflow: auto/)
  assert.match(card, /document\.body\.style\.overflow = 'hidden'/)
  assert.match(card, /#d6453d/)
  assert.match(card, /#f5f8fb/)
  assert.match(card, /#fdecea/)
  assert.match(card, /#8e2a23/)
  assert.match(card, /role="dialog"/)
  assert.match(card, /aria-modal="true"/)
  assert.match(card, /nameInput\.value\?\.focus\(\)/)
  assert.match(card, /opener\.value\?\.focus\(\)/)
  assert.match(card, /event\.key !== 'Escape'/)
  assert.match(card, /event\.key !== 'Tab'/)
  assert.match(card, /@click\.self="closeDialog"/)
  assert.match(dashboard, /takeTournamentDeletedToast/)
  assert.match(dashboard, /aria-live="polite"/)
  assert.match(dashboard, /role="status"/)
  assert.match(dashboard, /#00205b/)
  assert.match(dashboard, /4000/)
  assert.match(dashboard, /max-width: 360px/)
  assert.match(dashboard, /bottom: 24px/)
  assert.match(dashboard, /font-size: 14px/)
  assert.match(dashboard, /padding: 12px 16px/)
  assert.doesNotMatch(dashboard, /class="toast form-ok"|class="form-ok toast"/)
})
