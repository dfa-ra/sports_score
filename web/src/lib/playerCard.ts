import { unplayedCardScore } from './match.ts'
import { unitWord } from './q2Players.ts'

export type PlayerCardKpis = {
  appearances: number
  goals: number
  assists: number
}

export type PlayerCardMark = {
  key: 'goals' | 'assists' | 'yellow' | 'red' | 'minutes'
  text: string
}

function finiteCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.trunc(value))
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
    return Math.max(0, Math.trunc(Number(value)))
  }
  return null
}

/** Hero figures. Missing statistics still print 0, or the match list length for games. */
export function playerCardKpis(card: {
  statistics?: unknown
  matchHistory?: unknown
} | null | undefined): PlayerCardKpis {
  const history = Array.isArray(card?.matchHistory) ? card.matchHistory : []
  const raw = card?.statistics && typeof card.statistics === 'object'
    ? card.statistics as Record<string, unknown>
    : null
  return {
    appearances: finiteCount(raw?.appearances) ?? history.length,
    goals: finiteCount(raw?.goals) ?? 0,
    assists: finiteCount(raw?.assists) ?? 0,
  }
}

function scorePart(value: unknown): string | null {
  if (value == null || value === '') return null
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return String(Number(value))
  return null
}

/** Public score line. Null scores stay a dash, never the word undefined. */
export function playerCardScoreLine(match: {
  status?: string | null
  homeScore?: unknown
  awayScore?: unknown
} | null | undefined): string {
  const pending = unplayedCardScore(match?.status)
  if (pending) return pending
  const home = scorePart(match?.homeScore)
  const away = scorePart(match?.awayScore)
  if (home == null || away == null) return '– : –'
  return `${home} : ${away}`
}

export function playerCardScoreParts(match: {
  status?: string | null
  homeScore?: unknown
  awayScore?: unknown
} | null | undefined): { home: string; away: string } {
  const line = playerCardScoreLine(match)
  const [home, away] = line.split(' : ')
  return { home: home || '–', away: away || '–' }
}

/** Contribution chips from the fields the match history object actually has. */
export function playerCardMarks(row: {
  goals?: unknown
  assists?: unknown
  yellowCards?: unknown
  redCards?: unknown
  minutesPlayed?: unknown
} | null | undefined): PlayerCardMark[] {
  const marks: PlayerCardMark[] = []
  const goals = finiteCount(row?.goals)
  const assists = finiteCount(row?.assists)
  const yellow = finiteCount(row?.yellowCards)
  const red = finiteCount(row?.redCards)
  const minutes = finiteCount(row?.minutesPlayed)
  if (goals) marks.push({ key: 'goals', text: `${goals}Г` })
  if (assists) marks.push({ key: 'assists', text: `${assists} ${unitWord(assists, 'assists')}` })
  if (yellow) marks.push({ key: 'yellow', text: `${yellow}Ж` })
  if (red) marks.push({ key: 'red', text: `${red}К` })
  if (minutes != null) marks.push({ key: 'minutes', text: `${minutes}'` })
  return marks
}

export function playerCardOutcomeClass(outcome?: string | null): 'win' | 'draw' | 'loss' | '' {
  const value = String(outcome || '').toUpperCase()
  if (value === 'WIN') return 'win'
  if (value === 'DRAW') return 'draw'
  if (value === 'LOSS') return 'loss'
  return ''
}
