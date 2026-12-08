<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { X } from '@lucide/vue'

withDefaults(defineProps<{ title?: string; wide?: boolean }>(), { wide: false })
const emit = defineEmits<{ close: [] }>()

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => {
  document.addEventListener('keydown', onKey)
  document.body.style.overflow = 'hidden'
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div class="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" @click="$emit('close')" />
      <div
        class="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[var(--line)] bg-[var(--card)] shadow-2xl sm:rounded-2xl"
        :class="wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'"
        role="dialog"
        aria-modal="true"
      >
        <header
          class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3"
        >
          <h2 class="text-base font-bold">{{ title }}</h2>
          <button
            type="button"
            class="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            :aria-label="$t('common.close')"
            @click="$emit('close')"
          >
            <X :size="18" />
          </button>
        </header>
        <div class="overflow-y-auto px-4 py-4">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="border-t border-[var(--line)] px-4 py-3">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>
