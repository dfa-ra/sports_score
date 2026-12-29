import type { Page } from '@playwright/test'

/** Same key as `web/src/lib/newYear.ts` `NY_SPLASH_KEY`. */
export const NY_SPLASH_KEY = 'ny2027_splash_seen'

export function newYearSplashStorageState(baseURL: string) {
  return {
    cookies: [],
    origins: [
      {
        origin: new URL(baseURL).origin,
        localStorage: [{ name: NY_SPLASH_KEY, value: '1' }],
      },
    ],
  }
}

/** Seed the seen-flag before the app boots so the overlay never mounts. */
export async function skipNewYearSplash(page: Page) {
  await page.addInitScript((key: string) => {
    localStorage.setItem(key, '1')
  }, NY_SPLASH_KEY)
}

export function newYearSplash(page: Page) {
  return page.locator('.splash[role="dialog"]')
}

/** If a previous visit still showed the overlay, close it the way a user would. */
export async function dismissNewYearSplash(page: Page) {
  const splash = newYearSplash(page)
  if (!(await splash.isVisible())) return
  await splash.getByRole('button', { name: 'Перейти на сайт' }).click()
  await splash.waitFor({ state: 'detached' })
}
