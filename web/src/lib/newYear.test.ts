import assert from 'node:assert/strict'
import test from 'node:test'
import { localYmd, newYearActive, newYearCopy, shouldShowSplash } from './newYear.ts'

function day(ymd: string) {
  const [year, month, date] = ymd.split('-').map(Number)
  return new Date(year, month - 1, date, 12, 0, 0)
}

test('New Year copy stays on the coming-year greeting through 31 December', () => {
  const copy = newYearCopy(day('2026-12-31'))
  assert.equal(copy.greeting, 'С наступающим!')
  assert.equal(copy.greetingYear, 'С наступающим 2027!')
  assert.equal(copy.splashTitle, 'С НАСТУПАЮЩИМ!')
  assert.equal(newYearActive(day('2026-12-31')), true)
})

test('New Year copy switches on 1 January 2027', () => {
  const copy = newYearCopy(day('2027-01-01'))
  assert.equal(copy.greeting, 'С Новым годом!')
  assert.equal(copy.greetingYear, 'С Новым годом 2027!')
  assert.equal(copy.splashTitle, 'С НОВЫМ ГОДОМ!')
  assert.equal(newYearActive(day('2027-01-01')), true)
})

test('garlands stay through 10 January and turn off the next day', () => {
  assert.equal(newYearActive(day('2027-01-10')), true)
  assert.equal(newYearActive(day('2027-01-11')), false)
  assert.equal(localYmd(day('2027-01-10')), '2027-01-10')
})

test('splash opens only on a home start that has not been seen', () => {
  const storage = {
    data: {} as Record<string, string>,
    getItem(key: string) {
      return this.data[key] ?? null
    },
  }
  assert.equal(shouldShowSplash('/', day('2026-12-28'), storage), true)
  assert.equal(shouldShowSplash('/recap/2026', day('2026-12-28'), storage), false)
  assert.equal(shouldShowSplash('/matches/1', day('2026-12-28'), storage), false)
  storage.data.ny2027_splash_seen = '1'
  assert.equal(shouldShowSplash('/', day('2026-12-28'), storage), false)
  assert.equal(shouldShowSplash('/', day('2027-01-11'), { getItem: () => null }), false)
})
