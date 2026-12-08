import type { BetOutcome, Prediction } from '@/api/types'
import {
  buildCombos,
  buildSingles,
  buildTargetCombo,
  comboOutcome,
  settleBet,
  type AiBetRow,
  type MarketGroup,
} from './ai'
import { marketOdds } from './model'

export interface PlacedBetLeg {
  matchId: string
  type: string
  odds: number
  label: string
}

export interface PlacedBet {
  id: string
  date: string
  odds: number
  stake: number
  type: string
  matchId: string
  homeTeam: string
  awayTeam: string
  league: string
  placedAt: number
  resultOverride?: 'WON' | 'LOST' | 'VOID' | null
  customLabel?: string | null
  legs: PlacedBetLeg[]
}

export interface BankrollRow {
  date: string
  label: string
  type: string
  odds: number
  stake: number
  outcome: BetOutcome
}

export interface BankrollSummary {
  profit: number
  balance: number
  pendingStake: number
  available: number
  turnover: number
  won: number
  lost: number
  pending: number
  void: number
  settled: number
  winRate: number | null
  roi: number | null
}

export function betProfit(stake: number, odds: number, outcome: BetOutcome): number {
  if (outcome === 'WON') return stake * (odds - 1)
  if (outcome === 'LOST') return -stake
  return 0
}

export function placedBetLabel(bet: PlacedBet): string {
  if (bet.customLabel?.trim()) return bet.customLabel.trim()
  return [bet.homeTeam, bet.awayTeam].filter(Boolean).join(' v ') || bet.league || bet.type
}

export function placedBetOutcome(
  bet: PlacedBet,
  predictions: Map<string, Prediction>,
): BetOutcome {
  if (bet.resultOverride) return bet.resultOverride
  if (bet.legs.length) {
    const outcomes = bet.legs.map((leg) => {
      const prediction = predictions.get(leg.matchId)
      return prediction ? settleBet(prediction, leg.type) : 'PENDING'
    })
    if (outcomes.includes('LOST')) return 'LOST'
    if (outcomes.includes('PENDING')) return 'PENDING'
    if (outcomes.includes('WON')) return 'WON'
    return 'VOID'
  }
  const prediction = predictions.get(bet.matchId)
  if (!prediction) return 'PENDING'
  return settleBet(prediction, bet.type)
}

export function bankrollRows(
  bets: PlacedBet[],
  predictions: Map<string, Prediction>,
): BankrollRow[] {
  return [...bets]
    .sort((a, b) => a.date.localeCompare(b.date) || a.placedAt - b.placedAt)
    .map((bet) => ({
      date: bet.date,
      label: placedBetLabel(bet),
      type: bet.type,
      odds: bet.odds,
      stake: bet.stake,
      outcome: placedBetOutcome(bet, predictions),
    }))
}

export function summarizeBankroll(starting: number, rows: BankrollRow[]): BankrollSummary {
  const profit = rows.reduce(
    (total, row) => total + betProfit(row.stake, row.odds, row.outcome),
    0,
  )
  const balance = starting + profit
  const pendingStake = rows
    .filter((row) => row.outcome === 'PENDING')
    .reduce((total, row) => total + row.stake, 0)
  const settledRows = rows.filter((row) => row.outcome === 'WON' || row.outcome === 'LOST')
  const turnover = settledRows.reduce((total, row) => total + row.stake, 0)
  const won = rows.filter((row) => row.outcome === 'WON').length
  const lost = rows.filter((row) => row.outcome === 'LOST').length

  return {
    profit,
    balance,
    pendingStake,
    available: balance - pendingStake,
    turnover,
    won,
    lost,
    pending: rows.filter((row) => row.outcome === 'PENDING').length,
    void: rows.filter((row) => row.outcome === 'VOID').length,
    settled: won + lost,
    winRate: won + lost > 0 ? won / (won + lost) : null,
    roi: turnover > 0 ? profit / turnover : null,
  }
}

export function latestDays(
  history: Record<string, Prediction[]>,
  count: number,
  today: string,
): Record<string, Prediction[]> {
  const entries = Object.entries(history)
    .filter(([date]) => date <= today)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, count)
  return Object.fromEntries(entries)
}

export function simulateTop5(
  days: Record<string, Prediction[]>,
  stake: number,
): BankrollRow[] {
  return Object.keys(days)
    .sort()
    .flatMap((date) => {
      const picks = [...days[date]]
        .filter((p) => p.prediction && (p.confidence ?? 0) >= 0.5)
        .sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))
        .slice(0, 5)
      const rows: BankrollRow[] = []
      for (const p of picks) {
        const type = p.prediction?.trim().toUpperCase()
        if (!type) continue
        const odds = marketOdds(p, type)
        if (!odds) continue
        rows.push({
          date,
          label: `${p.homeTeam} v ${p.awayTeam}`,
          type,
          odds,
          stake,
          outcome: settleBet(p, type),
        })
      }
      return rows
    })
}

export function simulateAiCombos(
  days: Record<string, Prediction[]>,
  stake: number,
  fold: number,
): BankrollRow[] {
  return Object.keys(days)
    .sort()
    .flatMap((date) => {
      const singles = buildSingles(days[date], { risk: 3, market: 'ALL' })
      return buildCombos(singles)
        .filter((combo) => combo.legs.length === fold)
        .map((combo) => ({
          date,
          label: combo.legs
            .map((leg) => `${leg.prediction.homeTeam} v ${leg.prediction.awayTeam}`)
            .join(' + '),
          type: `${fold}-fold`,
          odds: combo.odds,
          stake,
          outcome: comboOutcome(combo),
        }))
    })
}

export function simulateCustom(
  days: Record<string, Prediction[]>,
  stake: number,
  options: {
    risk: number
    market: MarketGroup
    targetOdds?: number | null
    legs?: number | null
  },
): BankrollRow[] {
  return Object.keys(days)
    .sort()
    .flatMap((date) => {
      const pool = buildSingles(days[date], {
        risk: options.risk,
        market: options.market,
      })
      const picked: AiBetRow[] = buildTargetCombo(pool, {
        targetOdds: options.targetOdds,
        legs: options.legs,
      })
      if (picked.length < 2) return []
      const odds = picked.reduce((total, leg) => total * leg.odds, 1)
      return [
        {
          date,
          label: picked
            .map((leg) => `${leg.prediction.homeTeam} v ${leg.prediction.awayTeam}`)
            .join(' + '),
          type: `${picked.length}-fold`,
          odds,
          stake,
          outcome: comboOutcome({
            name: '',
            odds,
            probability: picked.reduce((total, leg) => total * leg.probability, 1),
            legs: picked,
          }),
        },
      ]
    })
}
