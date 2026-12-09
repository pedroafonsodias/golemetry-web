<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { linkAccount } from '@/api/billing'
import {
  clearPurchasePending,
  consumeCognitoCallback,
} from '@/lib/cognito'
import { startRemoveAdsPurchase } from '@/lib/purchase'
import { applyAccount, applyRemoveAds, syncUserData } from '@/store'

const router = useRouter()
const { t } = useI18n()
const error = ref(false)

onMounted(async () => {
  try {
    const result = await consumeCognitoCallback(window.location.search)
    const account = await linkAccount(result.idToken)
    applyAccount(account.accountId ?? '', account.email ?? '', true)
    applyRemoveAds(account.adsRemoved)
    await syncUserData('merge').catch(() => null)
    if (result.pendingPurchase) {
      clearPurchasePending()
      const started = await startRemoveAdsPurchase({ skipAccountCheck: true })
      if (started === 'redirect') return
    }
    await router.replace(result.returnTo)
  } catch {
    clearPurchasePending()
    error.value = true
  }
})
</script>

<template>
  <div class="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-3 p-4 text-center">
    <template v-if="!error">
      <div class="h-8 w-8 animate-spin rounded-full border-2 border-[var(--line)] border-t-primary" />
      <p class="text-sm font-semibold">{{ $t('settings.loginChecking') }}</p>
    </template>
    <template v-else>
      <h1 class="text-lg font-black">{{ $t('settings.accountTitle') }}</h1>
      <p class="text-sm muted">{{ $t('settings.loginFailed') }}</p>
      <RouterLink to="/settings" class="btn btn-primary mt-2">
        {{ $t('common.back') }}
      </RouterLink>
    </template>
  </div>
</template>
