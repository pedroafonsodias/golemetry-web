/**
 * Shared Nexumbra Cognito Hosted UI. The client id is public (no secret).
 * Google and email/password are both enabled on the pool.
 */
const origin =
  typeof window !== 'undefined'
    ? window.location.origin
    : 'https://golemetry-web.nexumbra.eu'

export const COGNITO = {
  clientId:
    import.meta.env.VITE_COGNITO_CLIENT_ID || '4hh5iarn0280m3chdr7psjtcfe',
  domain: import.meta.env.VITE_COGNITO_DOMAIN || 'https://auth.nexumbra.eu',
  redirectUri:
    import.meta.env.VITE_COGNITO_REDIRECT_URI || `${origin}/auth/callback`,
  scopes: 'openid email profile',
} as const
