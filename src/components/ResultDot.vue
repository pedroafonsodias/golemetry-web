<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ result: boolean | null }>()
const title = computed(() =>
  props.result === true ? 'Won' : props.result === false ? 'Lost' : 'Pending',
)
</script>

<template>
  <span
    class="inline-block h-2 w-2 rounded-full"
    :class="
      result === true
        ? 'bg-emerald-500'
        : result === false
          ? 'bg-rose-500'
          : 'bg-slate-300 dark:bg-slate-600'
    "
    :title="title"
  />
</template>
