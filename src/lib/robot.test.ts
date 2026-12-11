import { describe, expect, it } from 'vitest'
import { buildRobotLedger, type RobotStrategy } from './robot'

function strategy(days: RobotStrategy['days'], stakePct = 0.015): RobotStrategy {
  return { stakePct, days }
}

describe('buildRobotLedger', () => {
  it('compounds the server-decided bets at the fixed stake', () => {
    const ledger = buildRobotLedger(
      strategy({
        '2026-12-01': [{ odds: 2, outcome: 'WON' }],
        '2026-12-02': [{ odds: 2, outcome: 'LOST' }],
      }),
      1000,
      '2026-12-01',
      '2026-12-02',
    )
    expect(ledger.bets).toBe(2)
    expect(ledger.wins).toBe(1)
    // 1000 + 15 -> 1015; then -15.23 -> 999.77
    expect(ledger.finalBalance).toBeCloseTo(999.77, 2)
    expect(ledger.roi).toBeCloseTo(-0.02, 2)
  })

  it('skips days before the selected start date', () => {
    const ledger = buildRobotLedger(
      strategy({
        '2026-11-01': [{ odds: 2, outcome: 'WON' }],
        '2026-12-01': [{ odds: 2, outcome: 'WON' }],
      }),
      1000,
      '2026-12-01',
      '2026-12-01',
    )
    expect(ledger.days).toHaveLength(1)
    expect(ledger.days[0].date).toBe('2026-12-01')
    expect(ledger.finalBalance).toBeCloseTo(1015, 2)
  })

  it('does not move the balance on a draw-no-bet push', () => {
    const ledger = buildRobotLedger(
      strategy({
        '2026-12-01': [
          { odds: 1.9, outcome: 'VOID', market: 'DNB_HOME' },
          { odds: 2, outcome: 'WON', market: 'HOME_WIN' },
        ],
      }),
      1000,
      '2026-12-01',
      '2026-12-01',
    )
    expect(ledger.days[0].void).toBe(1)
    expect(ledger.days[0].won).toBe(1)
    expect(ledger.finalBalance).toBeCloseTo(1015, 2)
  })

  it('reduces the next day stake by the money still in play', () => {
    const ledger = buildRobotLedger(
      strategy({
        '2026-12-01': [{ odds: 2, outcome: 'PENDING' }],
        '2026-12-02': [{ odds: 2, outcome: 'WON' }],
      }),
      1000,
      '2026-12-01',
      '2026-12-02',
    )
    // Day 1: 15.00 in play. Day 2 stakes 1.5% of 985.00 and wins it.
    expect(ledger.days[1].bets[0].stake).toBeCloseTo(14.77, 2)
    expect(ledger.finalBalance).toBeCloseTo(1014.77, 2)
  })

  it('leaves pending bets out of the profit but counts them', () => {
    const ledger = buildRobotLedger(
      strategy({ '2026-12-01': [{ odds: 2, outcome: 'PENDING' }] }),
      1000,
      '2026-12-01',
      '2026-12-01',
    )
    expect(ledger.days[0].pending).toBe(1)
    expect(ledger.finalBalance).toBe(1000)
    expect(ledger.settled).toBe(0)
  })
})
