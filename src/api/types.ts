/** Wire types for the Golemetry prediction API. */

export type Outcome = 'HOME_WIN' | 'AWAY_WIN' | 'DRAW'
export type BetOutcome = 'WON' | 'LOST' | 'PENDING' | 'VOID'

export interface SuggestedBet {
  type: string
  odds: number
  confidence?: number
  source?: string
  fairProbability?: number | null
}

export interface AiRisk {
  label?: string
  level?: number
  score?: number
}

export interface AiRecommendedBet {
  type: string
  odds: number
  probability: number
  rationale?: string
  risk?: AiRisk
  fairProbability?: number | null
}

export interface NewsImpact {
  impact?: number
  summary?: string
  source?: string
  confidence?: number
}

export interface Prediction {
  matchId: string
  date: string
  matchDate?: string
  datetime?: string | null
  league: string
  leagueId?: number | null
  country?: string | null
  countryCode?: string | null
  venue?: string | null

  homeTeam: string
  homeTeamId?: number | null
  awayTeam: string
  awayTeamId?: number | null

  prediction?: string | null
  confidence?: number | null
  homeWinProbability?: number | null
  drawProbability?: number | null
  awayWinProbability?: number | null
  over25Probability?: number | null
  under25Probability?: number | null
  bttsYesProbability?: number | null
  bttsNoProbability?: number | null
  cornersOver85Probability?: number | null
  cornersOver95Probability?: number | null
  cornersOver105Probability?: number | null

  suggestedBets?: SuggestedBet[] | null
  aiRecommendedBets?: AiRecommendedBet[] | null
  marketOdds?: Record<string, number> | null
  oddsSource?: string | null
  model?: string | null
  status?: string | null
  matchStatus?: string | null
  matchStatusLong?: string | null
  matchState?: string | null
  generatedAt?: number | null
  ttl?: number | null
  pickCreatedAt?: number | null
  backfilled?: boolean

  actualOutcome?: string | null
  homeScore?: number | null
  awayScore?: number | null
  homeGoals?: number | null
  awayGoals?: number | null
  expectedGoalsHome?: number | null
  expectedGoalsAway?: number | null
  isCorrect?: boolean | null

  analysis?: string | null
  aiSource?: string | null
  newsImpact?: NewsImpact | null
}

export interface PredictionsResponse {
  success: boolean
  predictions: Prediction[]
  count?: number
  date?: string
  league?: string
}

export interface LeagueSimple {
  leagueId: number
  league: string
}

export interface LeaguesResponse {
  success: boolean
  leagues: LeagueSimple[]
  count?: number
  date?: string
}

export interface TeamMetadata {
  entityId: string
  entityType: 'team'
  id: number
  name: string
  logoBase64?: string
}

export interface LeagueMetadata {
  entityId: string
  entityType: 'league'
  id: number
  name: string
  country?: string
  logoBase64?: string
}

export interface CountryMetadata {
  entityId: string
  entityType: 'country'
  code: string
  name: string
  flagBase64?: string
}

export type EntityMetadata = TeamMetadata | LeagueMetadata | CountryMetadata

export interface MetadataResponse {
  success: boolean
  metadata: EntityMetadata | EntityMetadata[] | null
  count?: number
}

export type RobotOutcome = 'WON' | 'LOST' | 'PENDING' | 'VOID'

export interface BotStrategyBet {
  odds: number
  outcome: RobotOutcome
  matchId?: string | null
  homeTeam?: string | null
  awayTeam?: string | null
  league?: string | null
  market?: string | null
}

export interface BotStrategy {
  stakePct?: number
  days: Record<string, BotStrategyBet[]>
}

export interface BotLedgerResponse {
  success: boolean
  generatedAt?: string
  start?: string
  end?: string
  strategy?: BotStrategy
}
