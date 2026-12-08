<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, ExternalLink, RotateCcw } from '@lucide/vue'
import Segmented from '@/components/Segmented.vue'
import { ADS } from '@/config/ads'
import { BILLING } from '@/config/billing'
import { authState, resetIdentity } from '@/api/auth'
import { beginCognitoLogin } from '@/lib/cognito'
import { startRemoveAdsPurchase } from '@/lib/purchase'
import { SUPPORTED_LOCALES, type AppLocale } from '@/i18n'
import {
  leagueOptions,
  loadCore,
  resetLocalData,
  setLanguage,
  setTheme,
  settings,
  state,
  syncEntitlement,
  toggleFavorite,
} from '@/store'

const languageNames: Record<AppLocale, string> = {
  en: 'English',
  pt: 'Português',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  nl: 'Nederlands',
}

const themeOptions = [
  { value: 'light', label: 'common.light' },
  { value: 'dark', label: 'common.dark' },
  { value: 'system', label: 'common.system' },
]

function confirmReset() {
  if (confirm('Reset local data?')) resetLocalData()
}

async function newIdentity() {
  await resetIdentity().catch(() => null)
  await loadCore(true)
}

const buying = ref(false)
const purchaseNotice = ref('')
const accountLabel = computed(
  () => settings.accountEmail || settings.accountId || '',
)
const priceLabel = computed(() =>
  new Intl.NumberFormat(settings.lang, {
    style: 'currency',
    currency: BILLING.currency,
  }).format(BILLING.price),
)

async function buyRemoveAds() {
  purchaseNotice.value = ''
  buying.value = true
  const started = await startRemoveAdsPurchase().catch(() => 'unavailable' as const)
  buying.value = false
  if (started === 'unavailable') purchaseNotice.value = 'settings.removeAdsUnavailable'
}

async function signIn() {
  await beginCognitoLogin({
    returnTo: `${window.location.pathname}${window.location.search}`,
  }).catch(() => {
    purchaseNotice.value = 'settings.loginFailed'
  })
}

async function restoreRemoveAds() {
  purchaseNotice.value = ''
  buying.value = true
  const active = await syncEntitlement()
  buying.value = false
  purchaseNotice.value = active
    ? 'settings.removeAdsPurchased'
    : 'settings.removeAdsError'
}
</script>

<template>
  <div class="space-y-3">
    <header>
      <h1 class="text-2xl font-black tracking-tight">{{ $t('settings.title') }}</h1>
      <p class="text-xs muted">{{ $t('settings.aboutText') }}</p>
    </header>

    <section class="card space-y-3 p-4">
      <h2 class="text-sm font-bold">{{ $t('settings.language') }}</h2>
      <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        <button
          v-for="locale in SUPPORTED_LOCALES"
          :key="locale"
          type="button"
          class="flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold"
          :class="
            settings.lang === locale
              ? 'border-primary bg-primary-container text-on-primary-container'
              : 'border-[var(--line)] muted'
          "
          @click="setLanguage(locale)"
        >
          {{ languageNames[locale] }}
          <Check v-if="settings.lang === locale" :size="14" />
        </button>
      </div>
    </section>

    <section class="card space-y-3 p-4">
      <h2 class="text-sm font-bold">{{ $t('settings.theme') }}</h2>
      <Segmented
        :model-value="settings.theme"
        :options="themeOptions"
        @update:model-value="setTheme($event as 'light' | 'dark' | 'system')"
      />
    </section>

    <section class="card space-y-2 p-4">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-bold">{{ $t('settings.favorites') }}</h2>
        <span class="text-[10px] muted">{{ settings.favorites.length }}</span>
      </div>
      <p class="text-[11px] muted">{{ $t('settings.favoriteHint') }}</p>
      <p v-if="!leagueOptions.length" class="text-xs muted">{{ $t('settings.noLeagues') }}</p>
      <div v-else class="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
        <button
          v-for="league in leagueOptions"
          :key="league.leagueId"
          type="button"
          class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs"
          :class="
            settings.favorites.includes(league.leagueId)
              ? 'bg-primary-container font-semibold text-on-primary-container'
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
          "
          @click="toggleFavorite(league.leagueId)"
        >
          <span
            class="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
            :class="
              settings.favorites.includes(league.leagueId)
                ? 'border-primary bg-primary text-on-primary'
                : 'border-[var(--line)]'
            "
          >
            <Check v-if="settings.favorites.includes(league.leagueId)" :size="10" />
          </span>
          <span class="min-w-0 truncate">{{ league.league }}</span>
        </button>
      </div>
    </section>

    <section class="card space-y-2 p-4">
      <h2 class="text-sm font-bold">{{ $t('settings.api') }}</h2>
      <p class="text-[11px] leading-relaxed muted">{{ $t('settings.apiProxied') }}</p>
      <code class="block rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] dark:bg-slate-800">{{ settings.apiBase }}</code>
    </section>

    <section class="card space-y-2 p-4">
      <h2 class="text-sm font-bold">{{ $t('settings.session') }}</h2>
      <p class="text-[11px] leading-relaxed muted">{{ $t('settings.sessionNote') }}</p>
      <div class="flex flex-wrap items-center gap-2">
        <code class="rounded-lg bg-slate-100 px-2 py-1 text-[11px] dark:bg-slate-800">{{ authState.userId || '—' }}</code>
        <button type="button" class="btn btn-ghost !px-2.5 !py-1.5 text-[11px]" @click="newIdentity">
          {{ $t('settings.newIdentity') }}
        </button>
      </div>
      <p v-if="authState.error" class="text-[11px] text-amber-600 dark:text-amber-400">
        {{ $t('settings.sessionUnavailable') }}
      </p>
    </section>

    <section class="card space-y-2 p-4">
      <h2 class="text-sm font-bold">{{ $t('settings.ads') }}</h2>
      <p class="text-[11px] leading-relaxed muted">{{ $t('settings.adsNote') }}</p>
      <div class="flex flex-wrap items-center gap-2 text-[11px]">
        <span class="pill bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          AdSense: {{ ADS.enabled ? 'on' : 'off' }}
        </span>
        <span class="pill bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          Consent: {{ settings.adsConsent ?? 'unset' }}
        </span>
        <span class="pill bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          Auto ads: {{ ADS.autoAds ? 'on' : 'off' }}
        </span>
        <span class="pill max-w-full break-all whitespace-normal bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          AdMob: {{ ADS.admob.banner }}
        </span>
      </div>
    </section>

    <section v-if="BILLING.enabled" class="card space-y-2 p-4">
      <h2 class="text-sm font-bold">{{ $t('settings.removeAdsTitle') }}</h2>
      <div v-if="accountLabel" class="rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] dark:bg-slate-800/60">
        <span class="font-semibold">{{ $t('settings.accountSignedIn', { email: accountLabel }) }}</span>
      </div>
      <div v-else class="space-y-1.5">
        <p class="text-[10px] leading-relaxed muted">{{ $t('settings.accountHint') }}</p>
        <button
          type="button"
          class="btn btn-ghost self-start !px-2.5 !py-1.5 text-[11px]"
          @click="signIn"
        >
          {{ $t('settings.accountSignIn') }}
        </button>
      </div>
      <template v-if="settings.adsRemoved">
        <p class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          {{ $t('settings.removeAdsPurchased') }}
        </p>
        <button
          type="button"
          class="btn btn-ghost self-start !px-2.5 !py-1.5 text-[11px]"
          :disabled="buying"
          @click="restoreRemoveAds"
        >
          {{ $t('settings.removeAdsRestore') }}
        </button>
      </template>
      <template v-else>
        <p class="text-[11px] leading-relaxed muted">{{ $t('settings.removeAdsText') }}</p>
        <p class="text-[10px] leading-relaxed muted">{{ $t('settings.removeAdsDeviceNote') }}</p>
        <button
          type="button"
          class="btn btn-primary w-full"
          :disabled="buying"
          @click="buyRemoveAds"
        >
          {{ $t('settings.removeAdsBuy', { price: priceLabel }) }}
        </button>
        <button
          type="button"
          class="btn btn-ghost self-start !px-2.5 !py-1.5 text-[11px]"
          :disabled="buying"
          @click="restoreRemoveAds"
        >
          {{ $t('settings.removeAdsRestore') }}
        </button>
      </template>
      <p v-if="purchaseNotice" class="text-[11px] muted">{{ $t(purchaseNotice) }}</p>
    </section>

    <section class="card space-y-2 p-4">
      <h2 class="text-sm font-bold">{{ $t('settings.about') }}</h2>
      <p class="text-[11px] leading-relaxed muted">{{ $t('settings.privacyText') }}</p>
      <div class="flex flex-wrap gap-3 text-xs font-semibold">
        <a
          class="inline-flex items-center gap-1 text-primary"
          href="/privacy.html"
          target="_blank"
          rel="noreferrer"
        >
          {{ $t('ads.privacy') }} <ExternalLink :size="12" />
        </a>
        <a
          class="inline-flex items-center gap-1 text-primary"
          href="https://github.com/pedroafonsodias/golemetry-web"
          target="_blank"
          rel="noreferrer"
        >
          GitHub <ExternalLink :size="12" />
        </a>
        <a
          class="inline-flex items-center gap-1 text-brand-700 dark:text-brand-300"
          href="http://192.168.1.250:3000/pedro/golemetry-web"
          target="_blank"
          rel="noreferrer"
        >
          Gitea <ExternalLink :size="12" />
        </a>
        <span class="muted">{{ $t('settings.version') }} 1.0.0</span>
      </div>
    </section>

    <section class="card space-y-2 p-4">
      <h2 class="text-sm font-bold">{{ $t('settings.resetData') }}</h2>
      <p class="text-[11px] muted">{{ $t('settings.resetConfirm') }}</p>
      <button type="button" class="btn btn-ghost !text-rose-600" @click="confirmReset">
        <RotateCcw :size="14" /> {{ $t('settings.resetData') }}
      </button>
    </section>
  </div>
</template>
