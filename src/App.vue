<script setup lang="ts">
import { RouterView } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import AutoAds from '@/components/AutoAds.vue'
import RewardAdModal from '@/components/RewardAdModal.vue'
import ConsentBanner from '@/components/ConsentBanner.vue'
</script>

<template>
  <AppShell>
    <RouterView />
  </AppShell>
  <AutoAds />
  <RewardAdModal />
  <ConsentBanner />
</template>
