import { reactive } from 'vue'

/**
 * Invisible anonymous identity.
 *
 * The device generates a random id once; the backend maps it to a stable
 * anonymous user and issues a 1-hour access JWT plus a rotating refresh token.
 * The token is sent as `Authorization: Bearer`; the API key stays at the edge.
 *
 * Phase 1 is additive: if the auth service is unavailable the app keeps
 * working through the API key, and no endpoint requires the token yet.
 */

export interface AuthSession {
  userId: string
  accessToken: string
  refreshToken: string
  expiresAt: number
}

const DEVICE_KEY = 'golemetry.device.v1'
const SESSION_KEY = 'golemetry.session.v1'
const AUTH_BASE = '/api'
const REFRESH_MARGIN_MS = 60_000
const REQUEST_TIMEOUT_MS = 15_000

export const authState = reactive({
  ready: false,
  userId: '',
  error: '',
})

let session: AuthSession | null = loadSession()
let inflight: Promise<AuthSession | null> | null = null
// If the identity service is down, do not make every API call wait for the
// 15s timeout: retry at most once a minute. The API key path keeps working.
let retryAt = 0

function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthSession>
    if (!parsed.userId || !parsed.accessToken || !parsed.refreshToken) return null
    authState.userId = parsed.userId
    return {
      userId: parsed.userId,
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: Number(parsed.expiresAt) || 0,
    }
  } catch {
    return null
  }
}

function saveSession(next: AuthSession) {
  session = next
  authState.userId = next.userId
  authState.error = ''
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(next))
  } catch {
    // Private mode/quota: the in-memory session still works for this tab.
  }
}

function clearSession() {
  session = null
  authState.userId = ''
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}

function deviceId(): string {
  let id = ''
  try {
    id = localStorage.getItem(DEVICE_KEY) ?? ''
  } catch {
    id = ''
  }
  if (id) return id
  id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`
  try {
    localStorage.setItem(DEVICE_KEY, id)
  } catch {
    // ignore
  }
  return id
}

async function postAuth(path: string, body: unknown): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await fetch(`${AUTH_BASE}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

async function readSession(response: Response): Promise<AuthSession | null> {
  if (!response.ok) return null
  const payload = (await response.json()) as {
    userId?: string
    accessToken?: string
    refreshToken?: string
    expiresIn?: number
  }
  if (!payload.userId || !payload.accessToken || !payload.refreshToken) return null
  const next: AuthSession = {
    userId: payload.userId,
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    expiresAt: Date.now() + (payload.expiresIn ?? 3600) * 1000,
  }
  saveSession(next)
  return next
}

async function createAnonymous(): Promise<AuthSession | null> {
  if (Date.now() < retryAt) return null
  try {
    const response = await postAuth('/auth/anonymous', {
      deviceId: deviceId(),
      platform: 'web',
    })
    const next = await readSession(response)
    if (!next) {
      authState.error = 'anonymous login unavailable'
      retryAt = Date.now() + 60_000
    } else {
      authState.error = ''
      retryAt = 0
    }
    return next
  } catch {
    authState.error = 'anonymous login unavailable'
    retryAt = Date.now() + 60_000
    return null
  }
}

export async function refreshSession(): Promise<AuthSession | null> {
  const current = session
  if (!current?.refreshToken) return null
  if (Date.now() < retryAt) return null
  try {
    const response = await postAuth('/auth/refresh', { refreshToken: current.refreshToken })
    if (response.ok) {
      const next = await readSession(response)
      if (next) return next
      // A malformed success response is transient; keep the identity.
      retryAt = Date.now() + 60_000
      return null
    }
    if (response.status === 401 || response.status === 403) {
      clearSession()
    } else {
      // Do not throw away the account link on a network/server blip.
      retryAt = Date.now() + 60_000
    }
    return null
  } catch {
    retryAt = Date.now() + 60_000
    return null
  }
}

export async function ensureSession(): Promise<AuthSession | null> {
  if (session && session.expiresAt > Date.now() + REFRESH_MARGIN_MS) {
    authState.ready = true
    return session
  }
  if (inflight) return inflight

  inflight = (async () => {
    if (session?.refreshToken) {
      const refreshed = await refreshSession()
      if (refreshed) return refreshed
      // The refresh failed transiently and the old session is still cached;
      // keep the identity instead of replacing it with a new anonymous user.
      if (session?.refreshToken) return null
    }
    return createAnonymous()
  })().finally(() => {
    authState.ready = true
    inflight = null
  })

  return inflight
}

export async function getAccessToken(): Promise<string | null> {
  const active = await ensureSession()
  return active?.accessToken ?? null
}

/** Start a new anonymous identity (new device id and session). */
export function resetIdentity() {
  clearSession()
  try {
    localStorage.removeItem(DEVICE_KEY)
  } catch {
    // ignore
  }
  authState.ready = false
  authState.error = ''
  return ensureSession()
}
