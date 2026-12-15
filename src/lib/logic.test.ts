import { describe, expect, it } from 'vitest'
import type { Prediction } from '@/api/types'
import {
  accuracyOf,
  hasFinished,
  hasStarted,
  hasPublicPrediction,
  isPredictionCorrect,
  isVoid,
  displayMatchState,
  matchStateOf,
  top5Record,
} from './model'
import {
  buildCombos,
  customComboEdge,
  customComboOdds,
  customComboProbability,
  settleBet,
  type AiBetRow,
} from './ai'
import {
  bankrollRows,
  placedBetOutcome,
  simulateTop5,
  summarizeBankroll,
  type PlacedBet,
} from './bankroll'

function pred(overrides: Partial<Prediction> = {}): Prediction {
  return {
    matchId: 'm1',
    date: '2026-12-07',
    league: 'Test League',
    homeTeam: 'Home',
    awayTeam: 'Away',
    prediction: 'HOME_WIN',
    confidence: 0.7,
    matchStatus: 'FT',
    actualOutcome: 'HOME_WIN',
    homeGoals: 2,
    awayGoals: 0,
    homeWinProbability: 0.6,
    drawProbability: 0.25,
    awayWinProbability: 0.15,
    over25Probability: 0.55,
    under25Probability: 0.45,
    bttsYesProbability: 0.4,
    bttsNoProbability: 0.6,
    ...overrides,
  }
}

describe('prediction model', () => {
  it('settles from the final score and the actual outcome', () => {
    expect(isPredictionCorrect(pred())).toBe(true)
    expect(isPredictionCorrect(pred({ actualOutcome: 'AWAY_WIN' }))).toBe(false)
  })

  it('never treats an unplayed 0-0 as a draw', () => {
    const pending = pred({
      matchStatus: 'NS',
      actualOutcome: '',
      homeGoals: 0,
      awayGoals: 0,
    })
    expect(hasFinished(pending)).toBe(false)
    expect(isPredictionCorrect(pending)).toBeNull()
  })

  it('normalizes postponed, cancelled and abandoned spellings', () => {
    for (const status of ['PST', 'POSTP', 'POSTPONED']) {
      const p = pred({ matchStatus: status, actualOutcome: '', homeGoals: undefined, awayGoals: undefined })
      expect(matchStateOf(p)).toBe('postponed')
      expect(isVoid(p)).toBe(true)
      expect(hasFinished(p)).toBe(false)
    }
    for (const status of ['CANC', 'CANCELLED', 'CANCELED']) {
      expect(matchStateOf(pred({ matchStatus: status }))).toBe('cancelled')
    }
    for (const status of ['ABD', 'ABAND.', 'ABANDONED']) {
      const p = pred({ matchStatus: status })
      expect(matchStateOf(p)).toBe('abandoned')
      expect(isVoid(p)).toBe(true)
    }
  })

  it('treats awarded matches as finished and prefers the API state', () => {
    const awarded = pred({ matchStatus: 'AWD', actualOutcome: '', homeGoals: 2, awayGoals: 1 })
    expect(matchStateOf(awarded)).toBe('awarded')
    expect(hasFinished(awarded)).toBe(true)
    expect(isVoid(awarded)).toBe(false)

    const canonical = pred({ matchStatus: 'FT', matchState: 'cancelled' })
    expect(matchStateOf(canonical)).toBe('cancelled')
    expect(isVoid(canonical)).toBe(true)
  })

  it('falls through a canonical unknown state to the provider status', () => {
    const p = pred({ matchState: 'unknown', matchStatus: 'FT' })
    expect(matchStateOf(p)).toBe('finished')
    expect(hasFinished(p)).toBe(true)

    const legacy = pred({
      matchState: 'unknown',
      matchStatus: undefined,
      actualOutcome: '',
      homeGoals: undefined,
      awayGoals: undefined,
      date: '2020-01-01',
    })
    expect(hasFinished(legacy)).toBe(true)
  })

  it('ignores stale results on void fixtures', () => {
    const p = pred({ matchStatus: 'CANC', actualOutcome: 'HOME_WIN', homeGoals: 2, awayGoals: 0 })
    expect(isVoid(p)).toBe(true)
    expect(hasFinished(p)).toBe(false)
    expect(isPredictionCorrect(p)).toBeNull()
    expect(settleBet(p, 'HOME_WIN')).toBe('VOID')
  })

  it('settles awarded matches from the award outcome, not a placeholder score', () => {
    const p = pred({
      matchStatus: 'AWD',
      actualOutcome: 'AWAY_WIN',
      homeGoals: 0,
      awayGoals: 0,
    })
    expect(settleBet(p, 'AWAY_WIN')).toBe('WON')
    expect(settleBet(p, 'HOME_WIN')).toBe('LOST')
    expect(settleBet(p, 'OVER_2.5')).toBe('VOID')
  })

  it('treats NONE as no outcome for awarded matches', () => {
    const p = pred({ matchStatus: 'AWD', actualOutcome: 'NONE', homeGoals: 0, awayGoals: 0 })
    expect(settleBet(p, 'HOME_WIN')).toBe('PENDING')
    expect(isPredictionCorrect(p)).toBeNull()
  })

  it('does not infer a result from placeholder scores on unawarded outcomes', () => {
    const p = pred({ matchStatus: 'AWD', actualOutcome: '', homeGoals: 0, awayGoals: 0 })
    expect(isPredictionCorrect(p)).toBeNull()
  })

  it('ignores a stale outcome while the canonical state is scheduled or live', () => {
    const scheduled = pred({
      matchState: 'scheduled',
      matchStatus: 'NS',
      actualOutcome: 'HOME_WIN',
      homeGoals: 2,
      awayGoals: 0,
    })
    expect(hasFinished(scheduled)).toBe(false)
    expect(hasStarted(scheduled)).toBe(false)
    expect(isPredictionCorrect(scheduled)).toBeNull()

    const live = pred({ matchState: 'live', matchStatus: '2H', actualOutcome: 'HOME_WIN' })
    expect(hasFinished(live)).toBe(false)
    expect(hasStarted(live)).toBe(true)
    expect(isPredictionCorrect(live)).toBeNull()
  })

  it('does not trust stale outcomes for unknown provider codes or suspended matches', () => {
    const unknown = pred({
      matchStatus: 'DELAYED',
      actualOutcome: 'HOME_WIN',
      homeGoals: 2,
      awayGoals: 0,
    })
    expect(hasFinished(unknown)).toBe(false)
    expect(hasStarted(unknown)).toBe(false)
    expect(isPredictionCorrect(unknown)).toBeNull()
    expect(displayMatchState(unknown)).toBe('scheduled')

    const suspended = pred({ matchStatus: 'SUSP', actualOutcome: 'HOME_WIN' })
    expect(matchStateOf(suspended)).toBe('suspended')
    expect(hasFinished(suspended)).toBe(false)
    expect(settleBet(suspended, 'HOME_WIN')).toBe('PENDING')
    expect(displayMatchState(suspended)).toBe('suspended')
  })

  it('keeps scheduled, live and unknown-provider bets pending despite stale outcomes', () => {
    const live = pred({ matchState: 'live', matchStatus: '2H', actualOutcome: 'HOME_WIN' })
    const scheduled = pred({ matchStatus: 'NS', actualOutcome: 'HOME_WIN' })
    const unknown = pred({ matchStatus: 'DELAYED', actualOutcome: 'HOME_WIN' })
    for (const p of [live, scheduled, unknown]) {
      expect(settleBet(p, 'HOME_WIN')).toBe('PENDING')
    }
  })

  it('does not use the kickoff clock for an unrecognised provider status', () => {
    const p = pred({
      matchStatus: 'DELAYED',
      actualOutcome: '',
      homeGoals: 2,
      awayGoals: 0,
      date: '2020-01-01',
    })
    expect(hasFinished(p)).toBe(false)
    expect(hasStarted(p)).toBe(false)
    expect(displayMatchState(p)).toBe('scheduled')
  })

  it('keeps the legacy time fallback when no status is present', () => {
    const p = pred({
      matchStatus: undefined,
      matchState: undefined,
      actualOutcome: '',
      homeGoals: undefined,
      awayGoals: undefined,
      date: '2020-01-01',
    })
    expect(hasFinished(p)).toBe(true)
    expect(displayMatchState(p)).toBe('finished')
  })

  it('applies the 50% public floor to accuracy', () => {
    const low = pred({ matchId: 'low', confidence: 0.42 })
    const high = pred({ matchId: 'high', confidence: 0.7 })
    expect(hasPublicPrediction(low)).toBe(false)
    const stats = accuracyOf([low, high], 0.5)
    expect(stats).toMatchObject({ correct: 1, settled: 1, percent: 100 })
  })

  it('counts the top 5 record only on settled days', () => {
    const record = top5Record({
      '2026-12-06': [pred({ matchId: 'a' }), pred({ matchId: 'b', actualOutcome: 'AWAY_WIN' })],
      '2026-12-05': [pred({ matchId: 'c', matchStatus: 'NS', actualOutcome: '', homeGoals: 0, awayGoals: 0 })],
    })
    expect(record).toMatchObject({ won: 1, settled: 2, days: 1, percent: 50 })
  })
})

describe('AI bets', () => {
  it('settles 1X2 and goal markets', () => {
    const p = pred()
    expect(settleBet(p, 'HOME_WIN')).toBe('WON')
    expect(settleBet(p, 'DRAW')).toBe('LOST')
    expect(settleBet(p, 'OVER_2.5')).toBe('LOST')
    expect(settleBet(pred({ homeGoals: 2, awayGoals: 1 }), 'OVER_2.5')).toBe('WON')
    expect(settleBet(pred({ homeGoals: 1, awayGoals: 1 }), 'BTTS_YES')).toBe('WON')
    expect(settleBet(pred({ matchStatus: 'NS', actualOutcome: '', homeGoals: 0, awayGoals: 0 }), 'HOME_WIN')).toBe('PENDING')
  })

  it('builds 2/3/4 folds from distinct matches', () => {
    const rows: AiBetRow[] = [1, 2, 3, 4].map((n) => ({
      prediction: pred({ matchId: `m${n}`, homeTeam: `H${n}`, awayTeam: `A${n}` }),
      type: 'HOME_WIN',
      odds: 2,
      probability: 0.5,
      riskScore: 3,
    }))
    const combos = buildCombos(rows)
    expect(combos.map((combo) => combo.legs.length)).toEqual([2, 3, 4])
    expect(combos[0].odds).toBe(4)
    expect(combos[1].probability).toBeCloseTo(0.125)
  })

  it('computes custom combo odds, probability and edge', () => {
    const legs: AiBetRow[] = [
      { prediction: pred(), type: 'HOME_WIN', odds: 2, probability: 0.6, riskScore: 3 },
      { prediction: pred({ matchId: 'm2' }), type: 'OVER_2.5', odds: 1.5, probability: 0.7, riskScore: 3 },
    ]
    expect(customComboOdds(legs)).toBe(3)
    expect(customComboProbability(legs)).toBeCloseTo(0.42)
    expect(customComboEdge(3, 0.42)).toBeCloseTo(0.0867, 3)
  })
})

describe('bankroll', () => {
  const predictions = new Map<string, Prediction>([
    ['m1', pred()],
    ['m2', pred({ matchId: 'm2', actualOutcome: 'AWAY_WIN', homeGoals: 0, awayGoals: 1 })],
  ])

  function bet(overrides: Partial<PlacedBet> = {}): PlacedBet {
    return {
      id: 'b1',
      date: '2026-12-07',
      odds: 2,
      stake: 10,
      type: 'HOME_WIN',
      matchId: 'm1',
      homeTeam: 'Home',
      awayTeam: 'Away',
      league: 'Test League',
      placedAt: 1,
      legs: [],
      ...overrides,
    }
  }

  it('settles registered bets from the prediction pool', () => {
    expect(placedBetOutcome(bet(), predictions)).toBe('WON')
    expect(placedBetOutcome(bet({ id: 'b2', matchId: 'm2' }), predictions)).toBe('LOST')
    expect(placedBetOutcome(bet({ id: 'b3', matchId: 'missing' }), predictions)).toBe('PENDING')
  })

  it('summarises profit, pending stake and ROI', () => {
    const rows = bankrollRows(
      [bet(), bet({ id: 'b2', matchId: 'm2' })],
      predictions,
    )
    const summary = summarizeBankroll(100, rows)
    expect(summary.profit).toBe(0)
    expect(summary.balance).toBe(100)
    expect(summary.turnover).toBe(20)
    expect(summary.won).toBe(1)
    expect(summary.lost).toBe(1)
    expect(summary.roi).toBe(0)
  })

  it('flat-stakes the daily top 5 with derived odds', () => {
    const days = {
      '2026-12-07': [
        pred({ matchId: 'a', confidence: 0.9, suggestedBets: [{ type: 'HOME_WIN', odds: 1.8 }] }),
        pred({ matchId: 'b', confidence: 0.8, suggestedBets: [{ type: 'HOME_WIN', odds: 2.1 }] }),
      ],
    }
    const rows = simulateTop5(days, 10)
    expect(rows).toHaveLength(2)
    expect(rows[0].odds).toBe(1.8)
    expect(rows[0].outcome).toBe('WON')
  })
})
