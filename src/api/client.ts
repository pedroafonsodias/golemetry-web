import type {
  BotLedgerResponse,
  LeaguesResponse,
  MetadataResponse,
  PredictionsResponse,
} from './types'
import { getAccessToken, refreshSession } from './auth'

export type ApiErrorKind =
  | 'unauthorized'
  | 'rateLimited'
  | 'server'
  | 'network'
  | 'unknown'

export class ApiError extends Error {
  kind: ApiErrorKind
  status?: number

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }
}

interface ApiConfig {
  base: string
}

// Same-origin only: /api is the edge proxy that injects the upstream key. The
// stored/configured base is sanitised so a tampered localStorage value cannot
// send the Bearer token to another origin.
function safeBase(value: string | undefined): string {
  const fallback = '/api'
  if (!value) return fallback
  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://localhost'
    const url = new URL(value, origin)
    if (url.origin !== origin) return fallback
    const path = url.pathname.replace(/\/+$/, '')
    return path.startsWith('/') && path ? path : fallback
  } catch {
    return fallback
  }
}

let config: ApiConfig = {
  base: safeBase(import.meta.env.VITE_API_BASE || '/api'),
}

export function configureApi(next: Partial<ApiConfig>) {
  if (next.base !== undefined) config.base = safeBase(next.base)
}

export function apiConfig(): Readonly<ApiConfig> {
  return config
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function request<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined | null> = {},
  options: { retries?: number; timeout?: number } = {},
): Promise<T> {
  const url = new URL(`${config.base}${path}`, window.location.origin)
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(name, String(value))
    }
  }

  const retries = options.retries ?? 2
  const timeout = options.timeout ?? 25_000
  let lastError: ApiError = new ApiError('unknown', 'Request failed')
  let authRetried = false

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)
    try {
      const token = await getAccessToken().catch(() => null)
      const headers: Record<string, string> = { accept: 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`

      const response = await fetch(url.toString(), {
        headers,
        signal: controller.signal,
      })
      clearTimeout(timer)

      if (response.status === 401 && token && !authRetried) {
        authRetried = true
        const refreshed = await refreshSession()
        if (refreshed) {
          attempt--
          continue
        }
      }

      if (!response.ok) {
        const kind: ApiErrorKind =
          response.status === 401 || response.status === 403
            ? 'unauthorized'
            : response.status === 429
              ? 'rateLimited'
              : response.status >= 500
                ? 'server'
                : 'unknown'
        lastError = new ApiError(kind, `HTTP ${response.status}`, response.status)
        if (kind === 'server' || kind === 'rateLimited') {
          await sleep(300 * (attempt + 1))
          continue
        }
        throw lastError
      }

      return (await response.json()) as T
    } catch (error) {
      clearTimeout(timer)
      if (error instanceof ApiError) {
        if (error.kind === 'server' || error.kind === 'rateLimited') {
          lastError = error
          if (attempt < retries) {
            await sleep(300 * (attempt + 1))
            continue
          }
        }
        throw error
      }
      lastError = new ApiError(
        'network',
        error instanceof Error ? error.message : 'Network error',
      )
      if (attempt < retries) {
        await sleep(400 * (attempt + 1))
        continue
      }
      throw lastError
    }
  }

  throw lastError
}

export function getPredictions(
  date: string,
  options: { includeLowConfidence?: boolean; leagueIds?: number[]; limit?: number } = {},
): Promise<PredictionsResponse> {
  return request<PredictionsResponse>('/predictions', {
    date,
    includeLowConfidence: options.includeLowConfidence ? 'true' : undefined,
    leagueIds: options.leagueIds?.length ? options.leagueIds.join(',') : undefined,
    limit: options.limit,
  })
}

export function getTopPredictions(
  date: string,
  options: { limit?: number; leagueId?: number } = {},
): Promise<PredictionsResponse> {
  return request<PredictionsResponse>('/predictions/top', {
    date,
    limit: options.limit ?? 5,
    leagueId: options.leagueId,
  })
}

export function getLeagues(date: string): Promise<LeaguesResponse> {
  return request<LeaguesResponse>('/leagues', { date })
}

export function getMetadata(ids: string[]): Promise<MetadataResponse> {
  return request<MetadataResponse>('/metadata', { ids: ids.join(',') })
}


export function getBotLedger(start?: string, end?: string): Promise<BotLedgerResponse> {
  return request<BotLedgerResponse>(
    '/bot/ledger',
    { start, end },
    { retries: 1, timeout: 30_000 },
  )
}
