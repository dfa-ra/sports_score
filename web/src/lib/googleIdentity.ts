const env = import.meta.env ?? {}
export const googleClientId = (env.VITE_GOOGLE_CLIENT_ID || '').trim()

export const GOOGLE_IDENTITY_SCRIPT_SRC = 'https://accounts.google.com/gsi/client?hl=ru'
export const GOOGLE_SIGN_IN_LOAD_ERROR = 'Не удалось загрузить вход через Google.'

type GoogleCredentialResponse = { credential?: string }

type GoogleIdApi = {
  initialize: (config: {
    client_id: string
    callback: (response: GoogleCredentialResponse) => void
  }) => void
  renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdApi } }
  }
}

let loading: Promise<void> | null = null

export function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = GOOGLE_IDENTITY_SCRIPT_SRC
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => {
        loading = null
        reject(new Error('gis'))
      }
      document.head.appendChild(script)
    })
  }
  return loading
}

export function googleSignInButtonWidth(clientWidth: number) {
  return Math.min(400, Math.max(240, clientWidth || 320))
}

export function googleSignInButtonOptions(width: number): Record<string, string | number> {
  return {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'signin_with',
    shape: 'rectangular',
    width,
    locale: 'ru',
  }
}

export async function mountGoogleSignInButton(
  host: HTMLElement,
  handlers: {
    onSuccess: (idToken: string) => void
    onError: (message: string) => void
  },
) {
  try {
    await loadGoogleIdentityScript()
    const api = window.google?.accounts?.id
    if (!api) {
      handlers.onError(GOOGLE_SIGN_IN_LOAD_ERROR)
      return
    }
    api.initialize({
      client_id: googleClientId,
      callback: (response) => {
        if (!response.credential) {
          handlers.onError('Не удалось войти через Google.')
          return
        }
        handlers.onSuccess(response.credential)
      },
    })
    api.renderButton(host, googleSignInButtonOptions(googleSignInButtonWidth(host.clientWidth)))
  } catch (error: unknown) {
    if (!(error instanceof Error)) throw error
    handlers.onError(GOOGLE_SIGN_IN_LOAD_ERROR)
  }
}
