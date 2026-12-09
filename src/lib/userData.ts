import type { PlacedBet } from './bankroll'

export interface UserPreferences {
  lang: string
  theme: string
  favorites: number[]
  startingBankroll: number
  unitStake: number
}

export interface UserDataPayload {
  preferences: UserPreferences
  bets: PlacedBet[]
  bookmarks: string[]
  preferencesUpdatedAt: number
  dataUpdatedAt: number
}

export function isUserDataPayload(value: unknown): value is UserDataPayload {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<UserDataPayload>
  if (!data.preferences || typeof data.preferences !== 'object') return false
  const prefs = data.preferences as Partial<UserPreferences>
  return (
    typeof prefs.lang === 'string' &&
    typeof prefs.theme === 'string' &&
    Array.isArray(prefs.favorites) &&
    typeof prefs.startingBankroll === 'number' &&
    typeof prefs.unitStake === 'number' &&
    Array.isArray(data.bets) &&
    Array.isArray(data.bookmarks) &&
    typeof data.preferencesUpdatedAt === 'number' &&
    typeof data.dataUpdatedAt === 'number'
  )
}

export function mergeBets(local: PlacedBet[], remote: PlacedBet[]): PlacedBet[] {
  const seen = new Set(local.map((bet) => bet.id))
  const merged = [...local]
  for (const bet of remote) {
    if (!bet || typeof bet.id !== 'string' || seen.has(bet.id)) continue
    seen.add(bet.id)
    merged.push(bet)
  }
  return merged
}

export function unionStrings(local: string[], remote: string[]): string[] {
  const seen = new Set(local)
  const merged = [...local]
  for (const value of remote) {
    if (typeof value !== 'string' || seen.has(value)) continue
    seen.add(value)
    merged.push(value)
  }
  return merged
}

export function unionNumbers(local: number[], remote: number[]): number[] {
  const seen = new Set(local)
  const merged = [...local]
  for (const value of remote) {
    if (typeof value !== 'number' || seen.has(value)) continue
    seen.add(value)
    merged.push(value)
  }
  return merged
}
