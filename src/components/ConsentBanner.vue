<script setup lang="ts">
import { ADS } from '@/config/ads'
import { setAdsConsent, settings } from '@/store'

function accept() {
  setAdsConsent('accepted')
}

function decline() {
  setAdsConsent('declined')
}
</script>

<template>
  <div
    v-if="ADS.enabled && ADS.providerReady && !settings.adsRemoved && settings.adsConsent === null"
    class="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-4"
  >
    <div class="card mx-auto flex max-w-xl flex-col gap-3 p-4 shadow-xl">
      <div>
        <p class="text-sm font-semibold">{{ $t('ads.consentTitle') }}</p>
        <p class="mt-1 text-xs muted">{{ $t('ads.consentText') }}</p>
        <a
          href="/privacy.html"
          target="_blank"
          rel="noreferrer"
          class="mt-1 inline-block text-[11px] font-semibold text-primary underline"
        >
          {{ $t('ads.privacy') }}
        </a>
      </div>
      <div class="flex gap-2">
        <button class="btn btn-ghost flex-1" type="button" @click="decline">
          {{ $t('ads.decline') }}
        </button>
        <button class="btn btn-primary flex-1" type="button" @click="accept">
          {{ $t('ads.accept') }}
        </button>
      </div>
    </div>
  </div>
</template>
