<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{ id?: number | null; name?: string | null; size?: number }>(),
  { size: 16 },
)

const failed = ref(false)
watch(
  () => props.id,
  () => {
    failed.value = false
  },
)

const src = computed(() =>
  props.id ? `https://media.api-sports.io/football/leagues/${props.id}.png` : '',
)
</script>

<template>
  <img
    v-if="src && !failed"
    :src="src"
    :alt="name ?? ''"
    class="shrink-0 object-contain"
    :style="{ width: `${size}px`, height: `${size}px` }"
    loading="lazy"
    decoding="async"
    @error="failed = true"
  />
</template>
