import { ADS } from '@/config/ads'

const SCRIPT_ID = 'golemetry-ad-provider'

/** Provider script URL for the current configuration, or '' when not ready. */
export function adScriptSource(): string {
  if (!ADS.enabled || !ADS.providerReady) return ''
  if (ADS.provider === 'adsense') {
    return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.client)}`
  }
  return ADS.provider === 'ezoic' ? ADS.ezoic.scriptUrl : ADS.generic.scriptUrl
}

export function loadAdProviderScript(): boolean {
  const src = adScriptSource()
  if (!src) return false
  if (document.getElementById(SCRIPT_ID)) return true
  const script = document.createElement('script')
  script.id = SCRIPT_ID
  script.async = true
  if (ADS.provider === 'adsense') script.crossOrigin = 'anonymous'
  if (ADS.provider === 'ezoic' && ADS.ezoic.siteId) {
    script.dataset.ezoicSiteId = ADS.ezoic.siteId
  }
  script.src = src
  document.head.appendChild(script)
  return true
}

/** Remove provider markup so a Remove-ads purchase or consent withdrawal stops ads. */
export function unloadAdProvider(): void {
  document.getElementById(SCRIPT_ID)?.remove()
  document.getElementById('golemetry-adsense')?.remove()
  for (const slot of document.querySelectorAll('ins.adsbygoogle, [id^="golemetry-ad-"]')) {
    slot.remove()
  }
  for (const frame of document.querySelectorAll(
    'iframe[src*="googlesyndication.com"], iframe[src*="doubleclick.net"], iframe[src*="ezoic"]',
  )) {
    frame.remove()
  }
  window.adsbygoogle = []
}
