import type { Prediction } from '@/api/types'

/** Same public confidence floor the API uses for served picks. */
export const MIN_PUBLIC_CONFIDENCE = 0.5

/** Rows below the floor are fixtures, not picks: shown as "No prediction". */
export function hasPublicPrediction(p: Prediction): boolean {
  return (p.confidence ?? 0) >= MIN_PUBLIC_CONFIDENCE && !!p.prediction?.trim()
}

const FINISHED_STATUSES = new Set([
  'FT',
  'AET',
  'PEN',
  'FINISHED',
  'MATCH FINISHED',
  'AFTER EXTRA TIME',
  'AFTER PENALTIES',
  'AWARDED',
])

const LIVE_STATUSES = new Set([
  '1H',
  '2H',
  'HT',
  'ET',
  'BT',
  'P',
  'PEN_LIVE',
  'LIVE',
  'IN_PLAY',
  'IN-PLAY',
  'SUSP',
  'INT',
])

const VOID_STATUSES = new Set([
  'PST',
  'POSTP',
  'POSTPONED',
  'CANC',
  'CANCELLED',
  'CANCELED',
  'ABD',
  'ABANDONED',
])

function statusCode(p: Prediction): string | null {
  const value = p.matchStatus?.trim().toUpperCase()
  return value ? value : null
}

function hasResult(p: Prediction): boolean {
  const value = p.actualOutcome?.trim()
  return !!value && value.toUpperCase() !== 'NONE'
}

function kickoffInThePast(p: Prediction, extraHours: number): boolean {
  if (p.datetime) {
    const kickoff = Date.parse(p.datetime)
    if (!Number.isNaN(kickoff)) {
      return kickoff + extraHours * 3_600_000 < Date.now()
    }
  }
  const day = new Date(`${p.date}T00:00:00`)
  if (Number.isNaN(day.getTime())) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return day.getTime() < today.getTime()
}

export function hasFinished(p: Prediction): boolean {
  if (hasResult(p)) return true
  const status = statusCode(p)
  if (!status) return kickoffInThePast(p, 3)
  return FINISHED_STATUSES.has(status)
}

export function hasStarted(p: Prediction): boolean {
  if (hasResult(p)) return true
  const status = statusCode(p)
  if (!status) return kickoffInThePast(p, 0)
  return FINISHED_STATUSES.has(status) || LIVE_STATUSES.has(status)
}

export function isVoid(p: Prediction): boolean {
  const status = statusCode(p)
  return !!status && VOID_STATUSES.has(status)
}

export function finalScore(p: Prediction): [number, number] | null {
  if (!hasFinished(p)) return null
  const home = p.homeGoals ?? p.homeScore
  const away = p.awayGoals ?? p.awayScore
  return home != null && away != null ? [home, away] : null
}

function inferOutcome(p: Prediction): string | null {
  const score = finalScore(p)
  if (!score) return null
  if (score[0] > score[1]) return 'HOME_WIN'
  if (score[0] < score[1]) return 'AWAY_WIN'
  return 'DRAW'
}

export function isPredictionCorrect(p: Prediction): boolean | null {
  const predicted = p.prediction?.trim()
  if (!predicted) return null
  if (hasResult(p)) {
    return predicted.toUpperCase() === p.actualOutcome!.trim().toUpperCase()
  }
  if (!hasFinished(p)) return null
  const inferred = inferOutcome(p)
  return inferred ? predicted.toUpperCase() === inferred : null
}

export function scoreOrXg(p: Prediction): string {
  if (p.homeGoals != null && p.awayGoals != null) return `${p.homeGoals} - ${p.awayGoals}`
  if (p.homeScore != null && p.awayScore != null) return `${p.homeScore} - ${p.awayScore}`
  if (p.expectedGoalsHome != null && p.expectedGoalsAway != null) {
    return `${p.expectedGoalsHome.toFixed(1)} - ${p.expectedGoalsAway.toFixed(1)}`
  }
  return 'vs'
}

export function kickoffTime(p: Prediction): string {
  if (!p.datetime) return 'TBD'
  const time = p.datetime.slice(11, 16)
  return time || 'TBD'
}

export interface AccuracyStats {
  correct: number
  settled: number
  percent: number | null
}

export function accuracyOf(
  predictions: Prediction[],
  minConfidence = 0,
): AccuracyStats {
  let correct = 0
  let settled = 0
  for (const p of predictions) {
    if ((p.confidence ?? 0) < minConfidence) continue
    const result = isPredictionCorrect(p)
    if (result === true) {
      correct++
      settled++
    } else if (result === false) {
      settled++
    }
  }
  return {
    correct,
    settled,
    percent: settled > 0 ? Math.round((correct * 100) / settled) : null,
  }
}

export function top5AccuracyOf(predictions: Prediction[]): AccuracyStats {
  const settled = predictions
    .filter((p) => isPredictionCorrect(p) !== null)
    .sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))
    .slice(0, 5)
  return accuracyOf(settled)
}

export interface Top5Record {
  won: number
  settled: number
  days: number
  percent: number | null
}

export function top5Record(history: Record<string, Prediction[]>): Top5Record {
  let won = 0
  let settled = 0
  let days = 0
  for (const picks of Object.values(history)) {
    let daySettled = false
    for (const p of picks) {
      const result = isPredictionCorrect(p)
      if (result === true) {
        won++
        settled++
        daySettled = true
      } else if (result === false) {
        settled++
        daySettled = true
      }
    }
    if (daySettled) days++
  }
  return {
    won,
    settled,
    days,
    percent: settled > 0 ? Math.round((won * 100) / settled) : null,
  }
}

export function marketOdds(p: Prediction, type: string): number | null {
  const fromBets = p.suggestedBets?.find((bet) => bet.type === type)?.odds
  if (fromBets && fromBets > 1) return fromBets
  const fromMarket = p.marketOdds?.[type]
  if (fromMarket && fromMarket > 1) return fromMarket
  const probability = probabilityFor(p, type)
  return probability && probability > 0 ? 1 / probability : null
}

export function probabilityFor(p: Prediction, type: string): number | null {
  switch (type) {
    case 'HOME_WIN':
      return p.homeWinProbability ?? null
    case 'DRAW':
      return p.drawProbability ?? null
    case 'AWAY_WIN':
      return p.awayWinProbability ?? null
    case 'OVER_2.5':
      return p.over25Probability ?? null
    case 'UNDER_2.5':
      return p.under25Probability ?? null
    case 'BTTS_YES':
      return p.bttsYesProbability ?? null
    case 'BTTS_NO':
      return p.bttsNoProbability ?? null
    default:
      return null
  }
}

export function predictionLabel(p: Prediction): '1' | 'X' | '2' | null {
  switch (p.prediction?.toUpperCase()) {
    case 'HOME_WIN':
      return '1'
    case 'DRAW':
      return 'X'
    case 'AWAY_WIN':
      return '2'
    default:
      return null
  }
}

export function outcomeLabel(outcome?: string | null): '1' | 'X' | '2' | null {
  switch (outcome?.toUpperCase()) {
    case 'HOME_WIN':
      return '1'
    case 'DRAW':
      return 'X'
    case 'AWAY_WIN':
      return '2'
    default:
      return null
  }
}
