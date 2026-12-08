/**
 * Billing configuration for the web "Remove ads" purchase.
 *
 * The Stripe Payment Link is public (it is just a checkout page), so it is safe
 * in the bundle. The buyer's anonymous user id is appended as
 * `client_reference_id`; the backend verifies the resulting Checkout Session
 * before it grants the entitlement.
 *
 * Price: 1,19 EUR, matching the Google Play one-time product used by the
 * Android app. Override with VITE_STRIPE_REMOVE_ADS_LINK if the link changes.
 */
export const BILLING = {
  enabled: true,
  paymentLink:
    import.meta.env.VITE_STRIPE_REMOVE_ADS_LINK ||
    'https://buy.stripe.com/fZucMXbsg3ut38AbkcfUQ00',
  price: Number(import.meta.env.VITE_STRIPE_REMOVE_ADS_PRICE || '1.19'),
  currency: 'EUR',
  productId: 'golemetry_remove_ads',
} as const
