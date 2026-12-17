/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string
  readonly VITE_AD_PROVIDER?: string
  readonly VITE_AD_SCRIPT_URL?: string
  readonly VITE_EZOIC_SITE_ID?: string
  readonly VITE_AD_AUTO_ADS?: string
  readonly VITE_ADSENSE_CLIENT?: string
  readonly VITE_ADSENSE_SLOT?: string
  readonly VITE_ADS_ENABLED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
