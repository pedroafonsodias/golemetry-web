<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { ADS } from '@/config/ads'
import { settings } from '@/store'

const props = withDefaults(
  defineProps<{
    slot?: string
    format?: 'auto' | 'horizontal' | 'rectangle'
    /** Force a manual unit even when Auto ads are enabled. */
    manual?: boolean
  }>(),
  { slot: 'home', format: 'auto', manual: false },
)

const host = ref<HTMLElement>()

function ensureScript() {
  if (document.querySelector('script[data-golemetry-ads]')) return
  const script = document.createElement('script')
  script.async = true
  script.crossOrigin = 'anonymous'
  script.dataset.golemetryAds = '1'
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.client)}`
  document.head.appendChild(script)
}

async function render() {
  // Auto ads place themselves; manual <ins> units would duplicate them,
  // unless this slot explicitly asks for a manual unit.
  if (ADS.autoAds && !props.manual) return
  if (!ADS.enabled || settings.adsRemoved || settings.adsConsent !== 'accepted') return
  if (!host.value) return
  ensureScript()
  host.value.innerHTML = ''
  const ins = document.createElement('ins')
  ins.className = 'adsbygoogle'
  ins.style.display = 'block'
  ins.dataset.adClient = ADS.client
  ins.dataset.adSlot = ADS.slots[props.slot] ?? ADS.slots.home
  ins.dataset.adFormat = props.format
  ins.dataset.fullWidthResponsive = 'true'
  host.value.appendChild(ins)
  await nextTick()
  try {
    ;(window.adsbygoogle = window.adsbygoogle || []).push({})
  } catch {
    // Ad blockers and offline mode throw here; the slot simply stays empty.
  }
}

onMounted(render)
// Post-flush: the host only exists after the consent v-if has rendered.
watch(() => settings.adsConsent, render, { flush: 'post' })
watch(() => settings.adsRemoved, render, { flush: 'post' })
</script>

<template>
  <div v-if="!settings.adsRemoved">
    <div
      v-if="(manual || !ADS.autoAds) && ADS.enabled && settings.adsConsent === 'accepted'"
      ref="host"
      class="my-3"
    />
    <div
      v-else-if="ADS.showPlaceholder && !((manual || !ADS.autoAds) && ADS.enabled && settings.adsConsent === 'accepted')"
      class="my-3 flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-4 text-center dark:border-slate-700 dark:bg-slate-900/40"
    >
      <span class="text-[10px] font-semibold uppercase tracking-wider muted">
        {{ $t('ads.label') }}
      </span>
      <span class="text-xs muted">{{ $t('ads.placeholder') }}</span>
      <span class="text-[10px] muted">AdMob: {{ ADS.admob.banner }}</span>
    </div>
  </div>
</template>
