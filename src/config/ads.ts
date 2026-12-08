/**
 * Advertising configuration.
 *
 * AdMob is a mobile-only network: it cannot render inside a web page. The web
 * build uses Google AdSense / Ad Manager, and the AdMob IDs used by the Android
 * app are kept here as placeholders so both clients can be wired to the same ad
 * account later.
 *
 * Replace the placeholders when the real IDs exist. Nothing is requested while
 * `enabled` is false.
 */
export const ADS = {
  enabled: import.meta.env.VITE_ADS_ENABLED === 'true',
  provider: 'adsense' as const,
  client: import.meta.env.VITE_ADSENSE_CLIENT || 'ca-pub-0000000000000000',
  // One fallback slot until the real ad units exist; each placement can be
  // given its own unit without touching the component.
  slots: {
    home: import.meta.env.VITE_ADSENSE_SLOT_HOME || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    matches: import.meta.env.VITE_ADSENSE_SLOT_MATCHES || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    ai: import.meta.env.VITE_ADSENSE_SLOT_AI || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    bets: import.meta.env.VITE_ADSENSE_SLOT_BETS || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
  } as Record<string, string>,
  /** Android AdMob IDs (placeholders until the real units are created). */
  admob: {
    appId: 'ca-app-pub-0000000000000000~0000000000',
    banner: 'ca-app-pub-0000000000000000/0000000000',
    native: 'ca-app-pub-0000000000000000/0000000000',
    interstitial: 'ca-app-pub-0000000000000000/0000000000',
    rewarded: 'ca-app-pub-0000000000000000/0000000000',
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
