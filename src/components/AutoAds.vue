<script setup lang="ts">
import { watch } from 'vue'
import { ADS } from '@/config/ads'
import { settings } from '@/store'

/**
 * Google Auto ads: the same script tag AdSense provides, injected after the
 * consent choice so nothing is requested before the user accepts (or when ads
 * are disabled/removed). Auto ads place themselves; no manual <ins> slots are
 * created in this mode.
 */
function load() {
  if (!ADS.enabled || settings.adsRemoved || settings.adsConsent !== 'accepted') return
  if (document.querySelector('script[data-golemetry-auto-ads]')) return

  const script = document.createElement('script')
  script.async = true
  script.crossOrigin = 'anonymous'
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.client)}`
  script.dataset.golemetryAutoAds = '1'
  document.head.appendChild(script)
}

watch(() => [settings.adsConsent, settings.adsRemoved], load, { immediate: true })
</script>

<template>
  <span class="hidden" aria-hidden="true" />
</template>
