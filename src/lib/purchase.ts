import { confirmCheckout } from '@/api/billing'
import { ensureSession } from '@/api/auth'
import { BILLING } from '@/config/billing'
import { applyRemoveAds, settings, syncEntitlement } from '@/store'

export type PurchaseResult = 'active' | 'pending' | 'error'

function linkFor(userId: string): string {
  const url = new URL(BILLING.paymentLink)
  url.searchParams.set('client_reference_id', userId)
  return url.toString()
}

/**
 * Start Stripe Checkout with the anonymous user id attached. The payment is
 * fulfilment-neutral until the backend verifies the session/webhook.
 */
export async function startRemoveAdsPurchase(): Promise<boolean> {
  const session = await ensureSession().catch(() => null)
  if (!session?.userId) return false
  window.location.assign(linkFor(session.userId))
  return true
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
