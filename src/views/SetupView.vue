<script setup lang="ts">
import { computed, ref } from 'vue'
import { KeyRound, Loader2, Trophy } from '@lucide/vue'
import { setApiConfig, settings, state } from '@/store'

const base = ref(settings.apiBase)
const key = ref(settings.apiKey)
const submitting = ref(false)

const invalid = computed(() => state.errorKey === 'errors.unauthorized')

function connect() {
  if (!key.value.trim()) return
  submitting.value = true
  setApiConfig(base.value, key.value)
  window.setTimeout(() => (submitting.value = false), 1200)
}
</script>

<template>
  <div class="flex min-h-dvh items-center justify-center px-4 py-10">
    <div class="w-full max-w-md">
      <div class="mb-6 flex flex-col items-center text-center">
        <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-700 text-white">
          <Trophy :size="28" />
        </span>
        <h1 class="mt-3 text-2xl font-black tracking-tight">{{ $t('setup.title') }}</h1>
        <p class="mt-1 text-xs muted">{{ $t('setup.text') }}</p>
      </div>

      <form class="card space-y-3 p-5" @submit.prevent="connect">
        <label class="block text-xs font-semibold">
          {{ $t('setup.keyLabel') }}
          <div class="relative mt-1">
            <KeyRound :size="15" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 muted" />
            <input
              v-model="key"
              class="input !pl-9"
              type="password"
              autocomplete="off"
              autofocus
              required
            />
          </div>
        </label>

        <details class="text-xs">
          <summary class="cursor-pointer font-semibold muted">{{ $t('settings.apiBase') }}</summary>
          <input v-model="base" class="input mt-2" type="url" autocomplete="off" />
        </details>

        <p v-if="invalid" class="text-xs font-semibold text-rose-600 dark:text-rose-400">
          {{ $t('setup.invalid') }}
        </p>
        <p v-else-if="state.errorKey" class="text-xs font-semibold text-rose-600 dark:text-rose-400">
          {{ $t(state.errorKey) }}
        </p>

        <button class="btn btn-primary w-full" type="submit" :disabled="!key.trim() || submitting">
          <Loader2 v-if="submitting" :size="15" class="animate-spin" />
          {{ $t('setup.connect') }}
        </button>
        <p class="text-center text-[10px] muted">{{ $t('setup.help') }}</p>
      </form>
    </div>
  </div>
</template>
