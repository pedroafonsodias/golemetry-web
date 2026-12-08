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
  /** Auto ads: Google places the units; no manual <ins> slots are rendered. */
  autoAds: true,
  client: import.meta.env.VITE_ADSENSE_CLIENT || 'ca-pub-4469564826374044',
  // One fallback slot until the real ad units exist; each placement can be
  // given its own unit without touching the component.
  slots: {
    home: import.meta.env.VITE_ADSENSE_SLOT_HOME || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    matches: import.meta.env.VITE_ADSENSE_SLOT_MATCHES || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    ai: import.meta.env.VITE_ADSENSE_SLOT_AI || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    bets: import.meta.env.VITE_ADSENSE_SLOT_BETS || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
    rewarded: import.meta.env.VITE_ADSENSE_SLOT_REWARDED || import.meta.env.VITE_ADSENSE_SLOT || '0000000000',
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
