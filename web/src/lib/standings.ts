/** Standings form shows this many results: oldest on the left, newest on the right. */
export const STANDING_FORM_LIMIT = 4

export function recentForm<T>(form: readonly T[] | null | undefined, limit = STANDING_FORM_LIMIT): T[] {
  if (!form?.length) return []
  return form.length <= limit ? form.slice() : form.slice(form.length - limit)
}

export type StandingFormMark = {
  result: string
  technical?: boolean
  /** Other side's name when the loaded row already has one. */
  opponent?: string
  /** Goals for this side, then the other side, when the loaded row already has a score. */
  score?: string
}

/** Four circles in the standings form column. The API may send up to five. */
export const STANDING_FORM_SLOTS = 4

export type StandingFormSlot = {
  result: string
  technical: boolean
  opponent?: string
  score?: string
} | null

type FormResultKind = 'win' | 'draw' | 'loss'

function formResultKind(result: string): FormResultKind | null {
  if (result === 'W' || result === 'В') return 'win'
  if (result === 'D' || result === 'Н') return 'draw'
  if (result === 'L' || result === 'П') return 'loss'
  return null
}

const FORM_RESULT_LIST: Record<FormResultKind, string> = {
  win: 'победа',
  draw: 'ничья',
  loss: 'поражение',
}

const FORM_RESULT_TITLE: Record<FormResultKind, string> = {
  win: 'Победа',
  draw: 'Ничья',
  loss: 'Поражение',
}

function detailText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function playedSlot(result: string, technical: boolean, source?: { opponent?: unknown; score?: unknown }): StandingFormSlot {
  const opponent = detailText(source?.opponent)
  const score = detailText(source?.score)
  return {
    result,
    technical,
    ...(opponent ? { opponent } : {}),
    ...(score ? { score } : {}),
  }
}

/** Spoken name of the circles that were actually played, oldest first. */
export function standingFormAriaLabel(slots: readonly StandingFormSlot[] | null | undefined): string {
  const words: string[] = []
  for (const slot of slots ?? []) {
    if (!slot) continue
    const kind = formResultKind(slot.result)
    if (kind) words.push(FORM_RESULT_LIST[kind])
  }
  if (!words.length) return 'Матчей пока нет'
  const list = words.join(', ')
  if (words.length >= STANDING_FORM_SLOTS) return `Последние 4 матча: ${list}`
  return `Последние матчи: ${list}`
}

/** Hover text for one played circle. Opponent and score are included only together. */
export function standingFormPipTitle(slot: StandingFormSlot | null | undefined): string | undefined {
  if (!slot) return undefined
  const kind = formResultKind(slot.result)
  if (!kind) return undefined
  const word = FORM_RESULT_TITLE[kind]
  const opponent = detailText(slot.opponent)
  const score = detailText(slot.score)
  if (!opponent || !score) return word
  return `${word} · ${score} · ${opponent}`
}

/**
 * Last played results for the standings form.
 * The API lists the oldest on the left and the newest on the right.
 * Keep that order, keep only the last four, and pad missing matches
 * with empty slots on the left. An empty slot is not a result.
 */
export function standingFormSlots(
  form: Array<StandingFormMark | string | null | undefined> | null | undefined,
  slots = STANDING_FORM_SLOTS,
): StandingFormSlot[] {
  const played: StandingFormSlot[] = []
  for (const mark of form ?? []) {
    if (mark == null || mark === '') continue
    if (typeof mark === 'string') {
      played.push(playedSlot(mark, false))
      continue
    }
    played.push(playedSlot(
      typeof mark.result === 'string' ? mark.result : '',
      mark.technical === true,
      mark,
    ))
  }
  const recent = played.slice(-slots)
  return [...Array.from({ length: Math.max(0, slots - recent.length) }, () => null), ...recent]
}

type LetterFormMark = {
  letter: string
  technical?: boolean
  opponent?: string
  score?: string
}

type NewestFirstMark =
  | StandingFormMark
  | LetterFormMark
  | string
  | null
  | undefined

/**
 * Match pages list the newest result first. The form column does the opposite:
 * oldest on the left, newest on the right, still four slots.
 */
function isLetterMark(mark: object): mark is LetterFormMark {
  return 'letter' in mark && typeof (mark as { letter?: unknown }).letter === 'string'
}

export function standingFormFromNewestFirst(
  form: Array<NewestFirstMark> | null | undefined,
): StandingFormSlot[] {
  const oldest: Array<StandingFormMark | string | null | undefined> = []
  for (const mark of [...(form ?? [])].reverse()) {
    if (typeof mark === 'string' || mark == null) {
      oldest.push(mark)
      continue
    }
    if (isLetterMark(mark)) {
      oldest.push(playedSlot(mark.letter, mark.technical === true, mark))
      continue
    }
    oldest.push(playedSlot(
      typeof mark.result === 'string' ? mark.result : '',
      mark.technical === true,
      mark,
    ))
  }
  return standingFormSlots(oldest)
}

export type StandingRow = {
  teamId: string
  teamName: string
  played: number
  wins: number
  draws: number
  losses: number
  goalsFor: number
  goalsAgainst: number
  points: number
  form?: StandingFormMark[]
}

export type StandingGroup = {
  id: string | null
  name: string | null
  sortOrder: number
  rows: StandingRow[]
  mutualForfeit?: boolean
}

export function parseStandings(data: unknown): StandingGroup[] {
  if (Array.isArray(data)) {
    if (data.length && data[0] && typeof data[0] === 'object' && 'rows' in data[0]) {
      return (data as any[]).map(asGroup)
    }
    return [{ id: null, name: null, sortOrder: 0, rows: data as StandingRow[] }]
  }
  if (data && typeof data === 'object' && Array.isArray((data as any).tables)) {
    return ((data as any).tables as any[]).map(asGroup)
  }
  return []
}

export function standingGroupsHaveRows(tables: StandingGroup[]) {
  return tables.some((table) => (table.rows?.length || 0) > 0)
}

function asGroup(item: any): StandingGroup {
  return {
    id: item?.id ?? null,
    name: item?.name ?? null,
    sortOrder: Number(item?.sortOrder || 0),
    rows: Array.isArray(item?.rows) ? item.rows : [],
    mutualForfeit: item?.mutualForfeit === true,
  }
}
