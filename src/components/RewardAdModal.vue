<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AdSlot from './AdSlot.vue'
import Modal from './Modal.vue'
import { ADS } from '@/config/ads'
import { setAdsConsent, settings } from '@/store'
import { closeReward, unlockState, unlockToday } from '@/lib/unlock'

const remaining = ref(0)
const unfilled = ref(false)
let timer: number | undefined
let statusTimer: number | undefined

const consentAccepted = computed(() => settings.adsConsent === 'accepted')
const consentRequired = computed(
  () => ADS.enabled && !settings.adsRemoved && !consentAccepted.value,
)
const adAvailable = computed(
  () => ADS.enabled && !settings.adsRemoved && consentAccepted.value,
)
const rewardedConfigured = computed(() => {
  const slot = ADS.slots.rewarded
  return !!slot && slot !== '0000000000'
})
// Builds without ads, or a device that removed ads, wait only a second: there
// is no ad to show, so the gate falls back to a simple timed unlock.
const noAdMode = computed(() => !ADS.enabled || settings.adsRemoved)
const canContinue = computed(() => {
  if (consentRequired.value) return false
  if (!noAdMode.value && !adAvailable.value) return false
  return remaining.value <= 0
})

function stopTimer() {
  if (timer !== undefined) {
    window.clearInterval(timer)
    timer = undefined
  }
  if (statusTimer !== undefined) {
    window.clearTimeout(statusTimer)
    statusTimer = undefined
  }
}

function checkAdStatus() {
  const slot = ADS.slots.rewarded
  const element = document.querySelector(
    `ins.adsbygoogle[data-ad-slot="${slot}"]`,
  ) as HTMLElement | null
  unfilled.value = !element || element.dataset.adStatus === 'unfilled'
}

function startTimer() {
  stopTimer()
  if (consentRequired.value) {
    remaining.value = 0
    return
  }
  // AdSense has no rewarded format: show an ad unit and a short timer. A true
  // rewarded unit can replace this when an Ad Manager/rewarded network exists.
  remaining.value = noAdMode.value ? 1 : 5
  unfilled.value = false
  if (adAvailable.value && rewardedConfigured.value) {
    statusTimer = window.setTimeout(checkAdStatus, 5000)
  }
  timer = window.setInterval(() => {
    if (remaining.value > 0) {
      remaining.value -= 1
    } else {
      stopTimer()
    }
  }, 1000)
}

watch(
  [() => unlockState.rewardOpen, () => settings.adsConsent],
  ([open]) => {
    if (open) startTimer()
    else stopTimer()
  },
  { immediate: true },
)

function acceptConsent() {
  setAdsConsent('accepted')
}

function finish() {
  if (!canContinue.value) return
  unlockToday()
}
</script>

<template>
  <Modal
    v-if="unlockState.rewardOpen"
    :title="consentRequired ? $t('unlock.todayTitle') : $t('ads.label')"
    @close="closeReward"
  >
    <div v-if="consentRequired" class="space-y-3 text-center">
      <p class="text-sm leading-relaxed muted">{{ $t('unlock.acceptToUnlock') }}</p>
      <button type="button" class="btn btn-primary w-full" @click="acceptConsent">
        {{ $t('ads.accept') }}
      </button>
    </div>

    <div v-else class="space-y-3 text-center">
      <p class="text-xs leading-relaxed muted">{{ $t('unlock.adHint') }}</p>

      <div
        v-if="adAvailable && rewardedConfigured"
        class="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]"
      >
        <AdSlot slot="rewarded" manual />
      </div>
      <div
        v-else-if="adAvailable"
        class="flex min-h-[170px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-container-low)] px-4 py-5 text-center"
      >
        <span class="text-[10px] font-semibold uppercase tracking-wider muted">
          {{ $t('ads.label') }}
        </span>
        <span class="text-xs muted">{{ $t('unlock.rewardedPlaceholder') }}</span>
      </div>
      <p
        v-else
        class="rounded-xl bg-[var(--surface-container)] p-4 text-xs leading-relaxed muted"
      >
        {{ $t('unlock.noAd') }}
      </p>

      <p v-if="unfilled" class="text-[11px] leading-relaxed muted">
        {{ $t('unlock.noFill') }}
      </p>
      <p v-if="remaining > 0" class="text-xs font-semibold">
        {{ $t('unlock.continueIn', { seconds: remaining }) }}
      </p>
      <button
        type="button"
        class="btn btn-primary w-full"
        :disabled="!canContinue"
        @click="finish"
      >
        {{ $t('unlock.continue') }}
      </button>
    </div>
  </Modal>
</template>
