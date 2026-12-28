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
}

export type RecapContributions = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  goals?: number | null
  assists?: number | null
  total?: number | null
}

export type RecapDuo = {
  scorerName?: string | null
  assisterName?: string | null
  teamName?: string | null
  goalsTogether?: number | null
}

export type RecapTimedGoal = {
  playerId?: string | null
  playerName?: string | null
  teamName?: string | null
  matchId?: string | null
  homeTeamName?: string | null
  awayTeamName?: string | null
  homeScore?: number | null
  awayScore?: number | null
  gameTimeSeconds?: number | null
  period?: number | null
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
}

export type RecapTeamAttack = {
  teamId?: string | null
  teamName?: string | null
  goals?: number | null
}

export type RecapTeamDefense = {
  teamId?: string | null
  teamName?: string | null
  goalsAgainstAverage?: number | null
  cleanSheets?: number | null
  matches?: number | null
}

export type RecapWinStreak = {
  teamId?: string | null
  teamName?: string | null
  streak?: number | null
}

export type RecapMatchScore = {
  matchId?: string | null
  homeTeamName?: string | null
  awayTeamName?: string | null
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
  personal?: RecapPersonal | null
}

export type RecapSlideId =
  | 'summary'
  | 'attack'
  | 'records'
  | 'timing'
  | 'teams'
  | 'matches'
  | 'keepers'
  | 'discipline'
  | 'personal'
  | 'final'

export type RecapSlide = {
  id: RecapSlideId
  title: string
}

function present(value: unknown): boolean {
  if (value == null) return false
  if (typeof value === 'number') return value !== 0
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
    && !present(payload.personal)
}

/** Builds the story deck and drops every slide whose API block is empty. */
export function recapSlides(payload: RecapPayload | null | undefined): RecapSlide[] {
  if (!payload || recapIsEmpty(payload)) return []
  const slides: RecapSlide[] = []
  if (present(payload.summary)) slides.push({ id: 'summary', title: 'Цифры года' })
  if (present(payload.attack)) slides.push({ id: 'attack', title: 'Герои атаки' })
  if (present(payload.goalRecords?.bestSingleMatchPerformance)) slides.push({ id: 'records', title: 'Рекорды' })
  if (present(payload.goalsByTime)) slides.push({ id: 'timing', title: 'Когда забивают в Лиге ИТМО' })
  if (present(payload.teamRecords)) slides.push({ id: 'teams', title: 'Команды года' })
  if (present(payload.matchRecords)) slides.push({ id: 'matches', title: 'Матчи года' })
  if (present(payload.goalkeepersAndSaves)) slides.push({ id: 'keepers', title: 'Вратари' })
  if (present(payload.discipline)) slides.push({ id: 'discipline', title: 'Дисциплина' })
  if (present(payload.personal)) slides.push({ id: 'personal', title: 'Твой 2026' })
  slides.push({ id: 'final', title: 'Итоги 2026' })
  return slides
}

export function gameMinute(seconds?: number | null): string {
  if (seconds == null || seconds <= 0) return ''
  const whole = Math.floor(seconds)
  const minutes = Math.floor(whole / 60)
  const rest = whole % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

/** Genitive after «с»: 1 мяча, 2 мячей, 11 мячей, 21 мяча. */
export function comebackBallWord(deficit?: number | null): string {
  const n = Math.abs(Math.trunc(deficit || 0))
  return n % 10 === 1 && n % 100 !== 11 ? 'мяча' : 'мячей'
}
