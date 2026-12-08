<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{ code?: string | null; name?: string | null; size?: number }>(),
  { size: 16 },
)

const failed = ref(false)
watch(
  () => props.code,
  () => {
    failed.value = false
  },
)

const normalized = computed(() => {
  const code = (props.code ?? '').trim().toLowerCase()
  if (code === 'en') return 'gb-eng'
  if (code === 'sc') return 'gb-sct'
  if (code === 'wa') return 'gb-wls'
  return code
})

const valid = computed(() => /^[a-z]{2}(-[a-z]{3})?$/.test(normalized.value) && normalized.value !== 'wo')
const src = computed(() => (valid.value ? `https://flagcdn.com/${normalized.value}.svg` : ''))
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-sm bg-slate-100 dark:bg-slate-800"
    :style="{ width: `${size * 1.4}px`, height: `${size}px` }"
    :title="name ?? code ?? ''"
  >
    <img
      v-if="src && !failed"
      :src="src"
      :alt="name ?? code ?? ''"
      class="h-full w-full object-cover"
      loading="lazy"
      decoding="async"
      @error="failed = true"
    />
    <span v-else-if="valid" class="text-[9px] font-semibold uppercase muted">
      {{ (code ?? '?').slice(0, 2) }}
    </span>
  </span>
</template>
