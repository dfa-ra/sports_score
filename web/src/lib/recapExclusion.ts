/** Missing or non-true means the tournament still counts in «Итоги года». */
export function tournamentExcludedFromRecap(
  value?: { excludeFromRecap?: boolean | null } | null,
): boolean {
  return value?.excludeFromRecap === true
}

export function recapExclusionPath(tournamentId: string): string {
  return `/tournaments/${tournamentId}/recap-exclusion`
}

export function applyRecapExclusionResponse<T extends object>(
  current: T | null | undefined,
  data: unknown,
  next: boolean,
): T & { excludeFromRecap: boolean } {
  const body = data && typeof data === 'object' && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : {}
  const excludeFromRecap = typeof body.excludeFromRecap === 'boolean' ? body.excludeFromRecap : next
  return { ...(current ?? {} as T), ...body, excludeFromRecap }
}

export const RECAP_EXCLUDE_LABEL = 'Убрать из итогов года'
export const RECAP_INCLUDE_LABEL = 'Вернуть в итоги года'
export const RECAP_HIDDEN_BADGE = 'Скрыт из итогов года'
export const RECAP_INCLUDED_NOTE = 'Турнир входит в «Итоги года».'
export const RECAP_EXCLUDED_OK = 'Турнир скрыт из итогов года.'
export const RECAP_INCLUDED_OK = 'Турнир снова в итогах года.'
export const RECAP_EXCLUSION_ERROR = 'Не удалось изменить участие в итогах года.'
