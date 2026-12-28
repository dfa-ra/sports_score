import { ref } from 'vue'

/** Copies text on HTTPS and on plain HTTP, where navigator.clipboard is missing. */
export async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // Fall through to the textarea path used on HTTP origins.
  }
  const area = document.createElement('textarea')
  area.value = value
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.left = '-9999px'
  document.body.appendChild(area)
  area.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }
  document.body.removeChild(area)
  return copied
}

export function useCopy(resetMs = 1600) {
  const copied = ref(false)
  let timer: number | undefined

  async function copy(value: string) {
    const ok = await copyText(value)
    copied.value = ok
    if (!ok) return false
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      copied.value = false
    }, resetMs)
    return true
  }

  return { copied, copy }
}
