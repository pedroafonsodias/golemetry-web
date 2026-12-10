import { confirmCheckout, createCheckout, getEntitlement } from '@/api/billing'
import { ensureSession } from '@/api/auth'
import { beginCognitoLogin } from '@/lib/cognito'
import { applyAccount, applyRemoveAds, settings, syncEntitlement } from '@/store'

export type PurchaseResult = 'active' | 'pending' | 'error'
export type PurchaseStart = 'redirect' | 'login' | 'unavailable'

/**
 * Start Stripe Checkout with the anonymous user id attached. The purchase is
 * only for a linked account, so an anonymous visitor is sent through Cognito
 * first; the callback resumes this flow automatically.
 */
export async function startRemoveAdsPurchase(options: {
  skipAccountCheck?: boolean
} = {}): Promise<PurchaseStart> {
  const session = await ensureSession().catch(() => null)
  if (!session?.userId) return 'unavailable'
  if (!options.skipAccountCheck) {
    try {
      const entitlement = await getEntitlement()
      applyAccount(entitlement.accountId ?? '', entitlement.email ?? '', !!entitlement.linked)
      applyRemoveAds(entitlement.adsRemoved)
      if (!entitlement.linked || !entitlement.accountId) {
        await beginCognitoLogin({
          returnTo: `${window.location.pathname}${window.location.search}`,
          pendingPurchase: true,
        })
        return 'login'
      }
    } catch {
      return 'unavailable'
    }
  }
  try {
    const checkout = await createCheckout()
    if (!checkout.url || !checkout.url.startsWith('https://checkout.stripe.com/')) {
      return 'unavailable'
    }
    window.location.assign(checkout.url)
    return 'redirect'
  } catch {
    return 'unavailable'
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Called on the ?purchase=success redirect. Confirms the Checkout Session with
 * the backend, then polls the entitlement briefly in case the webhook is slower
 * than the redirect. Never unlocks from the query string alone.
 */
export async function completeRemoveAdsPurchase(sessionId: string): Promise<PurchaseResult> {
  let pending = false
  try {
    const confirmed = await confirmCheckout(sessionId)
    if (confirmed.adsRemoved) {
      applyRemoveAds(true)
      return 'active'
    }
    if (confirmed.pending) pending = true
  } catch {
    // The webhook may still have granted it; fall through to polling.
  }
  for (let attempt = 0; attempt < 15; attempt++) {
    await sleep(2000)
    if (await syncEntitlement()) return 'active'
  }
  if (settings.adsRemoved) return 'active'
  return pending ? 'pending' : 'error'
}
