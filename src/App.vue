<script setup lang="ts">
import { RouterView } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import ConsentBanner from '@/components/ConsentBanner.vue'
import SetupView from '@/views/SetupView.vue'
import { settings } from '@/store'
</script>

<template>
  <SetupView v-if="!settings.apiKey" />
  <AppShell v-else>
    <RouterView />
  </AppShell>
  <ConsentBanner />
</template>
