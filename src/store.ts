import { computed, reactive } from 'vue'
import {
  ApiError,
  configureApi,
  getLeagues,
  getPredictions,
  getTopPredictions,
} from '@/api/client'
import type { LeagueSimple, Prediction } from '@/api/types'
import { isoDate, addDays, todayIso } from '@/lib/format'
import type { PlacedBet } from '@/lib/bankroll'
import { isSupportedLocale, setLocale, type AppLocale } from '@/i18n'
import { ensureSession, resetIdentity } from '@/api/auth'
import { getEntitlement, getUserData, saveUserData } from '@/api/billing'
import { resetUnlock, setAdFree } from '@/lib/unlock'
import { clearCognitoState } from '@/lib/cognito'
import {
  isUserDataPayload,
  mergeBets,
  unionNumbers,
  unionStrings,
  type UserDataPayload,
} from '@/lib/userData'

const SETTINGS_KEY = 'golemetry.settings.v1'
const BETS_KEY = 'golemetry.bets.v1'
const BOOKMARKS_KEY = 'golemetry.bookmarks.v1'

export type ThemeMode = 'light' | 'dark' | 'system'
export type AdsConsent = 'accepted' | 'declined' | null

export interface Settings {
  lang: AppLocale
  theme: ThemeMode
  favorites: number[]
  startingBankroll: number
  unitStake: number
  adsConsent: AdsConsent
  adsRemoved: boolean
  accountId: string
  accountEmail: string
}

const defaultSettings = (): Settings => ({
  lang: 'en',
  theme: 'system',
  favorites: [],
  startingBankroll: 100,
  unitStake: 10,
  adsConsent: null,
  adsRemoved: false,
  accountId: '',
  accountEmail: '',
})

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback
    return { ...fallback, ...(parsed as object) } as T
  } catch {
    return fallback
  }
}

function readArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function isPlacedBet(value: unknown): value is PlacedBet {
  if (!value || typeof value !== 'object') return false
  const bet = value as Partial<PlacedBet>
  return (
    typeof bet.id === 'string' &&
    bet.id.length > 0 &&
    typeof bet.date === 'string' &&
    typeof bet.odds === 'number' &&
    Number.isFinite(bet.odds) &&
    bet.odds > 1 &&
    typeof bet.stake === 'number' &&
    Number.isFinite(bet.stake) &&
    bet.stake > 0 &&
    Array.isArray(bet.legs)
  )
}

const settings = reactive<Settings>(readJson(SETTINGS_KEY, defaultSettings()))

if (!isSupportedLocale(settings.lang)) settings.lang = 'en'
if (!['light', 'dark', 'system'].includes(settings.theme)) settings.theme = 'system'
if (!Array.isArray(settings.favorites)) settings.favorites = []
settings.favorites = [...new Set(
  settings.favorites
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value)),
)]
settings.startingBankroll = Number(settings.startingBankroll)
settings.unitStake = Number(settings.unitStake)
if (!Number.isFinite(settings.startingBankroll) || settings.startingBankroll < 0) {
  settings.startingBankroll = 100
}
if (!Number.isFinite(settings.unitStake) || settings.unitStake < 1) {
  settings.unitStake = 10
}
if (settings.adsConsent !== 'accepted' && settings.adsConsent !== 'declined') {
  settings.adsConsent = null
}
if (typeof settings.adsRemoved !== 'boolean') settings.adsRemoved = false
if (typeof settings.accountId !== 'string') settings.accountId = ''
if (typeof settings.accountEmail !== 'string') settings.accountEmail = ''
setAdFree(settings.adsRemoved)
persistSettings()

const SYNC_KEY = 'golemetry.sync.v1'

interface SyncMeta {
  preferencesUpdatedAt: number
  dataUpdatedAt: number
}

function readSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_KEY)
    if (!raw) return { preferencesUpdatedAt: 0, dataUpdatedAt: 0 }
    const parsed = JSON.parse(raw) as Partial<SyncMeta>
    return {
      preferencesUpdatedAt: Number(parsed.preferencesUpdatedAt) || 0,
      dataUpdatedAt: Number(parsed.dataUpdatedAt) || 0,
    }
  } catch {
    return { preferencesUpdatedAt: 0, dataUpdatedAt: 0 }
  }
}

const syncMeta = readSyncMeta()
let syncTimer: number | undefined
let userDataSyncing = false
let syncQueued = false
let syncGeneration = 0

function persistSyncMeta() {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(syncMeta))
  } catch {
    // ignore
  }
}

function currentUserData(): UserDataPayload {
  return {
    preferences: {
      lang: settings.lang,
      theme: settings.theme,
      favorites: [...settings.favorites],
      startingBankroll: settings.startingBankroll,
      unitStake: settings.unitStake,
    },
    bets: state.bets.map((bet) => ({ ...bet })),
    bookmarks: [...state.bookmarks],
    preferencesUpdatedAt: syncMeta.preferencesUpdatedAt,
    dataUpdatedAt: syncMeta.dataUpdatedAt,
  }
}

function markPreferencesChanged() {
  syncMeta.preferencesUpdatedAt = Date.now()
  persistSyncMeta()
  scheduleUserDataSync()
}

function markDataChanged() {
  syncMeta.dataUpdatedAt = Date.now()
  persistSyncMeta()
  scheduleUserDataSync()
}

export function scheduleUserDataSync() {
  if (!settings.accountId) return
  if (syncTimer !== undefined) window.clearTimeout(syncTimer)
  syncTimer = window.setTimeout(() => {
    syncTimer = undefined
    void pushUserData()
  }, 1500)
}

async function pushUserData() {
  if (!settings.accountId) return
  if (userDataSyncing) {
    syncQueued = true
    return
  }
  userDataSyncing = true
  try {
    await saveUserData(currentUserData())
  } catch {
    // Offline or transient: the next change/start retries.
  } finally {
    userDataSyncing = false
    if (syncQueued) {
      syncQueued = false
      scheduleUserDataSync()
    }
  }
}

/**
 * Merge the account document into local state, preferring the newer preference
 * timestamp and unioning bets/bookmarks/favourites. Then upload the merge so a
 * device that just signed in does not lose its anonymous data.
 */
export async function syncUserData(mode: 'merge' | 'sync' = 'sync'): Promise<void> {
  if (!settings.accountId) return
  if (userDataSyncing) {
    syncQueued = true
    return
  }
  userDataSyncing = true
  const generation = syncGeneration
  try {
    const response = await getUserData()
    if (generation !== syncGeneration) return
    const remote = response.data && isUserDataPayload(response.data) ? response.data : null
    if (!remote) {
      await saveUserData(currentUserData())
      return
    }
    let shouldUpload = mode === 'merge'

    const remoteBets = remote.bets.filter(isPlacedBet)
    const remoteBookmarks = remote.bookmarks.filter((value) => typeof value === 'string')
    const remotePrefsAt = remote.preferencesUpdatedAt
    const localPrefsAt = syncMeta.preferencesUpdatedAt
    const localFavorites = [...settings.favorites]
    const remotePrefsWin = remotePrefsAt >= localPrefsAt
    const equalPrefs = remotePrefsAt === localPrefsAt
    if (remotePrefsWin) {
      if (isSupportedLocale(remote.preferences.lang)) {
        settings.lang = remote.preferences.lang as AppLocale
      }
      if (['light', 'dark', 'system'].includes(remote.preferences.theme)) {
        settings.theme = remote.preferences.theme as ThemeMode
      }
      settings.startingBankroll = Math.max(0, remote.preferences.startingBankroll)
      settings.unitStake = Math.max(1, remote.preferences.unitStake)
      settings.favorites = [...remote.preferences.favorites]
      syncMeta.preferencesUpdatedAt = remotePrefsAt
      if (equalPrefs) {
        const mergedFavorites = unionNumbers(localFavorites, remote.preferences.favorites)
        if (mergedFavorites.length !== settings.favorites.length) {
          settings.favorites = mergedFavorites
          syncMeta.preferencesUpdatedAt = Date.now()
          shouldUpload = true
        }
      }
    } else if (localPrefsAt > remotePrefsAt) {
      // This device has preference edits that the account has not seen.
      shouldUpload = true
    } else {
      // Equal timestamps: merge only the list fields.
      const mergedFavorites = unionNumbers(settings.favorites, remote.preferences.favorites)
      if (mergedFavorites.length !== settings.favorites.length) {
        settings.favorites = mergedFavorites
        syncMeta.preferencesUpdatedAt = Date.now()
        shouldUpload = true
      }
    }
    if (mode === 'merge') {
      const mergedFavorites = unionNumbers(settings.favorites, remote.preferences.favorites)
      if (mergedFavorites.length !== settings.favorites.length) {
        settings.favorites = mergedFavorites
        syncMeta.preferencesUpdatedAt = Date.now()
      }
    }

    const remoteDataAt = remote.dataUpdatedAt
    const localDataAt = syncMeta.dataUpdatedAt
    if (remoteDataAt > localDataAt) {
      // The account is newer, including deletions, so adopt it wholesale.
      state.bets = [...remoteBets]
      state.bookmarks = [...remoteBookmarks]
      syncMeta.dataUpdatedAt = remoteDataAt
    } else if (localDataAt > remoteDataAt) {
      // Local edits (including deletions) are newer; upload them.
      shouldUpload = true
    } else {
      const mergedBets = mergeBets(state.bets, remoteBets)
      const mergedBookmarks = unionStrings(state.bookmarks, remoteBookmarks)
      if (
        mergedBets.length !== state.bets.length ||
        mergedBookmarks.length !== state.bookmarks.length
      ) {
        state.bets = mergedBets
        state.bookmarks = mergedBookmarks
        syncMeta.dataUpdatedAt = Date.now()
        shouldUpload = true
      }
    }
    if (mode === 'merge') {
      state.bets = mergeBets(state.bets, remoteBets)
      state.bookmarks = unionStrings(state.bookmarks, remoteBookmarks)
      syncMeta.dataUpdatedAt = Date.now()
    }

    persistSyncMeta()
    persistSettings()
    persistBets()
    persistBookmarks()
    setLocale(settings.lang)
    applyTheme()
    if (shouldUpload) await saveUserData(currentUserData())
  } catch {
    // Keep local data when the account service is unavailable.
  } finally {
    userDataSyncing = false
    if (syncQueued) {
      syncQueued = false
      scheduleUserDataSync()
    }
  }
}

export const state = reactive({
  ready: false,
  loading: false,
  errorKey: '',
  errorDetail: '',
  today: [] as Prediction[],
  todayTop5: [] as Prediction[],
  yesterday: [] as Prediction[],
  yesterdayTop5: [] as Prediction[],
  week: [] as Prediction[],
  topHistory: {} as Record<string, Prediction[]>,
  leagues: [] as LeagueSimple[],
  bets: readArray<PlacedBet>(BETS_KEY).filter(isPlacedBet),
  bookmarks: readArray<string>(BOOKMARKS_KEY).filter((value) => typeof value === 'string'),
})
persistBets()
persistBookmarks()

const predictionCache = new Map<string, Prediction[]>()
const topCache = new Map<string, Prediction[]>()

export { settings }

function persistSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Private mode/quota: the in-memory state still works.
  }
}

function persistBets() {
  try {
    localStorage.setItem(BETS_KEY, JSON.stringify(state.bets))
  } catch {
    // ignore
  }
}

function persistBookmarks() {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(state.bookmarks))
  } catch {
    // ignore
  }
}

export function applyTheme() {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark)
  document.documentElement.classList.toggle('dark', dark)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', dark ? '#0b1220' : '#1B5E20')
}

export function setLanguage(lang: AppLocale) {
  settings.lang = lang
  setLocale(lang)
  persistSettings()
  markPreferencesChanged()
}

export function setTheme(theme: ThemeMode) {
  settings.theme = theme
  applyTheme()
  persistSettings()
  markPreferencesChanged()
}

export function setStartingBankroll(value: number) {
  settings.startingBankroll = Math.max(0, value)
  persistSettings()
  markPreferencesChanged()
}

export function setUnitStake(value: number) {
  settings.unitStake = Math.max(1, value)
  persistSettings()
  markPreferencesChanged()
}

export function toggleFavorite(leagueId: number) {
  const index = settings.favorites.indexOf(leagueId)
  if (index >= 0) settings.favorites.splice(index, 1)
  else settings.favorites.push(leagueId)
  persistSettings()
  markPreferencesChanged()
}

export function toggleBookmark(matchId: string) {
  const index = state.bookmarks.indexOf(matchId)
  if (index >= 0) state.bookmarks.splice(index, 1)
  else state.bookmarks.push(matchId)
  persistBookmarks()
  markDataChanged()
}

export function addBet(bet: PlacedBet) {
  state.bets.push(bet)
  persistBets()
  markDataChanged()
}

export function removeBet(id: string) {
  const index = state.bets.findIndex((bet) => bet.id === id)
  if (index >= 0) {
    state.bets.splice(index, 1)
    persistBets()
    markDataChanged()
  }
}

export function setBetResult(id: string, result: 'WON' | 'LOST' | 'VOID' | null) {
  const bet = state.bets.find((item) => item.id === id)
  if (!bet) return
  bet.resultOverride = result
  persistBets()
  markDataChanged()
}

export function clearBets() {
  state.bets.splice(0, state.bets.length)
  persistBets()
  markDataChanged()
}

export function setAdsConsent(value: AdsConsent) {
  settings.adsConsent = value
  persistSettings()
}

export function setAdsRemoved(value: boolean) {
  settings.adsRemoved = value
  setAdFree(value)
  persistSettings()
}

/** Apply a server-confirmed entitlement and cache it for offline startup. */
let entitlementUpdatedAt = 0
let entitlementGeneration = 0

let accountUpdatedAt = 0

export function applyAccount(accountId: string, email: string, linked: boolean) {
  const nextId = linked ? accountId : ''
  const nextEmail = linked ? email : ''
  if (settings.accountId !== nextId || settings.accountEmail !== nextEmail) {
    settings.accountId = nextId
    settings.accountEmail = nextEmail
    accountUpdatedAt = Date.now()
    persistSettings()
  }
}

export function applyRemoveAds(active: boolean) {
  if (settings.adsRemoved !== active) {
    settings.adsRemoved = active
    entitlementUpdatedAt = Date.now()
    persistSettings()
  }
  setAdFree(active)
}

/**
 * Re-read the entitlement from the API. The server is the source of truth; a
 * failed request keeps the cached value so offline users do not lose the ad-free
 * state. Returns the effective state.
 */
export async function syncEntitlement(): Promise<boolean> {
  const session = await ensureSession().catch(() => null)
  if (!session) return settings.adsRemoved
  const generation = entitlementGeneration
  try {
    const entitlement = await getEntitlement()
    if (generation !== entitlementGeneration) return settings.adsRemoved
    // Do not let a slow /me from before the login callback erase a fresh link.
    if (
      entitlement.linked ||
      !settings.accountId ||
      Date.now() - accountUpdatedAt >= 15_000
    ) {
      applyAccount(
        entitlement.accountId ?? '',
        entitlement.email ?? '',
        !!entitlement.linked,
      )
    }
    // A slow /me that started before a just-confirmed purchase must not clear
    // the fresh entitlement; the next load will reconcile a refund.
    if (
      !entitlement.adsRemoved &&
      settings.adsRemoved &&
      Date.now() - entitlementUpdatedAt < 15_000
    ) {
      return settings.adsRemoved
    }
    applyRemoveAds(entitlement.adsRemoved)
    return entitlement.adsRemoved
  } catch {
    return settings.adsRemoved
  }
}

export function resetLocalData() {
  localStorage.removeItem(SETTINGS_KEY)
  localStorage.removeItem(BETS_KEY)
  localStorage.removeItem(BOOKMARKS_KEY)
  localStorage.removeItem(SYNC_KEY)
  clearCognitoState()
  syncGeneration += 1
  entitlementGeneration += 1
  syncMeta.preferencesUpdatedAt = 0
  syncMeta.dataUpdatedAt = 0
  if (syncTimer !== undefined) {
    window.clearTimeout(syncTimer)
    syncTimer = undefined
  }
  resetUnlock()
  Object.assign(settings, defaultSettings())
  setAdFree(false)
  state.bets = []
  state.bookmarks = []
  setLocale(settings.lang)
  applyTheme()
  configureApi({ base: '/api' })
  void resetIdentity().catch(() => null)
  void loadCore(true)
}

function mapError(error: unknown): { key: string; detail: string } {
  if (error instanceof ApiError) {
    switch (error.kind) {
      case 'unauthorized':
        return { key: 'errors.unauthorized', detail: error.message }
      case 'rateLimited':
        return { key: 'errors.rateLimited', detail: error.message }
      case 'server':
        return { key: 'errors.server', detail: error.message }
      case 'network':
        return { key: 'errors.network', detail: error.message }
      default:
        return { key: 'errors.generic', detail: error.message }
    }
  }
  return {
    key: 'errors.generic',
    detail: error instanceof Error ? error.message : String(error),
  }
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const index = next++
      results[index] = await fn(items[index])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

export async function loadPredictions(date: string, force = false): Promise<Prediction[]> {
  if (!force && predictionCache.has(date)) return predictionCache.get(date)!
  const response = await getPredictions(date, { includeLowConfidence: true })
  const list = response.predictions ?? []
  predictionCache.set(date, list)
  return list
}

export async function loadTop(date: string, force = false): Promise<Prediction[]> {
  if (!force && topCache.has(date)) return topCache.get(date)!
  const response = await getTopPredictions(date, { limit: 5 })
  const list = response.predictions ?? []
  topCache.set(date, list)
  return list
}

function lastSevenDays(): string[] {
  const today = new Date()
  return Array.from({ length: 7 }, (_, index) =>
    isoDate(addDays(today, -(index + 1))),
  )
}

export async function loadCore(force = false) {
  state.loading = true
  state.errorKey = ''
  state.errorDetail = ''
  try {
    const today = todayIso()
    const yesterday = isoDate(addDays(new Date(), -1))
    const days = lastSevenDays()

    const [todayList, todayTop, yesterdayList, yesterdayTop] = await Promise.all([
      loadPredictions(today, force),
      loadTop(today, force),
      loadPredictions(yesterday, force),
      loadTop(yesterday, force),
    ])

    state.today = todayList
    state.todayTop5 = todayTop
    state.yesterday = yesterdayList
    state.yesterdayTop5 = yesterdayTop

    const weekLists = await mapLimit(days, 4, (date) => loadPredictions(date, force))
    const topLists = await mapLimit(days, 4, (date) => loadTop(date, force))

    state.week = weekLists.flat()
    state.topHistory = Object.fromEntries(days.map((date, index) => [date, topLists[index]]))

    try {
      const leagues = await getLeagues(today)
      state.leagues = leagues.leagues ?? []
    } catch {
      // Leagues are derived from predictions as a fallback.
    }

    state.ready = true
  } catch (error) {
    const mapped = mapError(error)
    state.errorKey = mapped.key
    state.errorDetail = mapped.detail
  } finally {
    state.loading = false
  }
}

export async function loadDate(date: string) {
  try {
    return await loadPredictions(date)
  } catch (error) {
    const mapped = mapError(error)
    state.errorKey = mapped.key
    state.errorDetail = mapped.detail
    return []
  }
}

export async function ensureTopHistory() {
  if (Object.keys(state.topHistory).length) return
  try {
    const days = lastSevenDays()
    const lists = await mapLimit(days, 4, (date) => loadTop(date))
    state.topHistory = Object.fromEntries(days.map((date, index) => [date, lists[index]]))
  } catch {
    // Home already surfaces the main error.
  }
}

export function initApp() {
  setLocale(settings.lang)
  applyTheme()
  configureApi({ base: '/api' })
  if (typeof window !== 'undefined') {
    window
      .matchMedia?.('(prefers-color-scheme: dark)')
      .addEventListener?.('change', () => {
        if (settings.theme === 'system') applyTheme()
      })
  }
  // Invisible anonymous identity: the first load works with the API key even
  // while this resolves; later requests carry the bearer token. Once the token
  // exists, hydrate the Remove ads entitlement and the account document.
  void (async () => {
    await syncEntitlement().catch(() => null)
    if (settings.accountId) await syncUserData().catch(() => null)
  })()
  void loadCore()
}

export const allPredictions = computed(() => {
  const map = new Map<string, Prediction>()
  const add = (list: Prediction[]) => {
    for (const p of list) map.set(p.matchId, p)
  }
  add(state.today)
  add(state.yesterday)
  add(state.week)
  for (const picks of Object.values(state.topHistory)) add(picks)
  add(state.todayTop5)
  add(state.yesterdayTop5)
  return [...map.values()]
})

export const leagueOptions = computed<LeagueSimple[]>(() => {
  const map = new Map<number, string>()
  for (const league of state.leagues) {
    if (league.leagueId != null) map.set(league.leagueId, league.league)
  }
  for (const p of allPredictions.value) {
    if (p.leagueId != null && p.league) map.set(p.leagueId, p.league)
  }
  return [...map.entries()]
    .map(([leagueId, league]) => ({ leagueId, league }))
    .sort((a, b) => a.league.localeCompare(b.league))
})

export const predictionsByMatch = computed(() => {
  const map = new Map<string, Prediction>()
  for (const p of allPredictions.value) map.set(p.matchId, p)
  return map
})
