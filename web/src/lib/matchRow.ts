import { isForfeit } from './forfeit.ts'
import { periodLabel } from './format.ts'
import { listPenaltyLine, matchInstant, matchOutcome, penaltyPair, type MatchDateSource } from './match.ts'
import { moscowClock, moscowDayMonth } from './moscowTime.ts'

export { MATCH_ROW_SCOREBOARD_MAX_PX } from './matchRowBreakpoint.ts'

/**
 * Where the row is drawn. The tournament badge sits inside the row only on
 * the home page and a team page. The calendar, including «Все турниры»,
 * keeps the tournament in the group header. Favorites and every other list
 * leave the badge off.
 */
export type MatchRowPlace =
  | 'home'
  | 'running'
  | 'tournament'
  | 'team'
  | 'profile'
  | 'table'
  | 'games-all'
  | 'games-one'
  | 'calendar-headed'

export type MatchRowSource = MatchDateSource & {
  id?: string | null
  homeTeamId?: string | null
  awayTeamId?: string | null
  homeTeamName?: string | null
  awayTeamName?: string | null
  homeLogoUrl?: string | null
  awayLogoUrl?: string | null
  homeScore?: number | null
  awayScore?: number | null
  minute?: number | null
  period?: number | null
  periodCount?: number | null
  round?: number | null
  roundNumber?: number | null
  stageLabel?: string | null
  tournamentName?: string | null
  tournamentShortName?: string | null
  forfeit?: string | null
  penaltyHome?: number | null
  penaltyAway?: number | null
  /** Read only when the payload already has a new kickoff. Never invented. */
  rescheduledAt?: string | number | Date | null
  postponedTo?: string | number | Date | null
  newScheduledAt?: string | number | Date | null
}

export type MatchRowChip = {
  kind: 'live' | 'postponed' | 'forfeit'
  text: string
  label: string
}

export type MatchRowModel = {
  homeName: string
  awayName: string
  homeLogo: string | null
  awayLogo: string | null
  homeInitials: string
  awayInitials: string
  homeScore: string
  awayScore: string
  dashed: boolean
  homeDim: boolean
  awayDim: boolean
  dateLabel: string
  timeLabel: string
  roundLabel: string
  /** Desktop right-hand line, without the chip. */
  asideText: string
  /** Status word on the mobile right, when it is not a chip. */
  mobileStatus: string
  chip: MatchRowChip | null
  badge: string
  /** Full tournament name for the badge tooltip. The visible badge may be the short label. */
  badgeTitle: string
  showBadge: boolean
  result: '' | 'В' | 'Н' | 'П'
  resultKind: '' | 'win' | 'draw' | 'loss'
  penalty: string
  /** Shootout goals for this side. Empty when the match was not decided on penalties. */
  penaltyHome: number | null
  penaltyAway: number | null
  /** Accessible name when a shootout decided the match. Otherwise the row text stands. */
  ariaLabel: string
  live: boolean
  postponed: boolean
  forfeit: boolean
  mobileMeta: string
}

const DASH = '—'

/** Wide-list tracks when the row container is wider than MATCH_ROW_SCOREBOARD_MAX_PX. Both side columns are 128px, so the colon can sit on the row center. */
export const DESKTOP_MATCH_ROW_COLUMNS = '128px 1fr auto 1fr 128px'

export type ScoreColonLayout = {
  rowWidth: number
  leftSide: number
  rightSide: number
  /** Gap between adjacent tracks. Five tracks have four gaps. */
  gap: number
  homeWidth: number
  awayWidth: number
  colonWidth: number
  /** Ghost digits make both sides as wide as the wider score. */
  ghostDigits: boolean
}

/**
 * Signed distance, in px, from the row center to the score colon.
 * Zero means the colon is centered. Equal side tracks and ghost digits
 * keep it there even when the two scores have different widths.
 */
export function scoreColonOffsetPx(layout: ScoreColonLayout): number {
  const leftDigits = layout.ghostDigits ? Math.max(layout.homeWidth, layout.awayWidth) : layout.homeWidth
  const rightDigits = layout.ghostDigits ? Math.max(layout.homeWidth, layout.awayWidth) : layout.awayWidth
  const scoreWidth = leftDigits + layout.colonWidth + rightDigits
  const free = layout.rowWidth - layout.leftSide - layout.rightSide - scoreWidth - layout.gap * 4
  const colonCenter = layout.leftSide + layout.gap + free / 2 + layout.gap + leftDigits + layout.colonWidth / 2
  return colonCenter - layout.rowWidth / 2
}

export function tournamentBadgeVisible(place: MatchRowPlace): boolean {
  return place === 'home' || place === 'team'
}

/** First two letters of the name. A missing name stays a dash, not a made-up crest. */
export function crestInitials(name?: string | null): string {
  const letters = Array.from(String(name || '')).filter((ch) => /\p{L}|\p{N}/u.test(ch))
  const two = letters.slice(0, 2).join('').toLocaleUpperCase('ru-RU')
  return two || DASH
}

export function roundText(match?: { stageLabel?: string | null; round?: number | null; roundNumber?: number | null } | null): string {
  const stage = String(match?.stageLabel || '').trim()
  if (stage) return stage
  const raw = match?.round ?? match?.roundNumber
  const n = Number(raw)
  if (raw != null && Number.isFinite(n) && n > 0) return `Тур ${n}`
  return ''
}

export function isPostponedStatus(status?: string | null): boolean {
  return String(status || '').toUpperCase() === 'POSTPONED'
}

function clean(value?: string | null): string {
  return String(value || '').trim()
}

function logoOf(value?: string | null): string | null {
  const text = clean(value)
  return text || null
}

function postponedInstant(match?: MatchRowSource | null) {
  if (!match) return null
  return match.rescheduledAt || match.postponedTo || match.newScheduledAt || null
}

function liveDetail(match?: MatchRowSource | null): string {
  if (!match) return ''
  const bits: string[] = []
  if (match.period != null && Number(match.period) > 0) {
    bits.push(periodLabel(Number(match.period), null, match.periodCount ?? null))
  }
  if (match.minute != null && Number.isFinite(Number(match.minute))) {
    bits.push(`${Number(match.minute)}′`)
  }
  return bits.join(' · ')
}

function joinDot(parts: Array<string | null | undefined>): string {
  return parts.map((part) => clean(part)).filter(Boolean).join(' · ')
}

export function presentMatchRow(
  match: MatchRowSource | null | undefined,
  options: {
    homeName?: string | null
    awayName?: string | null
    homeLogo?: string | null
    awayLogo?: string | null
    showBadge?: boolean
    showResult?: boolean
    highlightTeamId?: string | null
    timeOnly?: boolean
  } = {},
): MatchRowModel {
  const source = match || {}
  const status = String(source.status || '').toUpperCase()
  const postponed = isPostponedStatus(status)
  const forfeit = isForfeit(source)
  const live = status === 'LIVE'
  const paused = status === 'PAUSED'
  const scheduled = status === 'SCHEDULED' || status === ''
  const cancelled = status === 'CANCELLED'
  const finished = status === 'FINISHED'
  const dashed = !forfeit && (postponed || scheduled || cancelled)

  const homeNum = Number(source.homeScore ?? 0)
  const awayNum = Number(source.awayScore ?? 0)
  const shootout = finished ? penaltyPair(source) : null
  let homeDim = false
  let awayDim = false
  if (!live && !paused && !dashed && (finished || forfeit)) {
    if (homeNum !== awayNum) {
      homeDim = homeNum < awayNum
      awayDim = awayNum < homeNum
    } else if (shootout && shootout.home !== shootout.away) {
      homeDim = shootout.home < shootout.away
      awayDim = shootout.away < shootout.home
    }
  }

  const homeName = clean(options.homeName) || clean(source.homeTeamName) || 'Команда'
  const awayName = clean(options.awayName) || clean(source.awayTeamName) || 'Команда'
  const roundLabel = roundText(source)
  const moved = postponed ? postponedInstant(source) : null
  const instant = moved || matchInstant(source)
  const dateLabel = options.timeOnly ? '' : (instant ? moscowDayMonth(instant) : '')
  const timeLabel = instant ? moscowClock(instant) : ''

  let chip: MatchRowChip | null = null
  let asideText = ''
  let mobileStatus = ''
  if (forfeit) {
    chip = { kind: 'forfeit', text: 'ТП', label: 'Техническое поражение' }
    asideText = roundLabel
  } else if (postponed) {
    chip = { kind: 'postponed', text: 'Перенесён', label: 'Перенесён' }
    asideText = roundLabel
  } else if (live) {
    const detail = liveDetail(source)
    const text = detail ? `LIVE · ${detail}` : 'LIVE'
    chip = { kind: 'live', text, label: text }
    asideText = roundLabel
  } else if (paused) {
    const detail = liveDetail(source)
    const word = detail ? `Пауза · ${detail}` : 'Пауза'
    asideText = joinDot([roundLabel, word])
    mobileStatus = word
  } else if (scheduled) {
    asideText = roundLabel
  } else if (cancelled) {
    asideText = joinDot([roundLabel, 'Отменён'])
    mobileStatus = 'Отменён'
  } else if (finished) {
    asideText = joinDot([roundLabel, 'Завершён'])
    mobileStatus = 'Завершён'
  } else if (status) {
    asideText = joinDot([roundLabel, status])
    mobileStatus = status
  }

  const outcome = options.showResult
    ? matchOutcome({
      status: source.status ?? undefined,
      homeTeamId: source.homeTeamId ?? undefined,
      awayTeamId: source.awayTeamId ?? undefined,
      homeScore: source.homeScore ?? undefined,
      awayScore: source.awayScore ?? undefined,
      penaltyHome: source.penaltyHome,
      penaltyAway: source.penaltyAway,
      forfeit: source.forfeit,
    }, options.highlightTeamId)
    : null
  const result = outcome === 'WIN' ? 'В' : outcome === 'DRAW' ? 'Н' : outcome === 'LOSS' ? 'П' : ''
  const resultKind = outcome === 'WIN' ? 'win' : outcome === 'DRAW' ? 'draw' : outcome === 'LOSS' ? 'loss' : ''
  const badgeName = clean(source.tournamentName)
  const badge = clean(source.tournamentShortName) || badgeName

  return {
    homeName,
    awayName,
    homeLogo: logoOf(options.homeLogo) || logoOf(source.homeLogoUrl),
    awayLogo: logoOf(options.awayLogo) || logoOf(source.awayLogoUrl),
    homeInitials: crestInitials(homeName),
    awayInitials: crestInitials(awayName),
    homeScore: dashed ? DASH : String(homeNum),
    awayScore: dashed ? DASH : String(awayNum),
    dashed,
    homeDim,
    awayDim,
    dateLabel,
    timeLabel,
    roundLabel,
    asideText,
    mobileStatus,
    chip,
    badge,
    badgeTitle: badgeName || badge,
    showBadge: !!options.showBadge && !!badge,
    result,
    resultKind,
    penalty: listPenaltyLine(source),
    penaltyHome: shootout ? shootout.home : null,
    penaltyAway: shootout ? shootout.away : null,
    ariaLabel: shootout
      ? `${homeName} — ${awayName}, ${homeNum}:${awayNum}, пенальти ${shootout.home}:${shootout.away}`
      : '',
    live,
    postponed,
    forfeit,
    mobileMeta: joinDot([dateLabel, timeLabel, roundLabel]),
  }
}
