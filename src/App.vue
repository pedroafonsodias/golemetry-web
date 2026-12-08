<script setup lang="ts">
import { RouterView } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import ConsentBanner from '@/components/ConsentBanner.vue'
</script>

<template>
  <AppShell>
    <RouterView />
  </AppShell>
  <ConsentBanner />
</template>
