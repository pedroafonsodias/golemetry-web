<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { X } from '@lucide/vue'

withDefaults(defineProps<{ title?: string; wide?: boolean }>(), { wide: false })
const emit = defineEmits<{ close: [] }>()
const titleId = useId()
const dialog = ref<HTMLElement | null>(null)
let previousFocus: HTMLElement | null = null

function focusable(): HTMLElement[] {
  const root = dialog.value
  if (!root) return []
  return [...root.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )].filter((element) => element.offsetParent !== null)
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    emit('close')
    return
  }
  if (event.key !== 'Tab') return
  const items = focusable()
  if (!items.length) {
    event.preventDefault()
    dialog.value?.focus()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement as HTMLElement | null
  if (event.shiftKey && (active === first || !dialog.value?.contains(active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || !dialog.value?.contains(active))) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  previousFocus = document.activeElement as HTMLElement | null
  document.addEventListener('keydown', onKey)
  document.body.style.overflow = 'hidden'
  const first = focusable()[0] ?? dialog.value
  first?.focus()
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
  previousFocus?.focus?.()
})
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div class="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" @click="$emit('close')" />
      <div
        ref="dialog"
        class="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[var(--line)] bg-[var(--card)] shadow-2xl sm:rounded-2xl"
        :class="wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'"
        role="dialog"
        aria-modal="true"
        :aria-label="title || undefined"
        :aria-labelledby="title ? titleId : undefined"
        tabindex="-1"
      >
        <header
          class="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3"
        >
          <h2 :id="titleId" class="text-base font-bold">{{ title }}</h2>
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
