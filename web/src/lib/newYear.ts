export const NY_SPLASH_KEY = 'ny2027_splash_seen'
export const NY_WINDOW_END = '2027-01-10'
export const NY_NEW_YEAR_START = '2027-01-01'

export type NewYearCopy = {
  greeting: string
  greetingYear: string
  splashTitle: string
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

/** Local calendar day `YYYY-MM-DD`. Tests pass a fixed `now`. */
export function localYmd(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function newYearActive(now: Date = new Date()): boolean {
  return localYmd(now) <= NY_WINDOW_END
}

export function newYearCopy(now: Date = new Date()): NewYearCopy {
  if (localYmd(now) >= NY_NEW_YEAR_START) {
    return {
      greeting: 'С Новым годом!',
      greetingYear: 'С Новым годом 2027!',
      splashTitle: 'С НОВЫМ ГОДОМ!',
    }
  }
  return {
    greeting: 'С наступающим!',
    greetingYear: 'С наступающим 2027!',
    splashTitle: 'С НАСТУПАЮЩИМ!',
  }
}

export function splashSeen(storage: Pick<Storage, 'getItem'> | null | undefined): boolean {
  try {
    return storage?.getItem(NY_SPLASH_KEY) === '1'
  } catch {
    return false
  }
}

export function markSplashSeen(storage: Pick<Storage, 'setItem'> | null | undefined) {
  try {
    storage?.setItem(NY_SPLASH_KEY, '1')
  } catch {
    // Private mode can refuse storage. The splash still closes for this visit.
  }
}

/** Splash opens only on a cold start at `/`, and only while the New Year window is open. */
export function shouldShowSplash(
  path: string,
  now: Date = new Date(),
  storage: Pick<Storage, 'getItem'> | null | undefined = typeof localStorage === 'undefined' ? null : localStorage,
): boolean {
  if (!newYearActive(now)) return false
  if (path !== '/') return false
  return !splashSeen(storage)
}
