<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{ id?: number | null; name: string; size?: number }>(),
  { size: 28 },
)

const failed = ref(false)
watch(
  () => props.id,
  () => {
    failed.value = false
  },
)

const src = computed(() =>
  props.id ? `https://media.api-sports.io/football/teams/${props.id}.png` : '',
)
const initials = computed(() =>
  props.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase(),
)
const hue = computed(() => {
  let hash = 0
  for (const char of props.name) hash = (hash * 31 + char.charCodeAt(0)) % 360
  return hash
})
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :title="name"
  >
    <img
      v-if="src && !failed"
      :src="src"
      :alt="name"
      class="h-full w-full object-contain"
      loading="lazy"
      decoding="async"
      @error="failed = true"
    />
    <span
      v-else
      class="text-[0.55em] font-bold text-white"
      :style="{
        fontSize: `${Math.max(8, size * 0.32)}px`,
        background: `hsl(${hue} 45% 42%)`,
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }"
    >
      {{ initials }}
    </span>
  </span>
</template>
