<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppShell from '@/components/AppShell.vue'
import AutoAds from '@/components/AutoAds.vue'
import RewardAdModal from '@/components/RewardAdModal.vue'
import ConsentBanner from '@/components/ConsentBanner.vue'
import { completeRemoveAdsPurchase } from '@/lib/purchase'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const notice = ref('')
let noticeTimer: number | undefined

function showNotice(message: string) {
  notice.value = message
  if (noticeTimer !== undefined) window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => {
    notice.value = ''
    noticeTimer = undefined
  }, 8000)
}

function clearPurchaseQuery() {
  const query = { ...route.query }
  delete query.purchase
  delete query.session_id
  void router.replace({ path: route.path, query, hash: route.hash })
}

onMounted(async () => {
  // The root mounts before the router resolves the initial URL, so route.query
  // would otherwise be empty on a Stripe redirect.
  await router.isReady()
  const purchase = typeof route.query.purchase === 'string' ? route.query.purchase : ''
  const sessionId = typeof route.query.session_id === 'string' ? route.query.session_id : ''
  if (purchase !== 'success' || !sessionId) return

  // Consume the redirect once; a refresh should not re-run the confirmation.
  clearPurchaseQuery()
  showNotice(t('settings.removeAdsChecking'))
  const result = await completeRemoveAdsPurchase(sessionId)
  showNotice(
    result === 'active'
      ? t('settings.removeAdsPurchased')
      : result === 'pending'
        ? t('settings.removeAdsPending')
        : t('settings.removeAdsError'),
  )
})
</script>

<template>
  <AppShell>
    <RouterView />
  </AppShell>
  <AutoAds />
  <RewardAdModal />
  <ConsentBanner />
  <div
    v-if="notice"
    class="pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center px-3 pt-[calc(0.75rem+env(safe-area-inset-top))]"
  >
    <p
      class="rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg"
      role="status"
      aria-live="polite"
    >
      {{ notice }}
    </p>
  </div>
</template>
