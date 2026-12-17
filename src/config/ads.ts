/**
 * Advertising configuration.
 *
 * The web build is provider-agnostic. Ezoic is the default recommendation for
 * GoLemetry; AdSense/Ad Manager remains supported for a later re-approval.
 * AdMob is mobile-only and its IDs stay here only so both clients can point
 * at the same publisher account.
 *
 * Nothing is requested while `enabled` is false or the active provider has no
 * script configured. Consent is always required before any provider script is
 * injected, and content is never gated on watching or accepting ads.
 */
export type AdProvider = 'ezoic' | 'adsense' | 'generic'

const configuredProvider = import.meta.env.VITE_AD_PROVIDER || 'ezoic'
const provider: AdProvider = (['ezoic', 'adsense', 'generic'].includes(configuredProvider)
  ? configuredProvider
  : 'ezoic') as AdProvider
const adsenseClient = import.meta.env.VITE_ADSENSE_CLIENT || ''
const ezoicSiteId = import.meta.env.VITE_EZOIC_SITE_ID || ''
const scriptUrl = import.meta.env.VITE_AD_SCRIPT_URL || ''

export const ADS = {
  enabled: import.meta.env.VITE_ADS_ENABLED === 'true',
  provider,
  /** Auto placements: the network places the units; manual <ins> slots are skipped. */
  autoAds: import.meta.env.VITE_AD_AUTO_ADS !== 'false',
  /** AdSense publisher id (used only when provider === 'adsense'). */
  client: adsenseClient || 'ca-pub-4469564826374044',
  ezoic: {
    siteId: ezoicSiteId,
    /** The integration script URL copied from the Ezoic dashboard. */
    scriptUrl,
  },
  generic: { scriptUrl },
  /** Whether the selected provider has enough configuration to load. */
  providerReady:
    provider === 'adsense'
      ? Boolean(adsenseClient)
      : provider === 'ezoic'
        ? Boolean(scriptUrl)
        : Boolean(scriptUrl),
  // One fallback slot until the real ad units exist; each placement can be
  // given its own unit without touching the component.
  slots: {
    home: import.meta.env.VITE_ADSENSE_SLOT_HOME || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    matches: import.meta.env.VITE_ADSENSE_SLOT_MATCHES || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    ai: import.meta.env.VITE_ADSENSE_SLOT_AI || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    bets: import.meta.env.VITE_ADSENSE_SLOT_BETS || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    rewarded: import.meta.env.VITE_ADSENSE_SLOT_REWARDED || '5554416174',
  } as Record<string, string>,
  /** Android AdMob IDs (placeholders until the real units are created). */
  // Android AdMob units (public identifiers; not usable in a web page).
  // Kept here so both clients point at the same publisher account.
  admob: {
    appId: 'ca-app-pub-4469564826374044~3729551544',
    banner: 'ca-app-pub-4469564826374044/4770824299',
    native: 'ca-app-pub-4469564826374044/4770824299',
    interstitial: 'ca-app-pub-4469564826374044/7531520592',
    rewarded: 'ca-app-pub-4469564826374044/9537832879',
    appOpen: 'ca-app-pub-4469564826374044/9624590645',
  },
  /**
   * Show a labelled placeholder so the layout is visible. Development only by
   * default; set VITE_ADS_SHOW_PLACEHOLDER=true to show it in a disabled
   * production build as well.
   */
  showPlaceholder:
    import.meta.env.DEV || import.meta.env.VITE_ADS_SHOW_PLACEHOLDER === 'true',
}

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}
