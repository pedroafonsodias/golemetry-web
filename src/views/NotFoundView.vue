<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="card mx-auto mt-10 max-w-md p-8 text-center">
    <p class="text-4xl font-black">404</p>
    <p class="mt-2 text-sm muted">{{ $t('common.pageNotFound') }}</p>
    <RouterLink :to="{ name: 'home' }" class="btn btn-primary mt-4">
      {{ $t('nav.today') }}
    </RouterLink>
  </div>
</template>
