<script setup lang="ts">
import { computed } from 'vue'
import { Heart } from '@lucide/vue'
import type { Prediction } from '@/api/types'
import {
  isPredictionCorrect,
  kickoffTime,
  predictionLabel,
  scoreOrXg,
} from '@/lib/model'
import CountryFlag from './CountryFlag.vue'
import Pill from './Pill.vue'
import TeamLogo from './TeamLogo.vue'

const props = defineProps<{
  prediction: Prediction
  rank: number
  bookmarked?: boolean
}>()
const emit = defineEmits<{ open: []; bookmark: [] }>()

const correct = computed(() => isPredictionCorrect(props.prediction))
const label = computed(() => predictionLabel(props.prediction))
const confidence = computed(() =>
  props.prediction.confidence == null
    ? null
    : `${Math.round(props.prediction.confidence * 100)}%`,
)
</script>

<template>
  <article
    class="card card-hover cursor-pointer px-3 py-3"
    role="button"
    tabindex="0"
    @click="emit('open')"
    @keydown.enter="emit('open')"
    @keydown.space.prevent="emit('open')"
  >
    <div class="flex items-center gap-1.5">
      <span
        class="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold text-on-primary"
      >
        #{{ rank }}
      </span>
      <CountryFlag
        :code="prediction.countryCode"
        :name="prediction.country"
        :size="14"
      />
      <span class="min-w-0 flex-1 truncate text-[11px] muted">
        {{ prediction.league }}
      </span>
      <span class="text-[11px] font-bold muted tabular">
        {{ kickoffTime(prediction) }}
      </span>
    </div>

    <div class="mt-2 flex items-center gap-2">
      <TeamLogo :id="prediction.homeTeamId" :name="prediction.homeTeam" :size="22" />
      <span class="min-w-0 flex-1 truncate text-sm font-bold">
        {{ prediction.homeTeam }}
      </span>
      <span class="shrink-0 px-2 text-sm font-bold text-primary tabular">
        {{ scoreOrXg(prediction) }}
      </span>
      <span class="min-w-0 flex-1 truncate text-right text-sm font-bold">
        {{ prediction.awayTeam }}
      </span>
      <TeamLogo :id="prediction.awayTeamId" :name="prediction.awayTeam" :size="22" />
    </div>

    <div class="mt-2 flex items-center gap-1.5">
      <div class="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
        <Pill v-if="label" variant="brand">{{ label }}</Pill>
        <Pill v-if="prediction.backfilled" variant="warning">
          {{ $t('match.backfilled') }}
        </Pill>
        <Pill v-if="correct === true" variant="success">{{ $t('common.correct') }}</Pill>
        <Pill v-else-if="correct === false" variant="danger">{{ $t('common.wrong') }}</Pill>
        <Pill v-if="confidence" variant="brand">{{ confidence }}</Pill>
      </div>
      <button
        type="button"
        class="shrink-0 rounded-full p-1 text-[var(--on-surface-variant)]"
        :aria-label="bookmarked ? $t('common.remove') : $t('common.save')"
        :aria-pressed="bookmarked"
        @click.stop="emit('bookmark')"
        @keydown.enter.stop
        @keydown.space.stop
      >
        <Heart
          :size="18"
          :fill="bookmarked ? 'currentColor' : 'none'"
          :class="bookmarked ? 'text-primary' : ''"
        />
      </button>
    </div>

    <p
      v-if="prediction.analysis"
      class="mt-1.5 line-clamp-2 text-[11px] leading-snug muted"
    >
      {{ prediction.analysis }}
    </p>
  </article>
</template>
