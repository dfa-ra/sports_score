import { expect, type Page } from '@playwright/test'
import { dismissNewYearSplash, skipNewYearSplash } from './newYearSplash'

export async function waitForApp(page: Page) {
  await page.locator('#app').waitFor({ state: 'visible' })
  await dismissNewYearSplash(page)
  await page.waitForFunction(() => {
    const main = document.querySelector('main')
    return !!main && (main.textContent || '').trim().length > 0
  })
}

export async function open(page: Page, path: string) {
  const errors: string[] = []
  const failed5xx: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 500) {
      failed5xx.push(`${response.status()} ${response.url()}`)
    }
  })
  await skipNewYearSplash(page)
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' })
  await waitForApp(page)
  return { response, errors, failed5xx }
}

export async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth > root.clientWidth + 2
  })
}

export function russianError(text: string): boolean {
  return /[А-Яа-яЁё]/.test(text)
}

export async function visibleText(page: Page, pattern: RegExp | string) {
  const locator = typeof pattern === 'string' ? page.getByText(pattern, { exact: false }) : page.getByText(pattern)
  await expect(locator.first()).toBeVisible()
}

/** Label wraps PasswordPeek, so the input name is «Пароль * Показать пароль…», not «Пароль». */
export function passwordField(page: Page) {
  return page.getByRole('textbox', { name: /^Пароль/ })
}

export async function fillRegisterFan(page: Page, data: {
  firstName: string
  lastName: string
  email: string
  password: string
}) {
  await page.goto('/register')
  await page.getByLabel('Имя').fill(data.firstName)
  await page.getByLabel('Фамилия').fill(data.lastName)
  await page.getByLabel('Email').fill(data.email)
  await passwordField(page).fill(data.password)
}

export async function loginViaForm(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await passwordField(page).fill(password)
  await page.getByRole('button', { name: 'Войти' }).click()
}

/** Шапка или бургер — ролевые пункты уедут в меню. */
export function chromeMenu(page: Page) {
  return page.locator('header, [role="navigation"], [role="menu"], .menu, .drawer, .burger-menu, nav')
}

export async function openChromeMenu(page: Page) {
  const burger = page.getByRole('button', { name: /меню|menu/i })
    .or(page.locator('button.burger, button.menu-toggle, [aria-label*="меню" i], [aria-label*="menu" i], [data-menu-toggle]'))
  if (await burger.count()) {
    const first = burger.first()
    if (await first.isVisible()) await first.click()
  }
}

export async function chromeLink(page: Page, name: string | RegExp) {
  await openChromeMenu(page)
  return chromeMenu(page).getByRole('link', { name }).or(page.getByRole('menuitem', { name }))
}

export function datePicker(page: Page) {
  return page.getByLabel(/^дата$/i).or(page.locator('input[type="date"]'))
}

export function calendarDayButtons(page: Page) {
  return page.locator('.date-strip button, [class*="date-strip"] button, [class*="day-strip"] button, .week .days button.day, .days button.day')
}

function moscowTodayYmd(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function shiftYmd(ymd: string, days: number): string {
  const match = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return ymd
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days)
  return new Date(utc).toISOString().slice(0, 10)
}

/** Monday–Sunday week, same window as CalendarView.weekKeys. */
export function calendarWeekKeys(anchorYmd: string): string[] {
  const match = anchorYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return []
  const utc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  const jsDay = utc.getUTCDay()
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay
  const monday = shiftYmd(anchorYmd, mondayOffset)
  return Array.from({ length: 7 }, (_, index) => shiftYmd(monday, index))
}

async function currentCalendarDay(page: Page): Promise<string> {
  const fromQuery = new URL(page.url()).searchParams.get('date') || ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(fromQuery)) return fromQuery
  return moscowTodayYmd()
}

export async function pickCalendarDay(page: Page, isoDay: string) {
  const picker = datePicker(page)
  if (await picker.count()) {
    await picker.first().fill(isoDay)
    await picker.first().dispatchEvent('change')
    return
  }
  await expect(calendarDayButtons(page).first(), 'лента дат').toBeVisible()
  for (let step = 0; step < 80; step++) {
    const current = await currentCalendarDay(page)
    const week = calendarWeekKeys(current)
    if (week.includes(isoDay)) break
    const goPrev = isoDay < (week[0] || current)
    const arrow = page.getByRole('button', { name: goPrev ? 'Предыдущая неделя' : 'Следующая неделя' })
    await expect(arrow, 'стрелка недели календаря').toBeVisible()
    await arrow.click()
    await expect.poll(async () => currentCalendarDay(page), {
      message: `календарь должен сдвинуть неделю к ${isoDay}`,
    }).not.toBe(current)
  }
  const week = calendarWeekKeys(await currentCalendarDay(page))
  expect(week.includes(isoDay), `день ${isoDay} должен быть в окне недели ${week.join(', ')}`).toBeTruthy()
  const dayNum = String(Number(isoDay.slice(8)))
  const button = calendarDayButtons(page).filter({
    has: page.locator('b', { hasText: new RegExp(`^${dayNum}$`) }),
  }).first()
  await expect(button, `день ${isoDay} должен быть в ленте дат`).toBeVisible()
  await button.click()
}
