import { countLabel, goalsPerMatchLabel } from './homeOverview.ts'
import { civilDateParts } from './moscowTime.ts'

export const RECAP_SCOPE_NOTE = 'Суммарно по всем турнирам второй половины 2026 года'
export const RECAP_FINAL_TITLE = 'УДАЧИ В 2027 ГОДУ!'
export const RECAP_FINAL_THANKS = 'Спасибо, что играли с нами в 2026'

const SHORT_MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']

export type RecapScorer = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  goals?: number | null
  appearances?: number | null
  avatarUrl?: string | null
}

export type RecapAssister = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  assists?: number | null
  avatarUrl?: string | null
}

export type RecapContributions = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  goals?: number | null
  assists?: number | null
  total?: number | null
  avatarUrl?: string | null
}

export type RecapDuo = {
  scorerName?: string | null
  assisterName?: string | null
  teamName?: string | null
  goalsTogether?: number | null
  scorerAvatarUrl?: string | null
  assisterAvatarUrl?: string | null
}

export type RecapTimedGoal = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  matchId?: string | null
  homeTeamName?: string | null
  awayTeamName?: string | null
  homeTeamLogoUrl?: string | null
  awayTeamLogoUrl?: string | null
  homeScore?: number | null
  awayScore?: number | null
  gameTimeSeconds?: number | null
  period?: number | null
  avatarUrl?: string | null
}

export type RecapMatchHaul = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  matchId?: string | null
  homeTeamName?: string | null
  awayTeamName?: string | null
  homeScore?: number | null
  awayScore?: number | null
  goals?: number | null
  avatarUrl?: string | null
}

export type RecapTeamAttack = {
  teamId?: string | null
  teamName?: string | null
  goals?: number | null
  logoUrl?: string | null
}

export type RecapTeamDefense = {
  teamId?: string | null
  teamName?: string | null
  goalsAgainstAverage?: number | null
  cleanSheets?: number | null
  matches?: number | null
  logoUrl?: string | null
}

export type RecapWinStreak = {
  teamId?: string | null
  teamName?: string | null
  streak?: number | null
  logoUrl?: string | null
}

export type RecapMatchScore = {
  matchId?: string | null
  homeTeamName?: string | null
  awayTeamName?: string | null
  homeTeamLogoUrl?: string | null
  awayTeamLogoUrl?: string | null
  homeScore?: number | null
  awayScore?: number | null
  goals?: number | null
}

export type RecapBiggestWin = RecapMatchScore & {
  goalDifference?: number | null
  winnerTeamName?: string | null
}

export type RecapComeback = RecapMatchScore & {
  deficit?: number | null
  teamName?: string | null
  result?: string | null
}

export type RecapCleanSheets = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  cleanSheets?: number | null
  avatarUrl?: string | null
}

export type RecapTimeBucket = {
  fromMinute?: number | null
  toMinute?: number | null
  label?: string | null
  goals?: number | null
}

export type RecapGoalsByTime = {
  buckets?: RecapTimeBucket[] | null
  mostProductiveBucket?: RecapTimeBucket | null
  firstHalfGoals?: number | null
  secondHalfGoals?: number | null
  firstHalfShare?: number | null
  secondHalfShare?: number | null
  lastTwoMinutesGoals?: number | null
}

export type RecapHottestMatch = RecapMatchScore & {
  cards?: number | null
}

export type RecapCleanestTeam = {
  teamId?: string | null
  teamName?: string | null
  cardsPerMatch?: number | null
  matches?: number | null
  cards?: number | null
}

export type RecapCommonScore = {
  score?: string | null
  count?: number | null
}

export type RecapFunPlayer = {
  playerId?: string | null
  playerName: string
  teamName?: string | null
  avatarUrl?: string | null
}

export type RecapFunStats = {
  bestGoalsPerMatch?: (RecapFunPlayer & {
    goals?: number | null
    appearances?: number | null
    goalsPerMatch?: number | null
  }) | null
  hatTricks?: {
    total?: number | null
    leader?: (RecapFunPlayer & { count?: number | null }) | null
  } | null
  ironMan?: (RecapFunPlayer & { matches?: number | null }) | null
  fairPlayTeam?: {
    teamId?: string | null
    teamName: string
    logoUrl?: string | null
    cards?: number | null
    matches?: number | null
    cardsPerMatch?: number | null
  } | null
  hottestDay?: {
    date?: string | null
    goals?: number | null
    matches?: number | null
  } | null
}

export type RecapPersonal = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  appearances?: number | null
  goals?: number | null
  assists?: number | null
  bestMatch?: RecapMatchHaul | null
}

export type RecapPayload = {
  year?: number | null
  summary?: {
    matchesPlayed?: number | null
    goals?: number | null
    goalsPerMatch?: number | null
    teams?: number | null
    players?: number | null
    tournamentsCount?: number | null
  } | null
  attack?: {
    topScorers?: RecapScorer[] | null
    topAssister?: RecapAssister | null
    topGoalContributions?: RecapContributions | null
    topDuo?: RecapDuo | null
  } | null
  goalRecords?: {
    fastestGoal?: RecapTimedGoal | null
    latestGoal?: RecapTimedGoal | null
    bestSingleMatchPerformance?: RecapMatchHaul | null
  } | null
  goalsByTime?: RecapGoalsByTime | null
  teamRecords?: {
    bestAttack?: RecapTeamAttack | null
    bestDefense?: RecapTeamDefense | null
    longestWinStreak?: RecapWinStreak | null
  } | null
  matchRecords?: {
    highestScoringMatch?: RecapMatchScore | null
    biggestWin?: RecapBiggestWin | null
    biggestComeback?: RecapComeback | null
    mostCommonScore?: RecapCommonScore | null
  } | null
  goalkeepersAndSaves?: {
    mostCleanSheets?: RecapCleanSheets | null
  } | null
  discipline?: {
    totalYellowCards?: number | null
    totalRedCards?: number | null
    hottestMatch?: RecapHottestMatch | null
    cleanestTeam?: RecapCleanestTeam | null
  } | null
  funStats?: RecapFunStats | null
  personal?: RecapPersonal | null
}

export type RecapSlideId =
  | 'summary'
  | 'attack'
  | 'timing'
  | 'teams'
  | 'matches'
  | 'character'
  | 'personal'
  | 'final'

export type RecapSlide = {
  id: RecapSlideId
  title: string
}

function present(value: unknown): boolean {
  if (value == null) return false
  if (typeof value === 'number') return value !== 0 && Number.isFinite(value)
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).some(present)
  if (typeof value === 'string') return value.trim().length > 0
  return true
}

export function recapIsEmpty(payload: RecapPayload | null | undefined): boolean {
  if (!payload) return true
  return !present(payload.summary)
    && !present(payload.attack)
    && !present(payload.goalRecords)
    && !present(payload.goalsByTime)
    && !present(payload.teamRecords)
    && !present(payload.matchRecords)
    && !present(payload.goalkeepersAndSaves)
    && !present(payload.discipline)
    && !present(payload.funStats)
    && !present(payload.personal)
}

export function recapClutchGoals(payload?: RecapPayload | null): number | null {
  const n = recapFinite(payload?.goalsByTime?.lastTwoMinutesGoals)
  return n != null && n > 0 ? n : null
}

export function recapHottestDay(payload?: RecapPayload | null): RecapFunStats['hottestDay'] | null {
  const day = payload?.funStats?.hottestDay
  if (!day) return null
  if (!recapHotDay(day.date) && recapFinite(day.goals) == null && recapFinite(day.matches) == null) return null
  return day
}

export type RecapCharacterTileId = 'sniper' | 'hatTricks' | 'ironMan' | 'fairPlay'

export type RecapCharacterTile = {
  id: RecapCharacterTileId
  wide: boolean
}

export type RecapCharacterLayout = {
  hero: 'clutch' | 'hotDay' | null
  tiles: RecapCharacterTile[]
  hotBar: boolean
}

function recapHasSniper(row?: RecapFunStats['bestGoalsPerMatch']): boolean {
  return Boolean(row?.playerName?.trim())
}

function recapHasHatTricks(row?: RecapFunStats['hatTricks']): boolean {
  if (!row) return false
  return recapFinite(row.total) != null || Boolean(row.leader?.playerName?.trim())
}

function recapHasIronMan(row?: RecapFunStats['ironMan']): boolean {
  return Boolean(row?.playerName?.trim())
}

function recapHasFairPlay(row?: RecapFunStats['fairPlayTeam']): boolean {
  return Boolean(row?.teamName?.trim())
}

export function recapCharacterLayout(payload?: RecapPayload | null): RecapCharacterLayout {
  const clutch = recapClutchGoals(payload) != null
  const hot = recapHottestDay(payload) != null
  const hero: RecapCharacterLayout['hero'] = clutch ? 'clutch' : (hot ? 'hotDay' : null)
  const fun = payload?.funStats
  const tiles: RecapCharacterTile[] = []
  if (recapHasSniper(fun?.bestGoalsPerMatch)) tiles.push({ id: 'sniper', wide: false })
  if (recapHasHatTricks(fun?.hatTricks)) tiles.push({ id: 'hatTricks', wide: false })
  if (recapHasIronMan(fun?.ironMan)) tiles.push({ id: 'ironMan', wide: false })
  if (recapHasFairPlay(fun?.fairPlayTeam)) tiles.push({ id: 'fairPlay', wide: false })
  if (tiles.length % 2 === 1) tiles[tiles.length - 1].wide = true
  return { hero, tiles, hotBar: clutch && hot }
}

export function recapHasCharacter(payload: RecapPayload | null | undefined): boolean {
  if (!payload) return false
  if (recapClutchGoals(payload) != null) return true
  const fun = payload.funStats
  if (!fun) return false
  return recapHasSniper(fun.bestGoalsPerMatch)
    || recapHasHatTricks(fun.hatTricks)
    || recapHasIronMan(fun.ironMan)
    || recapHasFairPlay(fun.fairPlayTeam)
    || recapHottestDay(payload) != null
}

/** Builds the Wrapped v3 deck: seven dense slides plus an optional personal card. */
export function recapSlides(payload: RecapPayload | null | undefined): RecapSlide[] {
  if (!payload || recapIsEmpty(payload)) return []
  const slides: RecapSlide[] = []
  if (present(payload.summary)) slides.push({ id: 'summary', title: 'Цифры года' })
  if (present(payload.attack) || present(payload.goalRecords?.bestSingleMatchPerformance)) {
    slides.push({ id: 'attack', title: 'Герои атаки 2026' })
  }
  if (present(payload.goalsByTime) || present(payload.goalRecords?.fastestGoal) || present(payload.goalRecords?.latestGoal)) {
    slides.push({ id: 'timing', title: 'Когда летят голы' })
  }
  if (present(payload.teamRecords) || present(payload.goalkeepersAndSaves)) {
    slides.push({ id: 'teams', title: 'Команды и «Стена»' })
  }
  if (present(payload.matchRecords) || present(payload.discipline)) {
    slides.push({ id: 'matches', title: 'Матчи и эмоции 2026' })
  }
  if (recapHasCharacter(payload)) slides.push({ id: 'character', title: 'Валидол и характер 2026' })
  if (present(payload.personal)) slides.push({ id: 'personal', title: 'Твой 2026' })
  slides.push({ id: 'final', title: 'Удачи в 2027' })
  return slides
}

export function recapFinite(value?: number | null): number | null {
  if (value == null) return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

export function recapScore(home?: number | null, away?: number | null): string {
  const left = recapFinite(home)
  const right = recapFinite(away)
  if (left == null || right == null) return ''
  return `${left} : ${right}`
}

export function recapPrettyScore(score?: string | null): string {
  const raw = (score || '').trim()
  if (!raw) return ''
  return raw.replace(/\s*[:\-–]\s*/, ' : ')
}

const NBSP = '\u00A0'

/** Glue a value to its unit so the pair wraps as one piece. */
export function recapNb(value: string | number, unit: string | number): string {
  return `${value}${NBSP}${unit}`
}

export function recapStatBits(line: string): string[] {
  return line.split(' · ').map((bit) => bit.trim()).filter(Boolean)
}

export function recapCommonScoreLine(row?: RecapCommonScore | null): string {
  if (!row) return ''
  const score = recapPrettyScore(row.score)
  const count = recapFinite(row.count)
  if (!score || count == null || count <= 0) return ''
  return `${score} · ${recapNb(count, countLabel(count, 'раз', 'раза', 'раз'))}`
}

export function recapSameMatch(
  left?: { matchId?: string | null } | null,
  right?: { matchId?: string | null } | null,
): boolean {
  const a = (left?.matchId || '').trim()
  const b = (right?.matchId || '').trim()
  return a.length > 0 && a === b
}

export function recapNameParts(playerName?: string | null): { firstName: string; lastName: string } {
  const parts = (playerName || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return { firstName: '', lastName: '' }
  if (parts.length === 1) return { firstName: '', lastName: parts[0] }
  return { lastName: parts[0], firstName: parts.slice(1).join(' ') }
}

export function recapGoalsPerMatch(goals?: number | null, appearances?: number | null): string {
  const scored = recapFinite(goals)
  const apps = recapFinite(appearances)
  if (scored == null || apps == null || apps <= 0) return ''
  const rate = scored / apps
  if (!Number.isFinite(rate)) return ''
  return goalsPerMatchLabel(rate)
}

export function recapRateLabel(value?: number | null): string {
  const n = recapFinite(value)
  if (n == null) return ''
  return goalsPerMatchLabel(n)
}

export function recapScorerMeta(scorer?: RecapScorer | null): string {
  if (!scorer) return ''
  const parts: string[] = []
  const apps = recapFinite(scorer.appearances)
  if (apps != null && apps > 0) parts.push(recapNb(apps, countLabel(apps, 'игра', 'игры', 'игр')))
  const rate = recapGoalsPerMatch(scorer.goals, scorer.appearances)
  if (rate) parts.push(recapNb(rate, 'г/матч'))
  return parts.join(' · ')
}

export function recapTeamsLine(home?: string | null, away?: string | null): string {
  const left = (home || '').trim()
  const right = (away || '').trim()
  if (left && right) return `${left} — ${right}`
  return left || right
}

export function recapHotDay(date?: string | null): string {
  const parts = civilDateParts(date)
  if (!parts) return ''
  const month = SHORT_MONTHS[parts.month - 1]
  if (!month) return ''
  return recapNb(parts.day, month)
}

export function recapFairPlayLine(team?: RecapFunStats['fairPlayTeam']): string {
  if (!team) return ''
  const cards = recapFinite(team.cards)
  const matches = recapFinite(team.matches)
  const parts: string[] = []
  if (cards != null && matches != null) {
    parts.push(`${recapNb(cards, countLabel(cards, 'карточка', 'карточки', 'карточек'))} за ${recapNb(matches, countLabel(matches, 'матч', 'матча', 'матчей'))}`)
  } else if (cards != null) {
    parts.push(recapNb(cards, countLabel(cards, 'карточка', 'карточки', 'карточек')))
  }
  const rate = recapRateLabel(team.cardsPerMatch)
  if (rate) parts.push(recapNb(rate, recapNb('за', 'матч')))
  return parts.join(' · ')
}

export function ruPlural(count: number, one: string, few: string, many: string): string {
  return countLabel(count, one, few, many)
}

export function recapClutchCaption(goals?: number | null): string {
  const n = recapFinite(goals)
  if (n == null) return ''
  return `${ruPlural(n, 'гол', 'гола', 'голов')} в последние ${recapNb(2, 'минуты')}`
}

export function recapSniperCaption(): string {
  return recapNb('гола за', 'матч')
}

export function recapSniperMeta(row?: RecapFunStats['bestGoalsPerMatch']): string {
  if (!row) return ''
  const parts: string[] = []
  const team = (row.teamName || '').trim()
  if (team) parts.push(team)
  const goals = recapFinite(row.goals)
  const apps = recapFinite(row.appearances)
  if (goals != null && apps != null && apps > 0) {
    parts.push(`${recapNb(goals, ruPlural(goals, 'гол', 'гола', 'голов'))} за ${recapNb(apps, ruPlural(apps, 'игра', 'игры', 'игр'))}`)
  } else if (apps != null && apps > 0) {
    parts.push(recapNb(apps, ruPlural(apps, 'игра', 'игры', 'игр')))
  }
  return parts.join(' · ')
}

export function recapSniperValue(row?: RecapFunStats['bestGoalsPerMatch']): string {
  if (!row) return ''
  return recapRateLabel(row.goalsPerMatch) || recapGoalsPerMatch(row.goals, row.appearances)
}

function recapHatTricksLeaderCount(row?: RecapFunStats['hatTricks']): number | null {
  if (!row?.leader?.playerName?.trim()) return null
  return recapFinite(row.leader.count)
}

export function recapHatTricksValue(row?: RecapFunStats['hatTricks']): string {
  const leader = recapHatTricksLeaderCount(row)
  if (leader != null) return String(Math.trunc(leader))
  const total = recapFinite(row?.total)
  return total != null ? String(Math.trunc(total)) : ''
}

export function recapHatTricksCaption(row?: RecapFunStats['hatTricks']): string {
  const leader = recapHatTricksLeaderCount(row)
  if (leader != null) return ruPlural(leader, 'хет-трик', 'хет-трика', 'хет-триков')
  const total = recapFinite(row?.total)
  if (total == null) return ''
  return `${ruPlural(total, 'хет-трик', 'хет-трика', 'хет-триков')} ${recapNb('за', 'сезон')}`
}

export function recapHatTricksTag(row?: RecapFunStats['hatTricks']): string {
  const total = recapFinite(row?.total)
  if (recapHatTricksLeaderCount(row) != null && total != null) {
    return `🎯 Хет-трики года · ${recapNb('всего', Math.trunc(total))}`
  }
  return '🎯 Хет-трики года'
}

export function recapIronManCaption(matches?: number | null): string {
  const n = recapFinite(matches)
  if (n == null) return ''
  return ruPlural(n, 'матч', 'матча', 'матчей')
}

export function recapFairPlaySub(team?: RecapFunStats['fairPlayTeam']): string {
  const matches = recapFinite(team?.matches)
  if (matches == null) return ''
  return recapNb('за', recapNb(matches, ruPlural(matches, 'матч', 'матча', 'матчей')))
}

export function recapFairPlayValue(team?: RecapFunStats['fairPlayTeam']): string {
  const cards = recapFinite(team?.cards)
  return cards != null ? String(Math.trunc(cards)) : ''
}

export function recapFairPlayCaption(team?: RecapFunStats['fairPlayTeam']): string {
  const cards = recapFinite(team?.cards)
  if (cards == null) return ''
  return ruPlural(cards, 'карточка', 'карточки', 'карточек')
}

export function recapHotDayLine(day?: RecapFunStats['hottestDay']): string {
  if (!day) return ''
  const parts: string[] = []
  const date = recapHotDay(day.date)
  if (date) parts.push(date)
  const matches = recapFinite(day.matches)
  if (matches != null) parts.push(recapNb(matches, ruPlural(matches, 'матч', 'матча', 'матчей')))
  return parts.join(' · ')
}

export function recapHotDayCaption(goals?: number | null): string {
  const n = recapFinite(goals)
  if (n == null) return ''
  return `${ruPlural(n, 'гол', 'гола', 'голов')} ${recapNb('за', 'день')}`
}

export function gameMinute(seconds?: number | null): string {
  const n = recapFinite(seconds)
  if (n == null || n <= 0) return ''
  const whole = Math.floor(n)
  const minutes = Math.floor(whole / 60)
  const rest = whole % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

/** Genitive after «с»: 1 мяча, 2 мячей, 11 мячей, 21 мяча. */
export function comebackBallWord(deficit?: number | null): string {
  const n = Math.abs(Math.trunc(recapFinite(deficit) || 0))
  return n % 10 === 1 && n % 100 !== 11 ? 'мяча' : 'мячей'
}
