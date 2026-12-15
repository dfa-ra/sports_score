import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import {
  GOOGLE_IDENTITY_SCRIPT_SRC,
  GOOGLE_SIGN_IN_LOAD_ERROR,
  mountGoogleSignInButton,
} from '../src/lib/googleIdentity.ts'

const buttonSrc = readFileSync(new URL('../src/components/GoogleSignInButton.vue', import.meta.url), 'utf8')
const loginSrc = readFileSync(new URL('../src/views/LoginView.vue', import.meta.url), 'utf8')
const registerSrc = readFileSync(new URL('../src/views/RegisterView.vue', import.meta.url), 'utf8')
const authSrc = readFileSync(new URL('../src/stores/auth.ts', import.meta.url), 'utf8')

const registerButton = {
  type: 'standard',
  theme: 'outline',
  size: 'large',
  text: 'signin_with',
  shape: 'rectangular',
}

function templateOf(src: string) {
  const start = src.indexOf('<template>')
  const end = src.indexOf('</template>')
  assert.ok(start >= 0 && end > start)
  return src.slice(start, end)
}

function assertOrder(src: string, markers: string[]) {
  const template = templateOf(src)
  let from = 0
  for (const marker of markers) {
    const at = template.indexOf(marker, from)
    assert.ok(at >= 0, `missing ${marker}`)
    from = at + marker.length
  }
}

test('google sits above the form, full width, and a failed script hides the block', () => {
  assertOrder(loginSrc, ['<h1>Вход</h1>', '<GoogleSignInButton', 'class="or"', '<form', 'to="/register"'])
  assertOrder(registerSrc, [
    '<h1>Регистрация</h1>',
    '<GoogleSignInButton',
    'Через Google — только болельщик',
    'class="or"',
    '<form',
    'to="/login"',
  ])
  assert.match(loginSrc, /v-if="showGoogle"/)
  assert.match(registerSrc, /v-if="showGoogle"/)
  assert.match(loginSrc, /@unavailable="showGoogle = false"/)
  assert.match(registerSrc, /@unavailable="showGoogle = false"/)
  assert.match(loginSrc, /\.google-block \{ display: grid; gap: 16px; min-width: 0; \}/)
  assert.match(loginSrc, /gap: 16px/)
  assert.match(registerSrc, /\.card\.stack \{ gap: 16px; \}/)
  assert.match(registerSrc, /\.google-hint \{ margin: 8px 0 0; color: var\(--muted\); \}/)
  assert.match(registerSrc, /\.or \{[^}]*margin: 16px 0 0/)
  assert.match(registerSrc, /width: min\(calc\(400px \+ 24px \+ 2px\), 100%\)/)
  assert.match(registerSrc, /width: min\(calc\(400px \+ 2\.6rem \+ 2px\), 100%\)/)
  assert.doesNotMatch(loginSrc, /Через Google/)
  assert.doesNotMatch(loginSrc, /justify-content:\s*center/)
  assert.doesNotMatch(registerSrc, /justify-content:\s*center|register-google/)
  assert.doesNotMatch(buttonSrc, /justify-content:\s*center/)
  assert.match(buttonSrc, /\.google-host \{ min-height: 40px; width: 100%; \}/)
  assert.match(buttonSrc, /message === GOOGLE_SIGN_IN_LOAD_ERROR/)
  assert.match(buttonSrc, /emit\('unavailable'\)/)
  assert.match(buttonSrc, /hidden\.value = true/)
  assert.doesNotMatch(loginSrc, /Не удалось загрузить вход через Google/)
  assert.doesNotMatch(registerSrc, /Не удалось загрузить вход через Google/)
  const loadBranch = buttonSrc.slice(
    buttonSrc.indexOf('if (message === GOOGLE_SIGN_IN_LOAD_ERROR)'),
    buttonSrc.indexOf("emit('error', message)"),
  )
  assert.match(loadBranch, /hideGoogle\(\)/)
  assert.doesNotMatch(loadBranch, /emit\('error'/)
})

test('login renders the native button and the homemade one is gone', () => {
  assert.match(loginSrc, /<GoogleSignInButton @success="onGoogle"/)
  assert.doesNotMatch(loginSrc, /labeled/)
  assert.match(registerSrc, /<GoogleSignInButton @success="onGoogle"/)
  assert.match(buttonSrc, /mountGoogleSignInButton/)
  assert.match(buttonSrc, /class="google-host"/)
  assert.doesNotMatch(buttonSrc, /pressOfficial|google-line|ghost|querySelector\('\[role="button"\]'\)|<button/)
  assert.match(authSrc, /api\.post\('\/auth\/google', \{ idToken \}\)/)
  assert.match(loginSrc, /auth\.loginWithGoogle\(idToken\)/)
})

describe('native Google button', { concurrency: false }, () => {
  test('a failed script load shows the load error and a click is not required', async () => {
    const scripts: Array<{ src: string; onerror: (() => void) | null }> = []
    Object.assign(globalThis, {
      window: {},
      document: {
        createElement() {
          const script = { src: '', async: true, onload: null as null | (() => void), onerror: null as null | (() => void) }
          scripts.push(script)
          return script
        },
        head: { appendChild() {} },
      },
    })
    const errors: string[] = []
    const pending = mountGoogleSignInButton({ clientWidth: 360 } as HTMLElement, {
      onSuccess() {
        errors.push('success')
      },
      onError(message) {
        errors.push(message)
      },
    })
    assert.equal(scripts.length, 1)
    assert.equal(scripts[0].src, GOOGLE_IDENTITY_SCRIPT_SRC)
    assert.match(scripts[0].src, /[?&]hl=ru(?:&|$)/)
    scripts[0].onerror?.()
    await pending
    assert.deepEqual(errors, [GOOGLE_SIGN_IN_LOAD_ERROR])
  })

  test('a loaded script renders the register button at the form width in Russian and stays quiet', async () => {
    const rendered: Array<Record<string, string | number>> = []
    let onCredential: (response: { credential?: string }) => void = () => {}
    Object.assign(globalThis, {
      window: {
        google: {
          accounts: {
            id: {
              initialize(config: { client_id: string; callback: typeof onCredential }) {
                onCredential = config.callback
              },
              renderButton(_parent: HTMLElement, options: Record<string, string | number>) {
                rendered.push(options)
              },
            },
          },
        },
      },
    })
    const errors: string[] = []
    const tokens: string[] = []
    await mountGoogleSignInButton({ clientWidth: 360 } as HTMLElement, {
      onSuccess(idToken) {
        tokens.push(idToken)
      },
      onError(message) {
        errors.push(message)
      },
    })
    assert.deepEqual(rendered, [{ ...registerButton, width: 360, locale: 'ru' }])
    assert.deepEqual(errors, [])
    onCredential({ credential: 'id-token' })
    assert.deepEqual(tokens, ['id-token'])
    assert.deepEqual(errors, [])
    onCredential({})
    assert.deepEqual(errors, ['Не удалось войти через Google.'])
    assert.equal(errors.includes(GOOGLE_SIGN_IN_LOAD_ERROR), false)

    rendered.length = 0
    await mountGoogleSignInButton({ clientWidth: 0 } as HTMLElement, {
      onSuccess() {},
      onError(message) {
        errors.push(message)
      },
    })
    await mountGoogleSignInButton({ clientWidth: 520 } as HTMLElement, {
      onSuccess() {},
      onError(message) {
        errors.push(message)
      },
    })
    assert.equal(rendered[0].width, 320)
    assert.equal(rendered[1].width, 400)
    assert.equal(rendered[0].locale, 'ru')
    assert.equal(rendered[1].locale, 'ru')
  })
})
