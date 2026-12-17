<script setup lang="ts">
import { watch } from 'vue'
import { ADS } from '@/config/ads'
import { loadAdProviderScript, unloadAdProvider } from '@/lib/adProvider'
import { settings } from '@/store'

/**
 * Loads the configured ad provider (Ezoic by default, AdSense optional) only
 * after the visitor accepts ads. Content is never gated on this consent.
 */
function load() {
  if (!ADS.enabled || !ADS.providerReady || settings.adsRemoved || settings.adsConsent !== 'accepted') {
    return
  }
  loadAdProviderScript()
}

function unload() {
  unloadAdProvider()
}

watch(
  () => [settings.adsConsent, settings.adsRemoved],
  () => {
    if (ADS.enabled && !settings.adsRemoved && settings.adsConsent === 'accepted') load()
    else unload()
  },
  { immediate: true },
)
</script>

<template>
  <span class="hidden" aria-hidden="true" />
</template>
