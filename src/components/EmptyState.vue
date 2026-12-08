<script setup lang="ts">
import { Inbox } from '@lucide/vue'

withDefaults(
  defineProps<{ title?: string; text?: string; actionLabel?: string }>(),
  {},
)
defineEmits<{ action: [] }>()
</script>

<template>
  <div class="card flex flex-col items-center gap-3 px-6 py-10 text-center">
    <span class="rounded-full bg-slate-100 p-3 dark:bg-slate-800">
      <Inbox :size="22" class="muted" />
    </span>
    <div>
      <p class="font-semibold">{{ title }}</p>
      <p v-if="text" class="mt-1 text-sm muted">{{ text }}</p>
    </div>
    <button v-if="actionLabel" class="btn btn-soft" type="button" @click="$emit('action')">
      {{ actionLabel }}
    </button>
  </div>
</template>
