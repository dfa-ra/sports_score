import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  crestInitials,
  DESKTOP_MATCH_ROW_COLUMNS,
  MATCH_ROW_SCOREBOARD_MAX_PX,
  presentMatchRow,
  scoreColonOffsetPx,
  tournamentBadgeVisible,
  type MatchRowSource,
} from '../src/lib/matchRow.ts'

const row = readFileSync(new URL('../src/components/MatchBoardRow.vue', import.meta.url), 'utf8')
const home = readFileSync(new URL('../src/views/HomeView.vue', import.meta.url), 'utf8')
const tournament = readFileSync(new URL('../src/views/TournamentDetailView.vue', import.meta.url), 'utf8')
const calendar = readFileSync(new URL('../src/views/CalendarView.vue', import.meta.url), 'utf8')
const team = readFileSync(new URL('../src/views/TeamDetailView.vue', import.meta.url), 'utf8')
const profile = readFileSync(new URL('../src/views/ProfileView.vue', import.meta.url), 'utf8')
const mainCss = readFileSync(new URL('../src/styles/main.css', import.meta.url), 'utf8')
const viteConfig = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')

function match(patch: Partial<MatchRowSource> = {}): MatchRowSource {
  return {
    id: 'm1',
    status: 'FINISHED',
    homeTeamName: 'Спартак',
    awayTeamName: 'Зенит',
    homeScore: 2,
    awayScore: 1,
    scheduledAt: '2026-05-14T16:00:00Z',
    stageLabel: 'Тур 14',
    tournamentShortName: 'КРОН',
    ...patch,
  }
}

test('finished row shows the stored score, the round and the status', () => {
  const rowModel = presentMatchRow(match(), { showBadge: true })
  assert.equal(rowModel.dashed, false)
  assert.equal(rowModel.homeScore, '2')
  assert.equal(rowModel.awayScore, '1')
  assert.equal(rowModel.homeDim, false)
  assert.equal(rowModel.awayDim, true)
  assert.equal(rowModel.asideText, 'Тур 14 · Завершён')
  assert.equal(rowModel.mobileStatus, 'Завершён')
  assert.equal(rowModel.chip, null)
  assert.equal(rowModel.showBadge, true)
  assert.equal(rowModel.badge, 'КРОН')
  assert.equal(rowModel.badgeTitle, 'КРОН')
  assert.equal(rowModel.dateLabel, '14/05')
  assert.equal(rowModel.timeLabel, '19:00')
})

test('a draw keeps both sides at full strength', () => {
  const rowModel = presentMatchRow(match({ homeScore: 1, awayScore: 1 }))
  assert.equal(rowModel.homeDim, false)
  assert.equal(rowModel.awayDim, false)
  assert.equal(rowModel.penaltyHome, null)
  assert.equal(rowModel.penaltyAway, null)
  assert.equal(rowModel.ariaLabel, '')
})

test('a shootout mutes the loser and names the penalties', () => {
  const rowModel = presentMatchRow(match({
    homeTeamName: 'QA Толян Рег T1',
    awayTeamName: 'QA Толян Рег T4',
    homeScore: 1,
    awayScore: 1,
    penaltyHome: 4,
    penaltyAway: 5,
  }))
  assert.equal(rowModel.homeScore, '1')
  assert.equal(rowModel.awayScore, '1')
  assert.equal(rowModel.homeDim, true)
  assert.equal(rowModel.awayDim, false)
  assert.equal(rowModel.penaltyHome, 4)
  assert.equal(rowModel.penaltyAway, 5)
  assert.equal(rowModel.penalty, 'пен.\u00A04:5')
  assert.equal(rowModel.ariaLabel, 'QA Толян Рег T1 — QA Толян Рег T4, 1:1, пенальти 4:5')
  const reversed = presentMatchRow(match({ homeScore: 1, awayScore: 1, penaltyHome: 5, penaltyAway: 4 }))
  assert.equal(reversed.homeDim, false)
  assert.equal(reversed.awayDim, true)
})

test('live keeps both sides full strength and says LIVE until the api sends a minute', () => {
  const plain = presentMatchRow(match({ status: 'LIVE', homeScore: 0, awayScore: 1, minute: null, period: null }))
  assert.equal(plain.live, true)
  assert.equal(plain.homeDim, false)
  assert.equal(plain.awayDim, false)
  assert.equal(plain.dashed, false)
  assert.equal(plain.chip?.kind, 'live')
  assert.equal(plain.chip?.text, 'LIVE')
  const clock = presentMatchRow(match({ status: 'LIVE', minute: 12, period: 2, periodCount: 2 }))
  assert.equal(clock.chip?.text, 'LIVE · 2-й тайм · 12′')
})

test('scheduled replaces the score with dashes and keeps only the round', () => {
  const rowModel = presentMatchRow(match({ status: 'SCHEDULED', homeScore: 0, awayScore: 0 }))
  assert.equal(rowModel.dashed, true)
  assert.equal(rowModel.homeScore, '—')
  assert.equal(rowModel.awayScore, '—')
  assert.equal(rowModel.asideText, 'Тур 14')
  assert.equal(rowModel.mobileStatus, '')
  assert.equal(rowModel.chip, null)
  assert.equal(rowModel.homeDim, false)
})

test('postponed uses a yellow chip and the new date only when the payload has one', () => {
  const pending = presentMatchRow(match({ status: 'POSTPONED', homeScore: 0, awayScore: 0 }))
  assert.equal(pending.postponed, true)
  assert.equal(pending.dashed, true)
  assert.equal(pending.chip?.text, 'Перенесён')
  assert.equal(pending.dateLabel, '14/05')
  assert.equal(pending.timeLabel, '19:00')
  const moved = presentMatchRow(match({
    status: 'POSTPONED',
    rescheduledAt: '2026-06-02T13:30:00Z',
  }))
  assert.equal(moved.dateLabel, '02/06')
  assert.equal(moved.timeLabel, '16:30')
})

test('a technical forfeit keeps the stored score and the TP chip', () => {
  const rowModel = presentMatchRow(match({ forfeit: 'away', homeScore: 5, awayScore: 0 }))
  assert.equal(rowModel.forfeit, true)
  assert.equal(rowModel.dashed, false)
  assert.equal(rowModel.homeScore, '5')
  assert.equal(rowModel.awayScore, '0')
  assert.equal(rowModel.awayDim, true)
  assert.equal(rowModel.homeDim, false)
  assert.equal(rowModel.chip?.kind, 'forfeit')
  assert.equal(rowModel.chip?.text, 'ТП')
  assert.equal(rowModel.chip?.label, 'Техническое поражение')
})

test('the tournament badge follows the list context', () => {
  assert.equal(tournamentBadgeVisible('home'), true)
  assert.equal(tournamentBadgeVisible('team'), true)
  assert.equal(tournamentBadgeVisible('profile'), false)
  assert.equal(tournamentBadgeVisible('games-all'), false)
  assert.equal(tournamentBadgeVisible('tournament'), false)
  assert.equal(tournamentBadgeVisible('running'), false)
  assert.equal(tournamentBadgeVisible('table'), false)
  assert.equal(tournamentBadgeVisible('games-one'), false)
  assert.equal(tournamentBadgeVisible('calendar-headed'), false)
  const hidden = presentMatchRow(match(), { showBadge: false })
  assert.equal(hidden.showBadge, false)
  const nameless = presentMatchRow(match({ tournamentShortName: '', tournamentName: '' }), { showBadge: true })
  assert.equal(nameless.showBadge, false)
  const shortened = presentMatchRow(match({
    tournamentShortName: 'Лига ИТМО',
    tournamentName: 'Лига ИТМО по футзалу',
  }), { showBadge: true })
  assert.equal(shortened.badge, 'Лига ИТМО')
  assert.equal(shortened.badgeTitle, 'Лига ИТМО по футзалу')
  const fullOnly = presentMatchRow(match({
    tournamentShortName: '',
    tournamentName: 'Лига ИТМО по футзалу',
  }), { showBadge: true })
  assert.equal(fullOnly.badge, 'Лига ИТМО по футзалу')
  assert.equal(fullOnly.badgeTitle, 'Лига ИТМО по футзалу')
  assert.equal(row.match(/class="tbadge" :title="model\.badgeTitle"/g)?.length, 2)
})

test('a team result chip is win, draw or loss and a missing logo uses two initials', () => {
  const win = presentMatchRow(match({ homeTeamId: 'h', awayTeamId: 'a' }), {
    showResult: true,
    highlightTeamId: 'h',
  })
  assert.equal(win.result, 'В')
  assert.equal(win.resultKind, 'win')
  const draw = presentMatchRow(match({ homeTeamId: 'h', awayTeamId: 'a', homeScore: 0, awayScore: 0 }), {
    showResult: true,
    highlightTeamId: 'h',
  })
  assert.equal(draw.result, 'Н')
  const loss = presentMatchRow(match({ homeTeamId: 'h', awayTeamId: 'a' }), {
    showResult: true,
    highlightTeamId: 'a',
  })
  assert.equal(loss.result, 'П')
  assert.equal(crestInitials('Спартак'), 'СП')
  assert.equal(crestInitials('ФК Зенит'), 'ФК')
  assert.equal(crestInitials(''), '—')
  const bare = presentMatchRow(match({ homeLogoUrl: null, awayLogoUrl: '' }), { homeLogo: null, awayLogo: null })
  assert.equal(bare.homeLogo, null)
  assert.equal(bare.homeInitials, 'СП')
  assert.equal(bare.awayInitials, 'ЗЕ')
})

test('calendar time-only drops the date and the views share one row', () => {
  const timed = presentMatchRow(match(), { timeOnly: true })
  assert.equal(timed.dateLabel, '')
  assert.equal(timed.timeLabel, '19:00')
  assert.equal(timed.mobileMeta, '19:00 · Тур 14')
  assert.match(row, /:aria-label="model\.chip\.label"/)
  assert.match(row, /class="letters"/)
  assert.match(row, /#f5f8fc/)
  assert.match(row, /#4cb4e5/)
  assert.match(row, /rgba\(229, 72, 77, 0\.05\)/)
  assert.match(home, /show-badge/)
  assert.match(home, /carousel/)
  assert.match(home, /class="irow"/)
  assert.doesNotMatch(home, /<template #when>/)
  assert.match(tournament, /class="match-row"/)
  assert.doesNotMatch(tournament, /show-badge/)
  assert.doesNotMatch(tournament, /<template #when>/)
  assert.doesNotMatch(calendar, /show-badge/)
  assert.doesNotMatch(calendar, /:show-badge="filter\.kind === 'all'"/)
  assert.match(calendar, /:time-only="!liveOnly"/)
  assert.match(calendar, /class="card skeleton match-skel"/)
  assert.match(team, /show-badge/)
  assert.match(team, /:highlight-team-id="team\.id"/)
  assert.doesNotMatch(profile, /show-badge/)
  assert.doesNotMatch(tournament, /--card-pad:\s*16px/)
  assert.doesNotMatch(calendar, /--card-pad:\s*16px/)
  assert.doesNotMatch(team, /--card-pad:\s*16px/)
  assert.match(mainCss, /@media \(min-width: 720px\) \{\s*:root \{ --card-pad: 20px; \}/)
  assert.doesNotMatch(mainCss, /@media \(min-width: 721px\) \{\s*:root \{ --card-pad: 20px; \}/)
})

test('scoreboard follows one container threshold of 719px and a wider slot keeps the 128px grid', () => {
  assert.equal(MATCH_ROW_SCOREBOARD_MAX_PX, 719)
  assert.match(row, /container:\s*matchrow\s*\/\s*inline-size/)
  assert.match(row, /@container\s+matchrow\s*\(max-width:\s*var\(--match-row-scoreboard-max\)\)/)
  assert.match(viteConfig, /MATCH_ROW_SCOREBOARD_MAX_PX/)
  assert.match(viteConfig, /var\(--match-row-scoreboard-max\)/)
  assert.doesNotMatch(row, /639px/)
  assert.doesNotMatch(row, /640px/)
  assert.doesNotMatch(row, /@media\s*\(max-width:\s*720px\)/)
  assert.doesNotMatch(row, /@media\s*\(min-width:\s*721px\)/)
  const start = row.indexOf('@container matchrow (max-width: var(--match-row-scoreboard-max))')
  assert.ok(start > 0)
  const scoreboard = row.slice(start)
  const wide = row.slice(0, start)
  assert.match(scoreboard, /grid-template-columns:\s*minmax\(0,\s*1fr\)/)
  assert.match(scoreboard, /width:\s*24px/)
  assert.match(scoreboard, /font-size:\s*14px/)
  assert.match(scoreboard, /font-size:\s*20px/)
  assert.match(scoreboard, /white-space:\s*normal/)
  assert.match(scoreboard, /text-overflow:\s*unset/)
  assert.match(scoreboard, /#8a99ad/)
  assert.match(scoreboard, /padding:\s*12px var\(--card-pad\)/)
  assert.match(scoreboard, /\.tail \{[^}]*gap:\s*6px/)
  assert.match(scoreboard, /\.pen \{[^}]*font-size:\s*12px/)
  assert.match(scoreboard, /\.pen \{[^}]*font-weight:\s*700/)
  assert.match(scoreboard, /\.pen \{[^}]*color:\s*#5c6d82/)
  assert.match(scoreboard, /\.pen\.dim,\s*\.pts\.dim,\s*\.name\.dim \{ color: #8a99ad; \}/)
  assert.match(scoreboard, /\.skel \.when \{[^}]*font-size:\s*12px/)
  assert.match(scoreboard, /\.skel \.body \{[^}]*height:\s*auto/)
  assert.doesNotMatch(scoreboard, /min-height:\s*108px/)
  assert.doesNotMatch(scoreboard, /height:\s*108px/)
  assert.match(scoreboard, /\.has-star \.mob \{ padding-left: 24px; \}/)
  assert.doesNotMatch(scoreboard, /grid-template-columns:\s*128px 1fr auto 1fr 128px/)
  assert.doesNotMatch(scoreboard, /16px 64px/)
  assert.doesNotMatch(scoreboard, /grid-template-columns:\s*64px/)
  assert.match(wide, /grid-template-columns:\s*128px 1fr auto 1fr 128px/)
  assert.match(wide, /\.star\s*\{[^}]*position:\s*absolute/)
  assert.match(wide, /\.when\s*\{[^}]*grid-column:\s*1/)
  assert.match(wide, /\.skel \.body \{[^}]*height:\s*60px/)
  assert.match(wide, /<small v-if="model\.penalty" class="pens">/)
  assert.match(wide, /\.pen \{ display: none; \}/)
  assert.match(row, /:aria-label="model\.ariaLabel \|\| undefined"/)
  assert.match(row, /class="pen"/)
  assert.doesNotMatch(row, /:global\(\.panel\)/)
  assert.match(tournament, /class="panel stack matches"/)
  assert.match(tournament, /\.matches :deep\(\.board \.body\) \{\s*padding-left: 0;\s*padding-right: 0;\s*\}/)
  const running = home.slice(home.indexOf('class="skeleton sk-tcard"'), home.indexOf('Турниры не загрузились'))
  assert.equal(running.match(/<MatchBoardRow skeleton \/>/g)?.length, 1)
  assert.match(running, /Сезон 2026/)
  assert.match(running, /Группы \+ плей-офф/)
  assert.match(running, /2 команды/)
  assert.match(wide, /\.board\.skel,\s*\.skel \.body \{ width: 100%; \}/)
  assert.doesNotMatch(home, /min-height:\s*107px/)
  const firstBody = row.indexOf('class="body"')
  const star = row.indexOf('class="star"')
  const linkBody = row.indexOf('class="body"', firstBody + 1)
  assert.ok(firstBody > 0 && star > firstBody && linkBody > star)
  assert.ok(row.indexOf('</button>') < row.indexOf('<component'))
  assert.equal(row.indexOf('class="star"', linkBody), -1)
})

test('desktop colon offset is 0px with equal 128px tracks and ghost digits', () => {
  assert.equal(DESKTOP_MATCH_ROW_COLUMNS, '128px 1fr auto 1fr 128px')
  assert.match(row, /grid-template-columns:\s*128px 1fr auto 1fr 128px/)
  assert.doesNotMatch(row, /grid-template-columns:\s*16px 64px/)
  assert.doesNotMatch(row, /grid-template-columns:\s*64px/)
  assert.match(row, /\.star\s*\{[^}]*position:\s*absolute/)
  assert.match(row, /\.has-star \.when \{ padding-left: 22px; \}/)
  assert.match(row, /\.when\s*\{[^}]*grid-column:\s*1/)
  assert.match(row, /class="ghost" aria-hidden="true">\{\{ model\.awayScore \}\}/)
  assert.match(row, /class="ghost" aria-hidden="true">\{\{ model\.homeScore \}\}/)
  assert.match(row, /\.fit\s*\{[^}]*tabular-nums/)
  const shared = {
    rowWidth: 960,
    leftSide: 128,
    rightSide: 128,
    gap: 8,
    homeWidth: 16,
    awayWidth: 32,
    colonWidth: 12,
  }
  assert.equal(scoreColonOffsetPx({ ...shared, ghostDigits: true }), 0)
  assert.notEqual(scoreColonOffsetPx({ ...shared, ghostDigits: false }), 0)
  assert.notEqual(scoreColonOffsetPx({ ...shared, leftSide: 64, rightSide: 128, ghostDigits: true }), 0)
})
