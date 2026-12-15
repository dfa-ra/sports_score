/** Copy and rules for the admin danger zone. Counts come from lists the page already loaded. */

export const DELETE_IMPACT_PLAIN =
  'Удалятся: запланированные матчи, сетка плей-офф, заявки, правила выхода. Команды останутся.'

export const DELETE_CONFLICT_TITLE = 'Нельзя удалить турнир'
export const DELETE_FORBIDDEN_TEXT = 'Нет прав на удаление. Войдите как администратор.'
export const DELETE_MISSING_TEXT = 'Турнир уже удалён'
export const DELETE_RETRY_TEXT = 'Не удалось удалить. Попробуйте ещё раз'

export const TOURNAMENT_DELETED_STATE = 'tournamentDeletedToast'

export type DeleteOutcome =
  | { kind: 'conflict'; message: string }
  | { kind: 'forbidden' }
  | { kind: 'missing' }
  | { kind: 'retry' }

/** Case-insensitive, trims only the ends. Inner spaces stay part of the name. */
export function tournamentNameMatches(typed: string, name: string) {
  return typed.trim().toLowerCase() === name.trim().toLowerCase()
}

/** The forever-button stays disabled until the typed name matches and nothing is in flight. */
export function deleteConfirmEnabled(typed: string, name: string, pending = false) {
  return !pending && tournamentNameMatches(typed, name)
}

/**
 * Each count is optional on its own.
 * Null means that list is not fully loaded, so that number is left out.
 * A loaded zero stays a zero. The overview total is never used here.
 */
export function deleteImpactLine(scheduled: number | null, applications: number | null) {
  const matches = scheduled == null ? 'запланированные матчи' : `${scheduled} запланированных матчей`
  const entries = applications == null ? 'заявки' : `${applications} заявок`
  return `Удалятся: ${matches}, сетка плей-офф, ${entries}, правила выхода. Команды останутся.`
}

export function deleteImpactFromLists(input: {
  matches: { status?: string }[] | null
  matchesComplete: boolean
  teams: unknown[] | null
}) {
  const scheduled = input.matches != null && input.matchesComplete
    ? input.matches.filter((match) => match.status === 'SCHEDULED').length
    : null
  const applications = input.teams != null ? input.teams.length : null
  return deleteImpactLine(scheduled, applications)
}

export function classifyDeleteError(error: unknown): DeleteOutcome {
  const status = (error as { response?: { status?: unknown; data?: { message?: unknown } } } | null)?.response?.status
  if (status === 409) return { kind: 'conflict', message: responseMessage(error) }
  if (status === 401 || status === 403) return { kind: 'forbidden' }
  if (status === 404) return { kind: 'missing' }
  return { kind: 'retry' }
}

export function deletedTournamentToast(name: string) {
  return `Турнир «${name}» удалён`
}

/** Reads the one-shot toast left by a successful delete, then drops it from history. */
export function takeTournamentDeletedToast(): string {
  if (typeof window === 'undefined' || !window.history) return ''
  const state = window.history.state as Record<string, unknown> | null
  if (!state) return ''
  const text = state[TOURNAMENT_DELETED_STATE]
  if (typeof text !== 'string' || !text.trim()) return ''
  const next = { ...state }
  delete next[TOURNAMENT_DELETED_STATE]
  window.history.replaceState(next, '')
  return text
}

function responseMessage(error: unknown) {
  const message = (error as { response?: { data?: { message?: unknown } } } | null)?.response?.data?.message
  return typeof message === 'string' ? message : ''
}
