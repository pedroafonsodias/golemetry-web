import type { BetOutcome, Prediction } from '@/api/types'
import { finalScore, isVoid, matchStateOf } from './model'

export interface AiBetRow {
  prediction: Prediction
  type: string
  odds: number
  probability: number
  modelProbability?: number
  fairProbability?: number | null
  probabilitySource?: 'market' | 'model'
  oddsSource?: 'market' | 'model'
  marketPriced?: boolean
  rationale?: string
  riskLabel?: string
  riskScore: number
}

export interface AiComboRow {
  name: string
  odds: number
  probability: number
  legs: AiBetRow[]
}

export type AiSort = 'ODDS_DESC' | 'ODDS_ASC' | 'DATE_DESC' | 'DATE_ASC'
export type MarketGroup = 'ALL' | 'OUTCOME' | 'OU' | 'BTTS'

export const CUSTOM_COMBO_MIN_LEGS = 2
export const CUSTOM_COMBO_MAX_LEGS = 10

export function marketGroup(type: string): MarketGroup {
  switch (type.toUpperCase()) {
    case 'HOME_WIN':
    case 'DRAW':
    case 'AWAY_WIN':
      return 'OUTCOME'
    case 'OVER_2.5':
    case 'UNDER_2.5':
      return 'OU'
    case 'BTTS_YES':
    case 'BTTS_NO':
      return 'BTTS'
    default:
      return 'ALL'
  }
}

export function marketLabelKey(type: string): string {
  switch (type.toUpperCase()) {
    case 'HOME_WIN':
      return 'markets.home'
    case 'DRAW':
      return 'markets.draw'
    case 'AWAY_WIN':
      return 'markets.away'
    case 'OVER_2.5':
      return 'markets.over25'
    case 'UNDER_2.5':
      return 'markets.under25'
    case 'BTTS_YES':
      return 'markets.bttsYes'
    case 'BTTS_NO':
      return 'markets.bttsNo'
    default:
      return 'markets.other'
  }
}

export function marketShort(type: string): string {
  switch (type.toUpperCase()) {
    case 'HOME_WIN':
      return '1'
    case 'DRAW':
      return 'X'
    case 'AWAY_WIN':
      return '2'
    case 'OVER_2.5':
      return 'O2.5'
    case 'UNDER_2.5':
      return 'U2.5'
    case 'BTTS_YES':
      return 'BTTS'
    case 'BTTS_NO':
      return 'BTTS No'
    default:
      return type
  }
}

export function buildSingles(
  predictions: Prediction[],
  options: { risk?: number; market?: MarketGroup; query?: string } = {},
): AiBetRow[] {
  const risk = options.risk ?? 3
  const market = options.market ?? 'ALL'
  const query = options.query?.trim().toLowerCase() ?? ''
  const rows: AiBetRow[] = []

  const marketSources = new Set(['best', 'football-data.co.uk'])
  for (const p of predictions) {
    if (query) {
      const haystack = `${p.homeTeam} ${p.awayTeam} ${p.league} ${p.country ?? ''}`.toLowerCase()
      if (!haystack.includes(query)) continue
    }
    const suggestedByType = new Map<string, { source?: string; fairProbability?: number | null }>()
    for (const s of p.suggestedBets ?? []) {
      const key = s.type?.trim().toUpperCase()
      if (key && !suggestedByType.has(key)) suggestedByType.set(key, s)
    }
    for (const bet of p.aiRecommendedBets ?? []) {
      if (!bet.type || !bet.odds || bet.odds <= 1) continue
      const score = bet.risk?.score ?? 3
      if (score !== risk) continue
      if (market !== 'ALL' && marketGroup(bet.type) !== market) continue
      const suggested = suggestedByType.get(bet.type.trim().toUpperCase())
      const fair = Number(bet.fairProbability ?? suggested?.fairProbability ?? 0)
      const fairProbability = Number.isFinite(fair) && fair > 0 && fair <= 1.001 ? fair : null
      const source = String(suggested?.source ?? '').trim().toLowerCase()
      const modelProbability = Number(bet.probability)
      const probability = fairProbability ?? modelProbability
      const marketPriced = fairProbability != null || marketSources.has(source)
      rows.push({
        prediction: p,
        type: bet.type,
        odds: bet.odds,
        probability,
        modelProbability,
        fairProbability,
        probabilitySource: fairProbability != null ? 'market' : 'model',
        oddsSource: marketPriced ? 'market' : 'model',
        marketPriced,
        rationale: bet.rationale,
        riskLabel: bet.risk?.label,
        riskScore: score,
      })
    }
  }

  return rows.sort((a, b) => b.probability - a.probability)
}

export function buildCombos(singles: AiBetRow[], foldNames: Record<number, string> = {}): AiComboRow[] {
  const legs: AiBetRow[] = []
  const seen = new Set<string>()
  for (const row of singles) {
    const key = row.prediction.matchId
    if (seen.has(key)) continue
    seen.add(key)
    legs.push(row)
    if (legs.length >= 4) break
  }
  if (legs.length < 2) return []

  const combos: AiComboRow[] = []
  for (let size = 2; size <= legs.length; size++) {
    const picked = legs.slice(0, size)
    combos.push({
      name: foldNames[size] ?? `${size}-fold`,
      odds: picked.reduce((total, leg) => total * leg.odds, 1),
      probability: picked.reduce((total, leg) => total * leg.probability, 1),
      legs: picked,
    })
  }
  return combos
}

export function settleBet(prediction: Prediction, type?: string | null): BetOutcome {
  const market = type?.trim().toUpperCase()
  if (!market) return 'PENDING'
  const score = finalScore(prediction)
  const rawOutcome = prediction.actualOutcome?.trim().toUpperCase()
  const outcome = rawOutcome && rawOutcome !== 'NONE' ? rawOutcome : undefined

  if (isVoid(prediction)) return 'VOID'
  const state = matchStateOf(prediction)
  if (state === 'suspended' || state === 'scheduled' || state === 'live') return 'PENDING'
  if (state === 'unknown' && (prediction.matchState?.trim() || prediction.matchStatus?.trim())) {
    return 'PENDING'
  }

  if (state === 'awarded') {
    if (!outcome) return 'PENDING'
    if (market === 'HOME_WIN' || market === 'AWAY_WIN' || market === 'DRAW') {
      return outcome === market ? 'WON' : 'LOST'
    }
    if (['OVER_2.5', 'UNDER_2.5', 'BTTS_YES', 'BTTS_NO'].includes(market)) return 'VOID'
    return 'PENDING'
  }

  const won = (() => {
    switch (market) {
      case 'HOME_WIN':
        if (score) return score[0] > score[1]
        if (outcome) return outcome === 'HOME_WIN'
        return null
      case 'AWAY_WIN':
        if (score) return score[1] > score[0]
        if (outcome) return outcome === 'AWAY_WIN'
        return null
      case 'DRAW':
        if (score) return score[0] === score[1]
        if (outcome) return outcome === 'DRAW'
        return null
      case 'OVER_2.5':
        return score ? score[0] + score[1] >= 3 : null
      case 'UNDER_2.5':
        return score ? score[0] + score[1] <= 2 : null
      case 'BTTS_YES':
        return score ? score[0] > 0 && score[1] > 0 : null
      case 'BTTS_NO':
        return score ? score[0] === 0 || score[1] === 0 : null
      default:
        return null
    }
  })()

  if (won === null) return 'PENDING'
  return won ? 'WON' : 'LOST'
}

export function comboOutcome(combo: AiComboRow): BetOutcome {
  const outcomes = combo.legs.map((leg) => settleBet(leg.prediction, leg.type))
  if (outcomes.some((o) => o === 'LOST')) return 'LOST'
  if (outcomes.some((o) => o === 'PENDING')) return 'PENDING'
  if (outcomes.some((o) => o === 'WON')) return 'WON'
  return 'VOID'
}

export function customComboOdds(legs: AiBetRow[]): number | null {
  if (legs.length < CUSTOM_COMBO_MIN_LEGS || legs.length > CUSTOM_COMBO_MAX_LEGS) return null
  let total = 1
  for (const leg of legs) {
    if (!leg.odds || leg.odds <= 1) return null
    total *= leg.odds
  }
  return total
}

export function customComboProbability(legs: AiBetRow[]): number | null {
  if (legs.length < CUSTOM_COMBO_MIN_LEGS || legs.length > CUSTOM_COMBO_MAX_LEGS) return null
  let total = 1
  for (const leg of legs) {
    if (leg.probability == null) return null
    total *= leg.probability
  }
  return total
}

export function customComboEdge(odds: number | null, probability: number | null): number | null {
  if (odds == null || probability == null || odds <= 1) return null
  return probability - 1 / odds
}

export function legKey(row: AiBetRow): string {
  return `${row.prediction.matchId}|${row.type}`
}

export function toggleLeg(selected: string[], key: string): string[] {
  if (selected.includes(key)) return selected.filter((item) => item !== key)
  const matchId = key.split('|')[0]
  const kept = selected.filter((item) => item.split('|')[0] !== matchId)
  if (kept.length >= CUSTOM_COMBO_MAX_LEGS) return selected
  return [...kept, key]
}

export function sortSingles(rows: AiBetRow[], sort: AiSort): AiBetRow[] {
  const copy = [...rows]
  const kickoff = (row: AiBetRow) => row.prediction.datetime || row.prediction.date
  switch (sort) {
    case 'ODDS_DESC':
      return copy.sort((a, b) => b.odds - a.odds || b.probability - a.probability)
    case 'ODDS_ASC':
      return copy.sort((a, b) => a.odds - b.odds || b.probability - a.probability)
    case 'DATE_DESC':
      return copy.sort((a, b) => kickoff(b).localeCompare(kickoff(a)) || b.odds - a.odds)
    case 'DATE_ASC':
      return copy.sort((a, b) => kickoff(a).localeCompare(kickoff(b)) || b.odds - a.odds)
  }
}

export function sortCombos(combos: AiComboRow[], sort: AiSort): AiComboRow[] {
  const copy = [...combos]
  const kickoff = (combo: AiComboRow) =>
    combo.legs.map((leg) => leg.prediction.datetime || leg.prediction.date).sort()[0] ?? ''
  switch (sort) {
    case 'ODDS_DESC':
      return copy.sort((a, b) => b.odds - a.odds)
    case 'ODDS_ASC':
      return copy.sort((a, b) => a.odds - b.odds)
    case 'DATE_DESC':
      return copy.sort((a, b) => kickoff(b).localeCompare(kickoff(a)) || b.odds - a.odds)
    case 'DATE_ASC':
      return copy.sort((a, b) => kickoff(a).localeCompare(kickoff(b)) || b.odds - a.odds)
  }
}

export function betAccuracy(rows: AiBetRow[]): { won: number; settled: number; percent: number | null } {
  let won = 0
  let settled = 0
  for (const row of rows) {
    const outcome = settleBet(row.prediction, row.type)
    if (outcome === 'WON') {
      won++
      settled++
    } else if (outcome === 'LOST') {
      settled++
    }
  }
  return { won, settled, percent: settled ? Math.round((won * 100) / settled) : null }
}

export function comboAccuracy(combos: AiComboRow[]): { won: number; settled: number; percent: number | null } {
  let won = 0
  let settled = 0
  for (const combo of combos) {
    const outcome = comboOutcome(combo)
    if (outcome === 'WON') {
      won++
      settled++
    } else if (outcome === 'LOST') {
      settled++
    }
  }
  return { won, settled, percent: settled ? Math.round((won * 100) / settled) : null }
}

/** Safest ticket that reaches a target price, or a fixed fold. */
export function buildTargetCombo(
  pool: AiBetRow[],
  options: { targetOdds?: number | null; legs?: number | null } = {},
): AiBetRow[] {
  const sorted = [...pool]
    .filter((row) => row.odds > 1 && row.probability > 0)
    .sort((a, b) => b.probability - a.probability)
  const unique: AiBetRow[] = []
  const seen = new Set<string>()
  for (const row of sorted) {
    const mid = row.prediction.matchId
    if (!mid || seen.has(mid)) continue
    seen.add(mid)
    unique.push(row)
  }
  const target = options.targetOdds && options.targetOdds > 1 ? options.targetOdds : null
  if (!target) {
    const legs = options.legs ?? 3
    if (legs < CUSTOM_COMBO_MIN_LEGS || legs > CUSTOM_COMBO_MAX_LEGS) return []
    return unique.slice(0, legs).length === legs ? unique.slice(0, legs) : []
  }

  const score = (odds: number, probability: number): number => {
    const diff = Math.abs(Math.log(odds / target))
    if (odds >= target * 0.9 && odds <= target * 1.15) return 10 + probability
    if (odds >= target * 0.85 && odds <= target * 1.6) return probability
    return -100 - diff
  }
  let best: AiBetRow[] = []
  let bestScore = -1e18
  let bestDiff = Number.POSITIVE_INFINITY
  const consider = (picked: AiBetRow[], odds: number, probability: number) => {
    if (picked.length < CUSTOM_COMBO_MIN_LEGS) return
    const s = score(odds, probability)
    const diff = Math.abs(Math.log(odds / target))
    if (s > bestScore || (s === bestScore && diff < bestDiff)) {
      best = picked
      bestScore = s
      bestDiff = diff
    }
  }

  // Best probability pair in the target band (exhaustive; candidate pool is
  // small per day).
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      const odds = unique[i].odds * unique[j].odds
      consider([unique[i], unique[j]], odds, unique[i].probability * unique[j].probability)
    }
  }
  // Greedy high-probability prefixes, then trim legs while still near target.
  const maxLegs = Math.min(6, unique.length)
  for (let n = 2; n <= maxLegs; n++) {
    const picked = unique.slice(0, n)
    let odds = picked.reduce((total, leg) => total * leg.odds, 1)
    let guard = 0
    while (picked.length > CUSTOM_COMBO_MIN_LEGS && guard++ < 12) {
      let removeAt = -1
      let bestRemaining = -1e18
      let bestProbability = -1e18
      for (let i = 0; i < picked.length; i++) {
        const remaining = picked.filter((_, idx) => idx !== i)
        const remainingOdds = remaining.reduce((total, leg) => total * leg.odds, 1)
        const remainingProbability = remaining.reduce((total, leg) => total * leg.probability, 1)
        if (remainingOdds >= target * 0.9 && (remainingProbability > bestProbability || (remainingProbability === bestProbability && remainingOdds > bestRemaining))) {
          removeAt = i
          bestRemaining = remainingOdds
          bestProbability = remainingProbability
        }
      }
      if (removeAt < 0) break
      picked.splice(removeAt, 1)
      odds = picked.reduce((total, leg) => total * leg.odds, 1)
    }
    const probability = picked.reduce((total, leg) => total * leg.probability, 1)
    consider(picked, odds, probability)
  }
  return best
}
