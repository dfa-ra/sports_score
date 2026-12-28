import { expect, test, type Page, type Route } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const recap = {
  year: 2026,
  summary: { matchesPlayed: 48, goals: 186, goalsPerMatch: 3.9, teams: 16, players: 142, tournamentsCount: 3 },
  attack: {
    topScorers: [
      { playerName: 'Смирнов Иван', teamName: 'Физтех', goals: 18 },
      { playerName: 'Орлов Илья', teamName: 'Кронверк', goals: 14 },
      { playerName: 'Волков Артём', teamName: 'Невский', goals: 11 },
    ],
    topAssister: { playerName: 'Петров Никита', teamName: 'Физтех', assists: 12 },
    topDuo: { scorerName: 'Смирнов Иван', assisterName: 'Петров Никита', teamName: 'Физтех', goalsTogether: 9 },
  },
  goalRecords: {
    fastestGoal: { playerName: 'Волков Максим', gameTimeSeconds: 54 },
    latestGoal: { playerName: 'Орлов Илья', gameTimeSeconds: 1980 },
    bestSingleMatchPerformance: { playerName: 'Смирнов Иван', goals: 4 },
  },
  goalsByTime: {
    buckets: [
      { fromMinute: 0, toMinute: 5, label: "0–5'", goals: 8 },
      { fromMinute: 5, toMinute: 10, label: "5–10'", goals: 14 },
      { fromMinute: 10, toMinute: 15, label: "10–15'", goals: 11 },
      { fromMinute: 15, toMinute: 20, label: "15–20'", goals: 21 },
      { fromMinute: 20, toMinute: 25, label: "20–25'", goals: 16 },
      { fromMinute: 25, toMinute: 30, label: "25–30'", goals: 19 },
      { fromMinute: 30, toMinute: 35, label: "30–35'", goals: 22 },
      { fromMinute: 35, toMinute: null, label: "35+'", goals: 9 },
    ],
    mostProductiveBucket: { fromMinute: 30, toMinute: 35, label: "30–35'", goals: 22 },
    firstHalfGoals: 70,
    secondHalfGoals: 116,
    firstHalfShare: 37.6,
    secondHalfShare: 62.4,
  },
  teamRecords: {
    bestAttack: { teamName: 'Физтех', goals: 54 },
    bestDefense: { teamName: 'Кронверк', goalsAgainstAverage: 1.2 },
    longestWinStreak: { teamName: 'Невский', streak: 6 },
  },
  matchRecords: {
    highestScoringMatch: { homeTeamName: 'Физтех', awayTeamName: 'Невский', homeScore: 7, awayScore: 5 },
    biggestWin: { homeTeamName: 'Физтех', awayTeamName: 'Восток', homeScore: 8, awayScore: 1, winnerTeamName: 'Физтех' },
    biggestComeback: { teamName: 'Кронверк', deficit: 2 },
  },
  goalkeepersAndSaves: { mostCleanSheets: { playerName: 'Соколов Павел', cleanSheets: 7 } },
  discipline: { totalYellowCards: 41, totalRedCards: 4 },
  personal: null,
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
}

async function mockApi(page: Page) {
  await page.addInitScript(() => localStorage.setItem('ny2027_splash_seen', '1'))
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/recap/2026')) return json(route, recap)
    if (path.endsWith('/home/overview')) {
      return json(route, {
        generatedAt: '2026-12-28T12:00:00Z',
        next: {
          id: 'next-1',
          tournamentId: 'cup-a',
          tournamentName: 'Зимний кубок',
          tournamentShortName: 'Зимний',
          scheduledAt: '2027-01-05T14:00:00Z',
          status: 'SCHEDULED',
          homeTeamName: 'Физтех',
          awayTeamName: 'Кронверк',
        },
        live: [],
        upcoming: [],
        recent: [],
        tournaments: [{
          id: 'cup-a',
          name: 'Зимний кубок',
          shortName: 'Зимний',
          status: 'ACTIVE',
          seasonLabel: 'Сезон 2026',
          formatTitle: 'Кубок',
          teamsCount: 8,
          stageLabel: 'Группы',
        }],
        scorersByTournament: [],
        summary: recap.summary,
      })
    }
    return json(route, {})
  })
}

async function noPageScroll(page: Page) {
  const box = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    recapWidth: document.querySelector('.recap')?.scrollWidth ?? 0,
    recapClient: document.querySelector('.recap')?.clientWidth ?? 0,
    cardWidth: document.querySelector('.recap .card')?.scrollWidth ?? 0,
    cardClient: document.querySelector('.recap .card')?.clientWidth ?? 0,
  }))
  expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth + 1)
  if (box.recapWidth) expect(box.recapWidth).toBeLessThanOrEqual(box.recapClient + 1)
  if (box.cardWidth) expect(box.cardWidth).toBeLessThanOrEqual(box.cardClient + 1)
}

test('mobile recap is a full-screen vertical story without a phone-card frame', async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/recap/2026')
  await expect(page.getByRole('heading', { name: 'Цифры года' })).toBeVisible()
  const card = page.locator('.recap .card')
  const box = await card.boundingBox()
  expect(box?.width).toBeGreaterThan(360)
  expect(box?.height).toBeGreaterThan(700)
  await expect(page.locator('.side.prev')).toBeHidden()
  await noPageScroll(page)
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  await page.screenshot({ path: '/opt/cursor/artifacts/recap_wrapped_375.png', fullPage: true })
})

test('desktop recap is a 960 modal with a two-column slide and outside arrows', async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/recap/2026')
  await expect(page.getByRole('heading', { name: 'Цифры года' })).toBeVisible()
  const card = page.locator('.recap .card')
  const box = await card.boundingBox()
  expect(box?.width).toBeLessThanOrEqual(960)
  expect(box?.width).toBeGreaterThan(800)
  expect(box?.height).toBeGreaterThanOrEqual(530)
  expect(box?.height).toBeLessThanOrEqual(900 * 0.82 + 2)
  const columns = await page.locator('.body').evaluate((el) => getComputedStyle(el).gridTemplateColumns)
  expect(columns.split(' ').length).toBe(2)
  await expect(page.locator('.side.prev')).toBeVisible()
  const arrow = await page.locator('.side.next').boundingBox()
  expect(arrow?.width).toBe(48)
  expect(arrow?.height).toBe(48)
  await noPageScroll(page)
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  await page.screenshot({ path: '/opt/cursor/artifacts/recap_wrapped_1440.png', fullPage: true })
  const titles = ['Герои атаки', 'Когда летят голы', 'Команды и «Стена»', 'Матчи и эмоции', 'С наступающим 2027!']
  for (const [i, title] of titles.entries()) {
    await page.locator('.side.next').click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await noPageScroll(page)
    await page.screenshot({ path: `/opt/cursor/artifacts/recap_wrapped_1440_s${i + 2}.png`, fullPage: true })
  }
})

test('home gold recap pill and header garland sit on one gradient', async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(page.getByRole('link', { name: '✦ Итоги года 2026 →' })).toBeVisible()
  await expect(page.locator('.garland svg')).toBeVisible()
  await expect(page.locator('.garland svg')).not.toHaveAttribute('preserveAspectRatio', 'none')
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  await page.screenshot({ path: '/opt/cursor/artifacts/ny_home_garland_375.png', fullPage: false })
})

test('mobile recap taps the right side for the next slide and the left side to go back', async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/recap/2026')
  await expect(page.getByRole('heading', { name: 'Цифры года' })).toBeVisible()
  await page.mouse.click(350, 400)
  await expect(page.getByRole('heading', { name: 'Герои атаки' })).toBeVisible()
  await page.mouse.click(25, 400)
  await expect(page.getByRole('heading', { name: 'Цифры года' })).toBeVisible()
})

test('home page below the navy header stays light so section titles read', async ({ page }) => {
  await mockApi(page)
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  for (const size of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Идут сейчас' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Матчи' })).toBeVisible()
    const colors = await page.evaluate(() => {
      const pageBg = getComputedStyle(document.body).backgroundColor
      const header = document.querySelector('header.chrome')
      const running = document.querySelector('.running-block h2')
      const matches = document.querySelector('.matches-block h2')
      const band = document.querySelector('.home-v2 .band')
      return {
        pageBg,
        headerBg: header ? getComputedStyle(header).backgroundColor : '',
        runningColor: running ? getComputedStyle(running).color : '',
        matchesColor: matches ? getComputedStyle(matches).color : '',
        bandBg: band ? getComputedStyle(band).backgroundColor : '',
      }
    })
    expect(colors.headerBg).toBe('rgb(0, 32, 91)')
    expect(colors.bandBg === 'rgba(0, 0, 0, 0)' || colors.bandBg === 'transparent').toBeTruthy()
    const runningRgb = colors.runningColor.match(/\d+/g)?.map(Number) || []
    expect((runningRgb[0] || 0) + (runningRgb[1] || 0) + (runningRgb[2] || 0)).toBeLessThan(180)
    const pageRgb = colors.pageBg.match(/\d+/g)?.map(Number) || []
    expect((pageRgb[0] || 0) + (pageRgb[1] || 0) + (pageRgb[2] || 0)).toBeGreaterThan(500)
    await page.screenshot({ path: `/opt/cursor/artifacts/ny_home_light_${size.width}.png`, fullPage: true })
  }
})
