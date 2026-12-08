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
  // One AdSense script for both Auto ads and the manual reward unit. The
  // AdSense head tag rejects custom data-* attributes, so use an id.
  if (document.getElementById('golemetry-adsense')) return

  const script = document.createElement('script')
  script.id = 'golemetry-adsense'
  script.async = true
  script.crossOrigin = 'anonymous'
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.client)}`
  document.head.appendChild(script)
}

watch(() => [settings.adsConsent, settings.adsRemoved], load, { immediate: true })
</script>

<template>
  <span class="hidden" aria-hidden="true" />
</template>
