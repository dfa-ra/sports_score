import { expect, test, type Page, type Route } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const recap = {
  year: 2026,
  summary: { matchesPlayed: 48, goals: 186, goalsPerMatch: 3.9, teams: 16, players: 142, tournamentsCount: 3 },
  attack: {
    topScorers: [
      { playerName: 'Смирнов Иван', teamName: 'Физтех', goals: 18, appearances: 12 },
      { playerName: 'Орлов Илья', teamName: 'Кронверк', goals: 14, appearances: 11 },
      { playerName: 'Волков Артём', teamName: 'Невский', goals: 11, appearances: 12 },
    ],
    topAssister: { playerName: 'Петров Никита', teamName: 'Физтех', assists: 12 },
    topGoalContributions: { playerName: 'Смирнов Иван', teamName: 'Физтех', goals: 18, assists: 6, total: 24 },
    topDuo: { scorerName: 'Александров Константин', assisterName: 'Николаев Владислав', teamName: 'Физтех', goalsTogether: 9 },
  },
  goalRecords: {
    fastestGoal: {
      playerName: 'Волков Максим',
      gameTimeSeconds: 54,
      homeTeamName: 'Невский',
      awayTeamName: 'Восток',
    },
    latestGoal: {
      playerName: 'Орлов Илья',
      gameTimeSeconds: 1980,
      homeTeamName: 'Кронверк',
      awayTeamName: 'Физтех',
    },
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
    lastTwoMinutesGoals: 68,
  },
  teamRecords: {
    bestAttack: { teamName: 'Физтех', goals: 54 },
    bestDefense: { teamName: 'Кронверк', goalsAgainstAverage: 1.2 },
    longestWinStreak: { teamName: 'Невский', streak: 6 },
  },
  matchRecords: {
    highestScoringMatch: {
      matchId: 'high-1',
      homeTeamName: 'Физтех',
      awayTeamName: 'Невский',
      homeScore: 7,
      awayScore: 5,
    },
    biggestWin: {
      matchId: 'win-1',
      homeTeamName: 'Конькобежец',
      awayTeamName: 'FC JERSEY CITY',
      homeScore: 15,
      awayScore: 0,
      winnerTeamName: 'Конькобежец',
    },
    biggestComeback: {
      matchId: 'come-1',
      homeTeamName: '617 gang',
      awayTeamName: 'INTER',
      homeScore: 6,
      awayScore: 6,
      teamName: 'Кронверк',
      deficit: 2,
    },
    mostCommonScore: { score: '4:2', count: 7 },
  },
  goalkeepersAndSaves: { mostCleanSheets: { playerName: 'Соколов Павел', cleanSheets: 7 } },
  discipline: { totalYellowCards: 41, totalRedCards: 4 },
  funStats: {
    bestGoalsPerMatch: { playerName: 'Смирнов Иван', teamName: 'ПИК', goals: 19, appearances: 6, goalsPerMatch: 3.2 },
    hatTricks: { total: 40, leader: { playerName: 'Никита', teamName: 'ПИК', count: 3 } },
    ironMan: { playerName: 'Козлов Пётр', teamName: 'Конькобежец', matches: 9 },
    fairPlayTeam: { teamName: 'Кронверк', cards: 0, matches: 6, cardsPerMatch: 0 },
    hottestDay: { date: '2026-11-01', goals: 84, matches: 13 },
  },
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
        next: null,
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

async function boxesFit(page: Page, selector: string) {
  const rows = await page.locator(selector).evaluateAll((els) => els.map((el) => ({
    name: el.className,
    y: el.scrollHeight - el.clientHeight,
    x: el.scrollWidth - el.clientWidth,
  })))
  for (const row of rows) {
    expect(row.y, row.name).toBeLessThanOrEqual(1)
    expect(row.x, row.name).toBeLessThanOrEqual(1)
  }
}

async function childFits(page: Page, parent: string, child: string) {
  const ok = await page.locator(parent).evaluate((el, sel) => {
    const node = el.querySelector(sel)
    if (!node) return false
    const outer = el.getBoundingClientRect()
    const inner = node.getBoundingClientRect()
    return inner.top >= outer.top - 0.5
      && inner.bottom <= outer.bottom + 0.5
      && inner.left >= outer.left - 0.5
      && inner.right <= outer.right + 0.5
  }, child)
  expect(ok).toBeTruthy()
}

async function copyFits(page: Page, selector: string, opts?: { allowEllipsis?: boolean }) {
  const rows = await page.locator(selector).evaluateAll((els) => els.map((el) => {
    const style = getComputedStyle(el)
    return {
      text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
      y: el.scrollHeight - el.clientHeight,
      x: el.scrollWidth - el.clientWidth,
      height: el.clientHeight,
      visible: el.getClientRects().length > 0,
      clamp: style.webkitLineClamp,
      ellipsis: style.textOverflow === 'ellipsis',
      nowrap: style.whiteSpace === 'nowrap',
    }
  }))
  for (const row of rows) {
    expect(row.visible, row.text).toBeTruthy()
    expect(row.height, row.text).toBeGreaterThan(4)
    expect(row.x, row.text).toBeLessThanOrEqual(1)
    const ellipsisIntended = (row.clamp && row.clamp !== 'none') || (row.ellipsis && row.nowrap)
    if (!opts?.allowEllipsis || !ellipsisIntended) {
      expect(row.y, row.text).toBeLessThanOrEqual(1)
    }
  }
}

async function slide6CopyFits(page: Page) {
  await copyFits(page, '.bento-tile .bento-tag, .bento-hero .bento-tag', { allowEllipsis: true })
  await copyFits(page, '.bento-tile .bento-who > span', { allowEllipsis: true })
}

async function namesWrapByWords(page: Page, selector: string) {
  const rows = await page.locator(selector).evaluateAll((els) => els.map((el) => {
    const style = getComputedStyle(el)
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
    const words = text.split(' ').filter(Boolean)
    const fontSize = parseFloat(style.fontSize) || 12
    const lineHeight = Number.isFinite(parseFloat(style.lineHeight)) ? parseFloat(style.lineHeight) : fontSize * 1.2
    const lines = lineHeight > 0 ? el.clientHeight / lineHeight : 1
    const slot = el.closest('.bento-who, .who, .step') || el
    return {
      text,
      words: words.length,
      lines,
      width: slot.clientWidth,
      wordBreak: style.wordBreak,
      wrap: style.overflowWrap,
    }
  }))
  for (const row of rows) {
    expect(row.wrap, row.text).not.toBe('anywhere')
    expect(row.wordBreak, row.text).toBe('normal')
    expect(row.width, row.text).toBeGreaterThanOrEqual(60)
    expect(row.lines, row.text).toBeLessThanOrEqual(2.4)
    if (row.words >= 2) expect(row.lines, row.text).toBeLessThanOrEqual(row.words + 0.4)
  }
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
  expect(box?.width).toBe(960)
  expect(box?.height).toBe(500)
  const bodyStyle = await page.locator('.body').evaluate((el) => {
    const style = getComputedStyle(el)
    return { columns: style.gridTemplateColumns, align: style.alignItems }
  })
  expect(bodyStyle.columns.split(' ').length).toBe(2)
  expect(bodyStyle.align).toBe('center')
  const stackMargin = await page.locator('.stack').evaluate((el) => getComputedStyle(el).marginTop)
  expect(stackMargin).toBe('0px')
  await expect(page.locator('.side.prev')).toBeVisible()
  const arrow = await page.locator('.side.next').boundingBox()
  expect(arrow?.width).toBe(48)
  expect(arrow?.height).toBe(48)
  await noPageScroll(page)
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  await page.screenshot({ path: '/opt/cursor/artifacts/recap_wrapped_1440.png', fullPage: true })
  const heights = [box?.height]
  const titles = [
    'Герои атаки 2026',
    'Когда летят голы',
    'Команды и «Стена»',
    'Матчи и эмоции 2026',
    'Валидол и характер 2026',
    'УДАЧИ В 2027 ГОДУ!',
  ]
  for (const [i, title] of titles.entries()) {
    await page.locator('.side.next').click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await expect(page.locator('.recap .body')).toHaveCount(1)
    await noPageScroll(page)
    const nextBox = await card.boundingBox()
    expect(nextBox?.height).toBe(500)
    heights.push(nextBox?.height)
    if (title === 'Команды и «Стена»') {
      const attack = await page.locator('.hero-person.spread').evaluate((el) => {
        const style = getComputedStyle(el)
        return { justify: style.justifyContent, width: style.width, display: style.display }
      })
      expect(attack.display).toBe('flex')
      expect(attack.justify).toBe('space-between')
    }
    if (title === 'Валидол и характер 2026') {
      const bento = page.locator('.bento')
      const columns = await bento.evaluate((el) => getComputedStyle(el).gridTemplateColumns)
      expect(columns.split(' ').length).toBe(2)
      await expect(page.getByText('🔥 Концовка · последние 2 мин')).toBeVisible()
      await expect(page.locator('.hero-num')).toHaveText('68')
      await expect(page.locator('.bento-hero .bento-unit')).toHaveText('голов в последние 2 минуты')
      await expect(page.getByText('⚡ Снайпер')).toBeVisible()
      await expect(page.getByText('Снайпер (г/матч)')).toHaveCount(0)
      await expect(page.locator('.bento-tile.sniper .bento-num')).toHaveText('3,2')
      await expect(page.locator('.bento-tile.sniper .bento-unit')).toHaveText('гола за матч')
      await expect(page.locator('.bento-tile.sniper .bento-who > span')).toHaveText('ПИК · 19 голов за 6 игр')
      await copyFits(page, '.bento-tile.sniper .bento-who > span')
      await expect(page.locator('.bento-tile.ironMan')).toContainText('Конькобежец')
      await expect(page.getByText('🎯 Хет-трики года · всего 40')).toBeVisible()
      await expect(page.locator('.bento-tile.hatTricks .bento-num')).toHaveText('3')
      await expect(page.locator('.bento-tile.hatTricks .bento-unit')).toHaveText('хет-трика')
      await expect(page.locator('.bento-tile.hatTricks')).toContainText('Никита')
      await expect(page.getByText('🦾 Железный человек')).toBeVisible()
      await expect(page.locator('.bento-tile.ironMan .bento-num')).toHaveText('9')
      await expect(page.locator('.bento-tile.ironMan .bento-unit')).toHaveText('матчей')
      await expect(page.getByText('😇 Fair Play года')).toBeVisible()
      await expect(page.locator('.bento-tile.fairPlay .bento-num')).toHaveText('0')
      await expect(page.locator('.bento-tile.fairPlay .bento-unit')).toHaveText('карточек')
      await expect(page.locator('.bento-tile.fairPlay')).toContainText('за 6 матчей')
      await expect(page.getByText('📅 Самый горячий игровой день')).toBeVisible()
      await expect(page.locator('.bento-tile.hot-bar .bento-num')).toHaveText('84')
      await expect(page.locator('.bento-tile.hot-bar .bento-unit')).toHaveText('гола за день')
      await expect(page.locator('.bento-tile.hot-bar')).toContainText('1 ноя · 13 матчей')
      await expect(page.getByText('📅 Самый горячий день')).toHaveCount(0)
      await expect(page.locator('.bento-tile.fairPlay .team-crest')).toHaveCount(1)
      await expect(page.locator('.bento-tile.fairPlay .player-avatar')).toHaveCount(0)
      const unitAlign = await page.locator('.bento-tile.sniper .bento-stat').evaluate((el) => getComputedStyle(el).alignItems)
      expect(unitAlign).toBe('flex-end')
      await boxesFit(page, '.body.character, .bento-tile')
      await slide6CopyFits(page)
      await namesWrapByWords(page, '.bento-who > b:not(.stat-line), .bento-who > span:not(.stat-line)')
      await childFits(page, '.bento-tile.hot-bar', '.bento-num')
      await childFits(page, '.bento-tile.hot-bar', '.bento-unit')
      await childFits(page, '.bento-tile.sniper', '.bento-who > span')
      await childFits(page, '.bento-tile.hatTricks', '.bento-unit')
      await childFits(page, '.bento-tile.fairPlay', '.bento-unit')
      const rows = await page.locator('.bento-right').evaluate((el) => getComputedStyle(el).gridTemplateRows)
      expect(rows.split(' ').length).toBe(3)
      await page.screenshot({ path: '/opt/cursor/artifacts/recap_s6_labels_1440.png', fullPage: true })
    }
    if (title === 'УДАЧИ В 2027 ГОДУ!') {
      await expect(page.getByText('Спасибо, что играли с нами в 2026')).toBeVisible()
      await expect(page.getByText('Суммарно по всем турнирам второй половины 2026 года')).toBeVisible()
    }
    await page.screenshot({ path: `/opt/cursor/artifacts/recap_wrapped_1440_s${i + 2}.png`, fullPage: true })
  }
  expect(new Set(heights).size).toBe(1)
})

test('home gold recap pill and header garland sit on one gradient', async ({ page }) => {
  await mockApi(page)
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(page.getByRole('link', { name: '✦ Итоги года 2026 →' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Лига ИТМО' })).toBeVisible()
  await expect(page.locator('.garland svg')).toBeVisible()
  await expect(page.locator('.garland svg')).not.toHaveAttribute('preserveAspectRatio', 'none')
  const mobilePill = await page.locator('.ny-pill').evaluate((el) => {
    const pill = el.getBoundingClientRect()
    const title = document.querySelector('.hero-copy h1')?.getBoundingClientRect()
    return { pill, title }
  })
  expect(mobilePill.pill.y).toBeGreaterThan((mobilePill.title?.bottom || 0) - 1)
  const mobileAir = await page.evaluate(() => {
    const garland = document.querySelector('.garland')?.getBoundingClientRect()
    const card = document.querySelector('.hero-card')?.getBoundingClientRect()
    return garland && card ? card.top - garland.bottom : 0
  })
  expect(mobileAir).toBeGreaterThan(10)
  const loginGap = await page.evaluate(() => {
    const session = document.querySelector('.session')?.getBoundingClientRect()
    const cord = document.querySelector('.garland .cord')?.getBoundingClientRect()
    return session && cord ? cord.top - session.bottom : 0
  })
  expect(loginGap).toBeGreaterThanOrEqual(6)
  expect(loginGap).toBeLessThanOrEqual(14)
  const sessionBox = await page.locator('.session').boundingBox()
  if (sessionBox) {
    await page.screenshot({
      path: '/opt/cursor/artifacts/ny_login_garland_375.png',
      clip: {
        x: Math.max(0, sessionBox.x - 24),
        y: Math.max(0, sessionBox.y - 8),
        width: Math.min(375, sessionBox.width + 48),
        height: 90,
      },
    })
  }
  await page.screenshot({ path: '/opt/cursor/artifacts/ny_home_garland_375.png', fullPage: false })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('link', { name: '✦ Итоги года 2026 →' })).toBeVisible()
  const seam = await page.evaluate(() => {
    const header = document.querySelector('header.chrome')
    const cord = document.querySelector('.garland .cord')
    const style = header ? getComputedStyle(header) : null
    return {
      borderBottom: style?.borderBottomWidth,
      boxShadow: style?.boxShadow,
      cordStroke: cord?.getAttribute('stroke') || '',
      cordWidth: cord?.getAttribute('stroke-width') || '',
    }
  })
  expect(seam.borderBottom).toBe('0px')
  expect(seam.boxShadow).toBe('none')
  expect(seam.cordStroke).toBe('rgba(255,255,255,0.28)')
  expect(seam.cordWidth).toBe('1.5')
  const navySeam = await page.evaluate(() => {
    const header = document.querySelector('header.chrome')
    const garland = document.querySelector('.garland')
    const band = document.querySelector('.home-v2 .band')
    return {
      header: header ? getComputedStyle(header).backgroundColor : '',
      garland: garland ? getComputedStyle(garland).backgroundColor : '',
      band: band ? getComputedStyle(band).backgroundColor : '',
      bandImage: band ? getComputedStyle(band).backgroundImage : '',
    }
  })
  expect(navySeam.header).toBe('rgb(0, 32, 91)')
  expect(navySeam.garland).toBe('rgb(0, 32, 91)')
  expect(navySeam.band).toBe('rgb(0, 32, 91)')
  expect(navySeam.bandImage).toBe('none')
  const headerBox = await page.locator('header.chrome').boundingBox()
  if (headerBox) {
    await page.screenshot({
      path: '/opt/cursor/artifacts/ny_garland_seam_1440.png',
      clip: { x: 0, y: Math.max(0, headerBox.y + headerBox.height - 10), width: 1440, height: 48 },
    })
  }
  const desktop = await page.evaluate(() => {
    const pill = document.querySelector('.ny-pill')?.getBoundingClientRect()
    const copy = document.querySelector('.hero-copy')?.getBoundingClientRect()
    const card = document.querySelector('.hero-card')?.getBoundingClientRect()
    return { pill, copy, card }
  })
  expect(desktop.pill && desktop.copy && desktop.card).toBeTruthy()
  expect(desktop.pill!.x).toBeGreaterThan(desktop.copy!.right - 8)
  expect(desktop.pill!.x).toBeGreaterThan((desktop.card!.x + desktop.card!.width / 2) - 40)
  const desktopAir = await page.evaluate(() => {
    const garland = document.querySelector('.garland')?.getBoundingClientRect()
    const card = document.querySelector('.hero-card')?.getBoundingClientRect()
    return garland && card ? card.top - garland.bottom : 0
  })
  expect(desktopAir).toBeGreaterThan(10)
  const login = await page.locator('.session').boundingBox()
  if (login) {
    await page.screenshot({
      path: '/opt/cursor/artifacts/ny_login_garland_1440.png',
      clip: {
        x: Math.max(0, login.x - 40),
        y: Math.max(0, login.y - 8),
        width: Math.min(1440 - Math.max(0, login.x - 40), 220),
        height: 100,
      },
    })
  }
  await page.screenshot({ path: '/opt/cursor/artifacts/ny_home_garland_1440.png', fullPage: false })
})

test('mobile recap taps the right side for the next slide and the left side to go back', async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/recap/2026')
  await expect(page.getByRole('heading', { name: 'Цифры года' })).toBeVisible()
  await expect(page.getByText('Суммарно по всем турнирам второй половины 2026 года')).toBeVisible()
  await page.mouse.click(350, 400)
  await expect(page.getByRole('heading', { name: 'Герои атаки 2026' })).toBeVisible()
  await expect(page.locator('.step.gold')).toContainText('★ #1')
  await page.mouse.click(25, 400)
  await expect(page.getByRole('heading', { name: 'Цифры года' })).toBeVisible()
})

test('mobile 320 and 375 have no horizontal scroll and tap through all seven slides', async ({ page }) => {
  await mockApi(page)
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 812 })
    await page.goto('/recap/2026')
    await expect(page.getByRole('heading', { name: 'Цифры года' })).toBeVisible()
    await noPageScroll(page)
    const titles = [
      'Герои атаки 2026',
      'Когда летят голы',
      'Команды и «Стена»',
      'Матчи и эмоции 2026',
      'Валидол и характер 2026',
      'УДАЧИ В 2027 ГОДУ!',
    ]
    for (const title of titles) {
      await page.mouse.click(width - 20, 400)
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      await noPageScroll(page)
      if (title === 'Герои атаки 2026') {
        const names = page.locator('.duo-chip .duo-name')
        await expect(names).toHaveCount(2)
        await expect(names.nth(0)).toHaveText('Александров Константин')
        await expect(names.nth(1)).toHaveText('Николаев Владислав')
        const duoVis = await names.evaluateAll((els) => els.map((el) => {
          const box = el.getBoundingClientRect()
          return { text: (el.textContent || '').trim(), h: box.height, w: box.width }
        }))
        expect(duoVis[0]?.h).toBeGreaterThan(8)
        expect(duoVis[1]?.h).toBeGreaterThan(8)
        expect(duoVis[0]?.w).toBeGreaterThan(20)
        expect(duoVis[1]?.w).toBeGreaterThan(20)
        const sideCols = await page.locator('.side-cards').evaluate((el) => (
          getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length
        ))
        expect(sideCols).toBe(1)
        const goldMeta = await page.locator('.step.gold .meta').evaluate((el) => el.textContent || '')
        expect(goldMeta).toContain('\u00A0игр')
        expect(goldMeta).toContain('\u00A0г/матч')
        expect(goldMeta).toMatch(/игр · /)
        expect(goldMeta).not.toMatch(/игр·/)
        const sepBox = await page.locator('.step.gold .stat-sep').evaluate((el) => ({
          text: el.textContent,
          width: el.getBoundingClientRect().width,
        }))
        expect(sepBox.text).toBe(' · ')
        expect(sepBox.width).toBeGreaterThan(6)
        if (width === 320) {
          const duoAvatar = await page.locator('.duo-chip .player-avatar').first().evaluate((el) => {
            const box = el.getBoundingClientRect()
            return { w: box.width, h: box.height }
          })
          expect(duoAvatar.w).toBeLessThanOrEqual(33)
          expect(duoAvatar.h).toBeLessThanOrEqual(33)
          await namesWrapByWords(page, '.person-chip .who b:not(.duo-name), .step b')
          await noPageScroll(page)
          await page.screenshot({ path: '/opt/cursor/artifacts/recap_s2_wrap_320.png', fullPage: true })
        }
      }
      if (title === 'Валидол и характер 2026') {
        await expect(page.getByText('🔥 Концовка · последние 2 мин')).toBeVisible()
        await expect(page.locator('.bento-hero .bento-unit')).toHaveText('голов в последние 2 минуты')
        await expect(page.locator('.bento-tile.sniper .bento-num')).toHaveText('3,2')
        await expect(page.locator('.bento-tile.sniper .bento-unit')).toHaveText('гола за матч')
        await expect(page.locator('.bento-tile.sniper')).toContainText('ПИК · 19 голов за 6 игр')
        await expect(page.locator('.bento-tile.hatTricks .bento-num')).toHaveText('3')
        await expect(page.locator('.bento-tile.fairPlay .bento-num')).toHaveText('0')
        await expect(page.getByText('⚡ Снайпер')).toBeVisible()
        await expect(page.getByText('😇 Fair Play года')).toBeVisible()
        await expect(page.getByText('🎯 Хет-трики года · всего 40')).toBeVisible()
        await expect(page.getByText('🦾 Железный человек')).toBeVisible()
        const cols = await page.locator('.bento-right').evaluate((el) => getComputedStyle(el).gridTemplateColumns)
        expect(cols.split(' ').filter(Boolean).length).toBe(width <= 360 ? 1 : 2)
        await expect(page.locator('.bento-tile.fairPlay .team-crest')).toHaveCount(1)
        const stack = await page.locator('.bento-tile.sniper .bento-row').evaluate((el) => getComputedStyle(el).flexDirection)
        expect(stack).toBe('column')
        const unitAlign = await page.locator('.bento-tile.sniper .bento-stat').evaluate((el) => getComputedStyle(el).alignItems)
        expect(unitAlign).toBe('flex-start')
        const size = await page.locator('.hero-num').evaluate((el) => getComputedStyle(el).fontSize)
        expect(size).toBe('52px')
        await copyFits(page, '.bento-tile .bento-tag')
        await slide6CopyFits(page)
        if (width === 320) await namesWrapByWords(page, '.bento-who > b:not(.stat-line), .bento-who > span:not(.stat-line)')
        await noPageScroll(page)
        await page.screenshot({ path: `/opt/cursor/artifacts/recap_s6_clamp_${width}.png`, fullPage: true })
      }
    }
    await expect(page.getByRole('button', { name: 'Скопировать ссылку' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'На главную' })).toBeVisible()
    await page.getByRole('button', { name: 'Скопировать ссылку' }).click()
    await expect(page.getByRole('heading', { name: 'УДАЧИ В 2027 ГОДУ!' })).toBeVisible()
    await expect(page.getByText('Спасибо, что играли с нами в 2026')).toBeVisible()
    await page.screenshot({ path: `/opt/cursor/artifacts/recap_wrapped_v3_${width}.png`, fullPage: true })
  }
})

test('slide 2 shows both duo names on separate lines and stacks cards up to 400px', async ({ page }) => {
  await mockApi(page)
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  for (const size of [
    { width: 320, height: 812, cols: 1 },
    { width: 360, height: 812, cols: 1 },
    { width: 375, height: 812, cols: 1 },
    { width: 400, height: 812, cols: 1 },
    { width: 1440, height: 900, cols: 1 },
  ]) {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto('/recap/2026')
    await expect(page.getByRole('heading', { name: 'Цифры года' })).toBeVisible()
    if (size.width >= 900) await page.locator('.side.next').click()
    else await page.mouse.click(size.width - 20, 400)
    await expect(page.getByRole('heading', { name: 'Герои атаки 2026' })).toBeVisible()
    const names = page.locator('.duo-chip .duo-name')
    await expect(names).toHaveCount(2)
    await expect(names.nth(0)).toHaveText('Александров Константин')
    await expect(names.nth(1)).toHaveText('Николаев Владислав')
    const vis = await names.evaluateAll((els) => els.map((el) => {
      const box = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return {
        h: box.height,
        w: box.width,
        y: box.y,
        overflow: style.overflow,
        textOverflow: style.textOverflow,
        whiteSpace: style.whiteSpace,
      }
    }))
    expect(vis[0]?.h, `${size.width} scorer`).toBeGreaterThan(8)
    expect(vis[1]?.h, `${size.width} assister`).toBeGreaterThan(8)
    expect(vis[1]?.y || 0, `${size.width} stacked`).toBeGreaterThan((vis[0]?.y || 0) + 4)
    expect(vis[0]?.textOverflow, `${size.width} scorer ellipsis`).toBe('ellipsis')
    expect(vis[1]?.textOverflow, `${size.width} assister ellipsis`).toBe('ellipsis')
    expect(vis[0]?.whiteSpace).toBe('nowrap')
    expect(vis[1]?.whiteSpace).toBe('nowrap')
    const whoHtml = await page.locator('.duo-chip .who').innerHTML()
    expect(whoHtml).not.toMatch(/>[^<]* и [^<]*</)
    const sideCols = await page.locator('.side-cards').evaluate((el) => (
      getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length
    ))
    expect(sideCols, `${size.width} side-cards`).toBe(size.cols)
    const goldMeta = await page.locator('.step.gold .meta').evaluate((el) => el.textContent || '')
    expect(goldMeta, `${size.width} meta`).toMatch(/игр · /)
    expect(goldMeta, `${size.width} glued`).not.toMatch(/игр·/)
    const sepBox = await page.locator('.step.gold .stat-sep').evaluate((el) => ({
      text: el.textContent,
      width: el.getBoundingClientRect().width,
    }))
    expect(sepBox.text).toBe(' · ')
    expect(sepBox.width, `${size.width} sep`).toBeGreaterThan(6)
    if (size.width <= 400) {
      const gap = await page.evaluate(() => {
        const podium = document.querySelector('.podium')
        const card = document.querySelector('.body.attack .stack .glass')
        if (!podium || !card) return 99
        return card.getBoundingClientRect().top - podium.getBoundingClientRect().bottom
      })
      expect(gap, `${size.width} podium-card gap`).toBeGreaterThan(4)
      expect(gap, `${size.width} podium-card gap`).toBeLessThanOrEqual(16)
    }
    await noPageScroll(page)
    await page.screenshot({ path: `/opt/cursor/artifacts/recap_s2_duo_${size.width}.png`, fullPage: true })
  }
})

test('slide 2 podium keeps a long single-word name inside its column at 320', async ({ page }) => {
  const longName = {
    ...recap,
    attack: {
      ...recap.attack,
      topScorers: [
        { playerName: 'Константинопольский', teamName: 'Физтех', goals: 18, appearances: 9 },
        recap.attack.topScorers[1],
        recap.attack.topScorers[2],
      ],
    },
  }
  await page.addInitScript(() => localStorage.setItem('ny2027_splash_seen', '1'))
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/recap/2026')) return json(route, longName)
    return json(route, {})
  })
  await page.setViewportSize({ width: 320, height: 812 })
  await page.goto('/recap/2026')
  await page.mouse.click(300, 400)
  await expect(page.getByRole('heading', { name: 'Герои атаки 2026' })).toBeVisible()
  await expect(page.locator('.step.gold b')).toContainText('Константинопольский')
  await childFits(page, '.step.gold', 'b')
  await childFits(page, '.podium', '.step.gold')
  const nameCss = await page.locator('.step.gold b').evaluate((el) => {
    const style = getComputedStyle(el)
    const parent = el.closest('.step')
    const inner = el.getBoundingClientRect()
    const outer = parent?.getBoundingClientRect()
    return {
      wordBreak: style.wordBreak,
      wrap: style.overflowWrap,
      overflowRight: outer ? inner.right - outer.right : 99,
      overflowLeft: outer ? outer.left - inner.left : 99,
    }
  })
  expect(nameCss.wordBreak).toBe('normal')
  expect(nameCss.wrap).toBe('break-word')
  expect(nameCss.overflowRight).toBeLessThanOrEqual(0.5)
  expect(nameCss.overflowLeft).toBeLessThanOrEqual(0.5)
  await noPageScroll(page)
  await page.screenshot({ path: '/opt/cursor/artifacts/recap_s2_longname_320.png', fullPage: true })
})

test('slide 6 promotes hottest day when clutch goals are zero and keeps a 2x2 right grid', async ({ page }) => {
  const onDev = {
    ...recap,
    goalsByTime: { ...recap.goalsByTime, lastTwoMinutesGoals: 0 },
  }
  await page.addInitScript(() => localStorage.setItem('ny2027_splash_seen', '1'))
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/recap/2026')) return json(route, onDev)
    return json(route, {})
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/recap/2026')
  for (let i = 0; i < 5; i += 1) await page.locator('.side.next').click()
  await expect(page.getByRole('heading', { name: 'Валидол и характер 2026' })).toBeVisible()
  await expect(page.getByText('📅 Самый горячий день')).toBeVisible()
  await expect(page.locator('.hero-num')).toHaveText('84')
  await expect(page.locator('.bento-hero .bento-unit')).toHaveText('гола за день')
  await expect(page.getByText('🔥 Концовка · последние 2 мин')).toHaveCount(0)
  await expect(page.getByText('📅 Самый горячий игровой день')).toHaveCount(0)
  await expect(page.locator('.bento-cards .bento-tile')).toHaveCount(4)
  await expect(page.locator('.bento-tile.wide')).toHaveCount(0)
  await expect(page.locator('.bento-tile.fairPlay .team-crest')).toHaveCount(1)
  await expect(page.locator('.bento-tile.sniper .bento-num')).toHaveText('3,2')
  await expect(page.locator('.bento-tile.hatTricks .bento-num')).toHaveText('3')
  await boxesFit(page, '.body.character, .bento-tile')
  await slide6CopyFits(page)
  await noPageScroll(page)
  await page.screenshot({ path: '/opt/cursor/artifacts/recap_s6_labels_fallback_1440.png', fullPage: true })
})

test('the same biggest win and highest scoring match collapse into one board', async ({ page }) => {
  const merged = {
    ...recap,
    matchRecords: {
      highestScoringMatch: {
        matchId: 'same-1',
        homeTeamName: 'Конькобежец',
        awayTeamName: 'FC JERSEY CITY',
        homeScore: 15,
        awayScore: 0,
      },
      biggestWin: {
        matchId: 'same-1',
        homeTeamName: 'Конькобежец',
        awayTeamName: 'FC JERSEY CITY',
        homeScore: 15,
        awayScore: 0,
        winnerTeamName: 'Конькобежец',
      },
      biggestComeback: recap.matchRecords.biggestComeback,
      mostCommonScore: recap.matchRecords.mostCommonScore,
    },
  }
  await page.addInitScript(() => localStorage.setItem('ny2027_splash_seen', '1'))
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/recap/2026')) return json(route, merged)
    return json(route, {})
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/recap/2026')
  for (let i = 0; i < 4; i += 1) await page.locator('.side.next').click()
  await expect(page.getByRole('heading', { name: 'Матчи и эмоции 2026' })).toBeVisible()
  await expect(page.getByText('Крупнейшая победа · Самый результативный')).toBeVisible()
  await expect(page.getByText('⚡ Самый результативный')).toHaveCount(0)
  await expect(page.locator('.match-sides').first()).toContainText('Конькобежец')
  await expect(page.locator('.match-sides').first()).toContainText('15 : 0')
  await expect(page.locator('.match-sides').first()).toContainText('FC JERSEY CITY')
  await expect(page.getByText('4 : 2 · 7 раз')).toBeVisible()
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
      const stats = document.querySelector('.home-v2 .stats')
      return {
        pageBg,
        headerBg: header ? getComputedStyle(header).backgroundColor : '',
        runningColor: running ? getComputedStyle(running).color : '',
        matchesColor: matches ? getComputedStyle(matches).color : '',
        bandBg: band ? getComputedStyle(band).backgroundColor : '',
        statsBg: stats ? getComputedStyle(stats).backgroundColor : '',
      }
    })
    expect(colors.headerBg).toBe('rgb(0, 32, 91)')
    expect(colors.bandBg).toBe('rgb(0, 32, 91)')
    expect(colors.statsBg).toBe('rgb(255, 255, 255)')
    const runningRgb = colors.runningColor.match(/\d+/g)?.map(Number) || []
    expect((runningRgb[0] || 0) + (runningRgb[1] || 0) + (runningRgb[2] || 0)).toBeLessThan(180)
    const pageRgb = colors.pageBg.match(/\d+/g)?.map(Number) || []
    expect((pageRgb[0] || 0) + (pageRgb[1] || 0) + (pageRgb[2] || 0)).toBeGreaterThan(500)
    const air = await page.evaluate(() => {
      const garland = document.querySelector('.garland')?.getBoundingClientRect()
      const card = document.querySelector('.hero-card')?.getBoundingClientRect()
      return garland && card ? card.top - garland.bottom : 0
    })
    expect(air).toBeGreaterThan(10)
    const chipFit = await page.evaluate(() => {
      const filters = document.querySelector('.matches-card .filters')
      const chip = document.querySelector('.matches-card .chip')
      if (!filters || !chip) return null
      const fb = filters.getBoundingClientRect()
      const cb = chip.getBoundingClientRect()
      const style = getComputedStyle(chip)
      return {
        top: cb.top - fb.top,
        left: cb.left - fb.left,
        bottom: fb.bottom - cb.bottom,
        padTop: style.paddingTop,
        padBottom: style.paddingBottom,
        display: style.display,
        align: style.alignItems,
      }
    })
    expect(chipFit).toBeTruthy()
    expect(Math.abs((chipFit?.top || 0) - (chipFit?.left || 0))).toBeLessThanOrEqual(3)
    expect(Math.abs((chipFit?.top || 0) - (chipFit?.bottom || 0))).toBeLessThanOrEqual(3)
    expect(chipFit?.padTop).toBe('9px')
    expect(chipFit?.padBottom).toBe('11px')
    expect(['inline-flex', 'flex']).toContain(chipFit?.display)
    expect(chipFit?.align).toBe('center')
    const chipBox = await page.locator('.matches-card .chip').first().boundingBox()
    if (chipBox) {
      await page.screenshot({
        path: `/opt/cursor/artifacts/ny_matches_chip_${size.width}.png`,
        clip: {
          x: Math.max(0, chipBox.x - 40),
          y: Math.max(0, chipBox.y - 40),
          width: Math.min(size.width, 420),
          height: 120,
        },
      })
    }
    await page.screenshot({ path: `/opt/cursor/artifacts/ny_home_light_${size.width}.png`, fullPage: true })
    const headerBox = await page.locator('header.chrome').boundingBox()
    const matchesBox = await page.locator('.matches-block').boundingBox()
    if (headerBox && matchesBox) {
      await page.screenshot({
        path: `/opt/cursor/artifacts/ny_home_air_${size.width}.png`,
        clip: {
          x: 0,
          y: headerBox.y,
          width: size.width,
          height: Math.min(size.height, matchesBox.y + 120 - headerBox.y),
        },
      })
    }
  }
})
