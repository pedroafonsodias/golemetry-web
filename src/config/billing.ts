/**
 * Billing configuration for the web "Remove ads" purchase.
 *
 * The backend creates a Stripe Checkout Session for the linked account, so the
 * price and the buyer/account ids are fixed server-side; the browser only
 * receives the hosted Checkout URL.
 *
 * Price: 1,19 EUR, matching the Google Play one-time product used by the
 * Android app.
 */
const configuredPrice = Number(import.meta.env.VITE_STRIPE_REMOVE_ADS_PRICE || '1.19')

export const BILLING = {
  enabled: true,
  price: Number.isFinite(configuredPrice) && configuredPrice > 0 ? configuredPrice : 1.19,
  currency: 'EUR',
  productId: 'golemetry_remove_ads',
} as const
