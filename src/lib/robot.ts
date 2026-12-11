/**
 * Robot ledger replay.
 *
 * The backend decides every bet and sends a fixed strategy
 * (`{ stakePct, days: { date: [{ odds, outcome, ... }] } }`). The client only
 * compounds the bankroll at the server stake and filters by start date; it
 * never picks a market.
 */

export type RobotOutcome = 'WON' | 'LOST' | 'PENDING' | 'VOID'

export interface RobotStrategyBet {
  odds: number
  outcome: RobotOutcome
  matchId?: string | null
  homeTeam?: string | null
  awayTeam?: string | null
  league?: string | null
  market?: string | null
}

export interface RobotStrategy {
  stakePct?: number
  days: Record<string, RobotStrategyBet[]>
}

export interface RobotBet {
  odds: number
  outcome: RobotOutcome
  stake: number
  profit: number
  label: string
  market: string
  league: string
}

export interface RobotDay {
  date: string
  bets: RobotBet[]
  stake: number
  profit: number
  balance: number
  won: number
  lost: number
  pending: number
  void: number
}

export interface RobotLedger {
  days: RobotDay[]
  finalBalance: number
  profit: number
  roi: number
  bets: number
  wins: number
  settled: number
}

export const ROBOT_DEFAULT_STAKE = 0.015

function profitOf(bet: RobotStrategyBet, stake: number): number {
  if (bet.outcome === 'WON') return stake * (bet.odds - 1)
  if (bet.outcome === 'LOST') return -stake
  return 0
}

export function buildRobotLedger(
  strategy: RobotStrategy | null | undefined,
  startValue: number,
  startDate: string,
  today: string,
): RobotLedger {
  const stakePct = strategy?.stakePct && strategy.stakePct > 0 ? strategy.stakePct : ROBOT_DEFAULT_STAKE
  const entries = Object.entries(strategy?.days ?? {})
    .filter(([date]) => date >= startDate && date <= today)
    .sort((a, b) => a[0].localeCompare(b[0]))

  let balance = startValue
  const days: RobotDay[] = []
  let bets = 0
  let wins = 0
  let settled = 0

  for (const [date, rows] of entries) {
    const available = balance
    const dayBets: RobotBet[] = []
    let dayStake = 0
    let won = 0
    let lost = 0
    let pending = 0
    let voided = 0

    for (const row of rows) {
      const isVoid = row.outcome === 'VOID'
      const stake = isVoid ? 0 : Math.round(available * stakePct * 100) / 100
      const profit = Math.round(profitOf(row, stake) * 100) / 100
      balance += profit
      bets += 1
      if (row.outcome === 'WON') {
        won += 1
        wins += 1
        settled += 1
      } else if (row.outcome === 'LOST') {
        lost += 1
        settled += 1
      } else if (row.outcome === 'PENDING') {
        pending += 1
      } else {
        voided += 1
      }
      dayStake += stake
      dayBets.push({
        odds: row.odds,
        outcome: row.outcome,
        stake,
        profit,
        label: [row.homeTeam, row.awayTeam].filter(Boolean).join(' v '),
        market: row.market ?? '',
        league: row.league ?? '',
      })
    }

    days.push({
      date,
      bets: dayBets,
      stake: Math.round(dayStake * 100) / 100,
      profit: Math.round(dayBets.reduce((sum, bet) => sum + bet.profit, 0) * 100) / 100,
      balance: Math.round(balance * 100) / 100,
      won,
      lost,
      pending,
      void: voided,
    })
  }

  const finalBalance = Math.round(balance * 100) / 100
  const profit = Math.round((finalBalance - startValue) * 100) / 100
  return {
    days,
    finalBalance,
    profit,
    roi: startValue > 0 ? (profit / startValue) * 100 : 0,
    bets,
    wins,
    settled,
  }
}
