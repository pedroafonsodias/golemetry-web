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

  // The Android app replays a canonical 1,000-unit bankroll and scales the
  // displayed money at the end. Keeping the same units makes both clients show
  // identical values: a start value only rescales, it never changes a stake.
  const units = 1000
  let balance = units
  let pending = 0
  const days: RobotDay[] = []
  let bets = 0
  let wins = 0
  let settled = 0

  for (const [date, rows] of entries) {
    const available = Math.max(balance - pending, 0)
    const dayBets: RobotBet[] = []
    let dayStake = 0
    let dayProfit = 0
    let won = 0
    let lost = 0
    let pendingCount = 0
    let voided = 0

    for (const row of rows) {
      const stake = row.outcome === 'VOID' ? 0 : Math.round(available * stakePct * 100) / 100
      let profit = 0
      bets += 1
      if (row.outcome === 'WON') {
        profit = stake * (row.odds - 1)
        balance += profit
        won += 1
        wins += 1
        settled += 1
      } else if (row.outcome === 'LOST') {
        profit = -stake
        balance += profit
        lost += 1
        settled += 1
      } else if (row.outcome === 'PENDING') {
        pending += stake
        pendingCount += 1
      } else {
        voided += 1
      }
      dayStake += stake
      dayProfit += profit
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
      stake: dayStake,
      profit: dayProfit,
      balance,
      won,
      lost,
      pending: pendingCount,
      void: voided,
    })
  }

  // One scale for every displayed number, exactly like the app's ledger.
  const scale = startValue > 0 ? startValue / units : 0
  const scaledDays = days.map((day) => ({
    ...day,
    bets: day.bets.map((bet) => ({
      ...bet,
      stake: bet.stake * scale,
      profit: bet.profit * scale,
    })),
    stake: day.stake * scale,
    profit: day.profit * scale,
    balance: day.balance * scale,
  }))

  return {
    days: scaledDays,
    finalBalance: balance * scale,
    profit: (balance - units) * scale,
    roi: startValue > 0 ? ((balance / units - 1) * 100) : 0,
    bets,
    wins,
    settled,
  }
}
