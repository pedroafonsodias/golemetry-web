<script setup lang="ts">
defineProps<{
  modelValue: string
  options: { value: string; label: string; icon?: unknown }[]
  size?: 'sm' | 'md'
}>()
defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <div
    class="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-[var(--surface-container)] p-1 no-scrollbar"
    role="group"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-pressed="modelValue === option.value"
      class="inline-flex shrink-0 items-center gap-1.5 rounded-lg font-semibold transition-colors"
      :class="[
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
        modelValue === option.value
          ? 'bg-secondary-container text-on-secondary-container'
          : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]',
      ]"
      @click="$emit('update:modelValue', option.value)"
    >
      <component :is="option.icon" v-if="option.icon" :size="size === 'sm' ? 13 : 15" />
      {{ $t(option.label) }}
    </button>
  </div>
</template>
