<script setup lang="ts">
import { ADS } from '@/config/ads'
import { setAdsConsent, settings } from '@/store'

function choose(value: 'accepted' | 'declined') {
  setAdsConsent(value)
}
</script>

<template>
  <div
    v-if="ADS.enabled && settings.adsConsent === null"
    class="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-4"
  >
    <div class="card mx-auto flex max-w-xl flex-col gap-3 p-4 shadow-xl">
      <div>
        <p class="text-sm font-semibold">{{ $t('ads.consentTitle') }}</p>
        <p class="mt-1 text-xs muted">{{ $t('ads.consentText') }}</p>
      </div>
      <div class="flex gap-2">
        <button class="btn btn-primary flex-1" type="button" @click="choose('accepted')">
          {{ $t('ads.accept') }}
        </button>
        <button class="btn btn-ghost flex-1" type="button" @click="choose('declined')">
          {{ $t('ads.decline') }}
        </button>
      </div>
    </div>
  </div>
</template>
