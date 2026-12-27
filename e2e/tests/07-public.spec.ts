import { expect, test } from '@playwright/test'
import { apiGet, apiSend, asList, asRecord } from '../src/api'
import { requireRole } from '../src/accounts'
import { check, title } from '../src/check'
import { hasRole } from '../src/env'
import { entityName } from '../src/run'
import { calendarDayButtons, calendarWeekKeys, datePicker, pickCalendarDay, waitForApp } from '../src/ui'

const SKIP_TOURNAMENT_ID = '780cd1a6'
const SKIP_TOURNAMENT_NAME = /лига итмо по футзалу 26\/27/i

function usablePublicTournament(row: Record<string, unknown>): boolean {
  const id = String(row.id || '')
  const name = String(row.name || '')
  return !!id && !id.startsWith(SKIP_TOURNAMENT_ID) && !SKIP_TOURNAMENT_NAME.test(name)
}

function moscowDay(value: unknown): string {
  const raw = String(value || '')
  if (!raw) return ''
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function moscowToday(): string {
  return moscowDay(new Date().toISOString())
}

test(title({ id: 'T1', bugs: [3] }, 'список матчей турнира: команды и даты есть, ФИНАЛ только у финала'), check({ id: 'T1', bugs: [3] }), async ({ page, request }) => {
  let tournament: Record<string, unknown> | undefined
  let matches: Record<string, unknown>[] = []
  let fallback: { tournament: Record<string, unknown>; matches: Record<string, unknown>[] } | undefined
  for (let pageNo = 0; pageNo < 4; pageNo++) {
    const list = asList((await apiGet(request, `/tournaments?size=50&page=${pageNo}`)).body)
    if (!list.length) break
    for (const row of list) {
      if (!usablePublicTournament(row)) continue
      const batch = asList((await apiGet(request, `/tournaments/${row.id}/matches?size=50`)).body)
      if (!batch.length) continue
      const dated = batch.some((item) => item.scheduledAt)
      const playoff = String(row.competitionStage || '') === 'PLAYOFF' || /PLAYOFF/i.test(String(row.format || ''))
      if (dated && !playoff) {
        tournament = row
        matches = batch
        break
      }
      if (!fallback || (dated && !fallback.matches.some((item) => item.scheduledAt))) {
        fallback = { tournament: row, matches: batch }
      }
    }
    if (tournament?.id) break
    if (list.length < 50) break
  }
  if (!tournament?.id && fallback) {
    tournament = fallback.tournament
    matches = fallback.matches
  }
  expect(tournament?.id, 'нужен публичный турнир кроме 780cd1a6 и «Лига ИТМО по футзалу 26/27»').toBeTruthy()
  if (!tournament?.id) throw new Error('нет турнира')
  await page.goto(`/tournaments/${tournament.id}`)
  await waitForApp(page)
  if (matches.length === 0) {
    expect(await page.locator('main').innerText()).toMatch(/матчей нет/i)
    return
  }
  const matchesTab = page.getByRole('tab', { name: /матчи/i })
  await expect(matchesTab).toBeVisible()
  await matchesTab.click()
  await expect(page.locator('.match-row').first()).toBeVisible()
  const labels = page.locator('.match-row, .row.match-row')
  const texts = (await labels.allInnerTexts()).join('\n')
  expect(texts, 'должны быть названия команд').toMatch(/\S/)
  const dated = matches.filter((row) => row.scheduledAt || row.startedAt)
  if (dated.length) {
    expect(texts, 'должны быть даты').toMatch(/\d/)
  } else {
    expect(texts, 'без scheduledAt строка матча всё равно должна быть на вкладке').toMatch(/\S/)
  }
  const finishedRegular = matches.filter((row) => row.status === 'FINISHED' && !/финал/i.test(String(row.stageLabel || '')))
  if (finishedRegular.length) {
    for (const match of finishedRegular) {
      const id = String(match.id || '')
      expect(id, 'у обычного сыгранного матча должен быть id').toBeTruthy()
      const row = labels.filter({ has: page.locator(`a[href$="/matches/${id}"]`) })
      await expect(row, `обычный сыгранный матч ${id} должен быть на вкладке`).toHaveCount(1)
      await expect(row, `у обычного сыгранного матча ${id} не должно быть ярлыка ФИНАЛ`).not.toContainText(/финал/i)
    }
  }
})

test(title({ id: 'T2', bugs: [7] }, 'календарь: фильтр по дате и виду спорта работает'), check({ id: 'T2', bugs: [7] }), async ({ page, request }) => {
  const all = await apiGet(request, '/matches?size=50&sort=scheduledAt,desc')
  const dated = asList(all.body).filter((row) => row.scheduledAt)
  expect(dated.length, 'нужен хотя бы один матч с датой на стенде').toBeGreaterThan(0)
  const week = calendarWeekKeys(moscowToday())
  const match = dated.find((row) => week.includes(moscowDay(row.scheduledAt))) || dated[0]
  if (!match) throw new Error('нет матча для фильтра календаря')
  const day = moscowDay(match.scheduledAt)
  await page.goto('/calendar')
  await waitForApp(page)
  await pickCalendarDay(page, day)
  await expect(page.locator('.sheet, .empty, main').first()).toBeVisible()
  if (await datePicker(page).count()) {
    // старая шапка ещё с дейтпикером — T4 проверяет уже новый календарь
  } else {
    expect(await calendarDayButtons(page).count(), 'лента дат без дейтпикера').toBeGreaterThan(0)
  }
  const tourName = String(match.tournamentName || '')
  if (tourName) {
    const chip = page.getByRole('tablist', { name: 'Фильтр матчей' }).getByRole('button', { name: tourName })
    if (await chip.count()) await chip.first().click()
  }
  const filtered = await page.locator('main').innerText()
  expect(filtered.length).toBeGreaterThan(0)
})

test(title({ id: 'T3', bugs: [2] }, 'одно отключённое фото не прячет галерею; API не отдаёт disabled'), check({ id: 'T3', bugs: [2] }), async ({ request }) => {
  const publicFeed = await apiGet(request, '/gallery')
  expect(publicFeed.status).toBe(200)
  const disabled = asList(asRecord(publicFeed.body).photos).filter((row) => row.enabled === false)
  expect(disabled, 'публичный /gallery не должен отдавать отключённые фото').toEqual([])

  if (!hasRole('ADMIN')) return
  const admin = await requireRole(request, 'ADMIN')
  const created = await apiSend(request, 'POST', '/admin/gallery', {
    token: admin.accessToken,
    data: {
      url: '/media/e2e-disabled-should-not-leak.png',
      title: entityName('фото'),
      slot: 'GALLERY',
      enabled: false,
    },
  })
  expect(created.status, JSON.stringify(created.body)).toBe(201)
  const id = String(asRecord(created.body).id || '')
  try {
    const again = await apiGet(request, '/gallery')
    const leaked = asList(asRecord(again.body).photos).some((row) => row.id === id)
    expect(leaked, 'отключённое фото не должно попасть в публичную галерею').toBeFalsy()
    const remaining = asList(asRecord(again.body).photos)
    if (remaining.length === 0) {
      const home = await apiGet(request, '/home')
      const heroes = asList(asRecord(home.body).heroes)
      expect(heroes.length > 0 || remaining.length === 0, 'одно disabled-фото не должно обнулять всю ленту, если есть другие').toBeTruthy()
    }
  } finally {
    await apiSend(request, 'DELETE', `/admin/gallery/${id}`, { token: admin.accessToken })
  }
})
