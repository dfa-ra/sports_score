import { expect, test } from '@playwright/test'
import { newYearSplash } from '../src/newYearSplash'
import { waitForApp } from '../src/ui'

test.describe('новогодний сплэш', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('сплэш на главной закрывается и не перекрывает бургер', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/')
    const splash = newYearSplash(page)
    if (!(await splash.isVisible())) {
      test.skip(true, 'новогодний сплэш не показан')
    }
    await splash.getByRole('button', { name: 'Перейти на сайт' }).click()
    await expect(splash).toHaveCount(0)
    await waitForApp(page)
    const menu = page.getByRole('button', { name: 'Открыть меню' })
    await expect(menu).toBeVisible()
    await menu.click()
    await expect(page.getByRole('link', { name: 'Турниры' }).first()).toBeVisible()
  })
})
