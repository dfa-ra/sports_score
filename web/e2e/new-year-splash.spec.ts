import { expect, test } from '@playwright/test'
import { NY_SPLASH_KEY, newYearActive } from '../src/lib/newYear'

test.describe('New Year splash', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('covers the burger until dismissed, then the menu is clickable', async ({ page }) => {
    test.skip(!newYearActive(), 'окно новогоднего сплэша закрыто')
    await page.addInitScript((key: string) => {
      localStorage.removeItem(key)
    }, NY_SPLASH_KEY)
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/')
    const splash = page.locator('.splash[role="dialog"]')
    await expect(splash).toBeVisible()
    const menu = page.getByRole('button', { name: 'Открыть меню' })
    await expect(menu).toBeVisible()
    await splash.getByRole('button', { name: 'Перейти на сайт' }).click()
    await expect(splash).toHaveCount(0)
    await menu.click()
    await expect(page.getByRole('link', { name: 'Турниры' }).first()).toBeVisible()
  })
})
