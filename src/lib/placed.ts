import type { Prediction } from '@/api/types'
import type { AiBetRow, AiComboRow } from './ai'
import type { PlacedBet } from './bankroll'

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `bet_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export function betFromPrediction(
  prediction: Prediction,
  type: string,
  odds: number,
  stake: number,
): PlacedBet {
  return {
    id: newId(),
    date: prediction.date,
    odds,
    stake,
    type,
    matchId: prediction.matchId,
    homeTeam: prediction.homeTeam,
    awayTeam: prediction.awayTeam,
    league: prediction.league,
    placedAt: Date.now(),
    legs: [],
  }
}

export function betFromSingle(row: AiBetRow, stake: number): PlacedBet {
  return betFromPrediction(row.prediction, row.type, row.odds, stake)
}

export function betFromCombo(combo: AiComboRow, stake: number): PlacedBet {
  const first = combo.legs[0]?.prediction
  return {
    id: newId(),
    date: first?.date ?? new Date().toISOString().slice(0, 10),
    odds: combo.odds,
    stake,
    type: `${combo.legs.length}-fold`,
    matchId: '',
    homeTeam: '',
    awayTeam: '',
    league: '',
    placedAt: Date.now(),
    customLabel: combo.name,
    legs: combo.legs.map((leg) => ({
      matchId: leg.prediction.matchId,
      type: leg.type,
      odds: leg.odds,
      label: `${leg.prediction.homeTeam} v ${leg.prediction.awayTeam}`,
    })),
  }
}

export function manualBet(options: {
  date: string
  label: string
  type: string
  odds: number
  stake: number
}): PlacedBet {
  return {
    id: newId(),
    date: options.date,
    odds: options.odds,
    stake: options.stake,
    type: options.type,
    matchId: '',
    homeTeam: '',
    awayTeam: '',
    league: '',
    placedAt: Date.now(),
    customLabel: options.label,
    legs: [],
  }
}
