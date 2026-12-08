<script setup lang="ts">
defineProps<{ title: string; message: string; button: string }>()
defineEmits<{ unlock: [] }>()
</script>

<template>
  <div class="flex w-full justify-center px-3 py-6">
    <div class="card flex w-full max-w-md flex-col items-center gap-3 p-6 text-center">
      <h2 class="text-xl font-bold">{{ title }}</h2>
      <p class="text-sm leading-relaxed muted">{{ message }}</p>
      <button type="button" class="btn btn-primary" @click="$emit('unlock')">
        {{ button }}
      </button>
      <p class="text-[10px] muted">{{ $t('unlock.removeAdsNote') }}</p>
    </div>
  </div>
</template>
