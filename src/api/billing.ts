import { getAccessToken, refreshSession } from './auth'
import type { UserDataPayload } from '@/lib/userData'

/**
 * Entitlement calls. All of them are authenticated with the anonymous Bearer
 * token; the API key is injected by the same-origin /api proxy.
 */
export interface Entitlement {
  success: boolean
  userId: string
  accountId?: string
  email?: string
  linked?: boolean
  adsRemoved: boolean
}

export interface AccountLink extends Entitlement {
  linked: boolean
}

export interface ConfirmResult {
  success: boolean
  adsRemoved: boolean
  pending?: boolean
}

export interface UserDataResponse {
  success: boolean
  data: UserDataPayload | null
  updatedAt: number
}

export interface CheckoutStart {
  success: boolean
  url: string
  sessionId: string
}

const BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/+$/, '')
const TIMEOUT_MS = 20_000

async function authenticated<T>(path: string, init: RequestInit = {}): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken()
    if (!token) throw new Error('anonymous session unavailable')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
      const response = await fetch(`${BASE}${path}`, {
        ...init,
        headers: {
          accept: 'application/json',
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          Authorization: `Bearer ${token}`,
          ...(init.headers ?? {}),
        },
        signal: controller.signal,
      })
      if (response.status === 401 && attempt === 0) {
        const refreshed = await refreshSession().catch(() => null)
        if (refreshed) continue
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      return (await response.json()) as T
    } finally {
      clearTimeout(timer)
    }
  }
  throw new Error('request failed')
}

export function getEntitlement(): Promise<Entitlement> {
  return authenticated<Entitlement>('/me')
}

export function confirmCheckout(sessionId: string): Promise<ConfirmResult> {
  return authenticated<ConfirmResult>('/billing/confirm', {
    method: 'POST',
    body: JSON.stringify({ sessionId }),
  })
}

export function createCheckout(): Promise<CheckoutStart> {
  return authenticated<CheckoutStart>('/billing/checkout', { method: 'POST' })
}

export function getUserData(): Promise<UserDataResponse> {
  return authenticated<UserDataResponse>('/user-data')
}

export function saveUserData(data: UserDataPayload): Promise<{ success: boolean; updatedAt: number }> {
  return authenticated<{ success: boolean; updatedAt: number }>('/user-data', {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

export function linkAccount(idToken: string): Promise<AccountLink> {
  return authenticated<AccountLink>('/auth/link', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  })
}
