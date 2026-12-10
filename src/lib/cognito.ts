import { COGNITO } from '@/config/cognito'

const VERIFIER_KEY = 'golemetry.cognito.verifier.v1'
const STATE_KEY = 'golemetry.cognito.state.v1'
const RETURN_KEY = 'golemetry.cognito.returnTo.v1'
const PENDING_KEY = 'golemetry.purchase.pending.v1'

function store(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    localStorage.setItem(key, value)
  }
}

function read(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function remove(key: string) {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

function base64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomToken(bytes = 32): string {
  const value = new Uint8Array(bytes)
  crypto.getRandomValues(value)
  return base64Url(value)
}

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

function safeReturnTo(value: string | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/settings'
  return value
}

export interface CognitoCallback {
  idToken: string
  returnTo: string
  pendingPurchase: boolean
}

/** Redirect to the shared Cognito Hosted UI with PKCE. */
export async function beginCognitoLogin(options: {
  returnTo?: string
  pendingPurchase?: boolean
} = {}): Promise<void> {
  const verifier = randomToken(48)
  const state = randomToken(24)
  const returnTo = safeReturnTo(
    options.returnTo ?? `${window.location.pathname}${window.location.search}`,
  )
  store(VERIFIER_KEY, verifier)
  store(STATE_KEY, state)
  store(RETURN_KEY, returnTo)
  if (options.pendingPurchase) store(PENDING_KEY, '1')
  else remove(PENDING_KEY)

  const params = new URLSearchParams({
    client_id: COGNITO.clientId,
    response_type: 'code',
    scope: COGNITO.scopes,
    redirect_uri: COGNITO.redirectUri,
    state,
    code_challenge_method: 'S256',
    code_challenge: await pkceChallenge(verifier),
  })
  window.location.assign(`${COGNITO.domain}/oauth2/authorize?${params.toString()}`)
}

/** Exchange the callback code for tokens; the caller forwards the ID token. */
export async function consumeCognitoCallback(search: string): Promise<CognitoCallback> {
  const params = new URLSearchParams(search)
  const error = params.get('error')
  if (error) {
    remove(VERIFIER_KEY)
    remove(STATE_KEY)
    throw new Error(params.get('error_description') || error)
  }
  const code = params.get('code') ?? ''
  const state = params.get('state') ?? ''
  const expectedState = read(STATE_KEY)
  const verifier = read(VERIFIER_KEY)
  const returnTo = safeReturnTo(read(RETURN_KEY))
  const pendingPurchase = read(PENDING_KEY) === '1'
  remove(VERIFIER_KEY)
  remove(STATE_KEY)
  remove(RETURN_KEY)
  if (!code || !state || !expectedState || state !== expectedState || !verifier) {
    throw new Error('invalid login response')
  }

  const response = await fetch(`${COGNITO.domain}/oauth2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: COGNITO.clientId,
      code,
      redirect_uri: COGNITO.redirectUri,
      code_verifier: verifier,
    }),
  })
  if (!response.ok) {
    throw new Error(`token exchange failed (${response.status})`)
  }
  const payload = (await response.json()) as { id_token?: string }
  if (!payload.id_token) throw new Error('no id token')
  return { idToken: payload.id_token, returnTo, pendingPurchase }
}

export function setPurchasePending() {
  store(PENDING_KEY, '1')
}

export function clearPurchasePending() {
  remove(PENDING_KEY)
}

export function isPurchasePending(): boolean {
  return read(PENDING_KEY) === '1'
}

export function clearCognitoState() {
  remove(VERIFIER_KEY)
  remove(STATE_KEY)
  remove(RETURN_KEY)
  remove(PENDING_KEY)
}
