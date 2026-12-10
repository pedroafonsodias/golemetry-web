<script setup lang="ts">
import { computed } from 'vue'
import { Heart } from '@lucide/vue'
import type { Prediction } from '@/api/types'
import {
  hasPublicPrediction,
  isPredictionCorrect,
  kickoffTime,
  predictionLabel,
  scoreOrXg,
} from '@/lib/model'
import CountryFlag from './CountryFlag.vue'
import LeagueLogo from './LeagueLogo.vue'
import Pill from './Pill.vue'
import TeamLogo from './TeamLogo.vue'

const props = withDefaults(
  defineProps<{
    prediction: Prediction
    bookmarked?: boolean
    showLeague?: boolean
    showBookmark?: boolean
  }>(),
  { bookmarked: false, showLeague: true, showBookmark: true },
)

const emit = defineEmits<{ open: []; bookmark: [] }>()

const hasPick = computed(() => hasPublicPrediction(props.prediction))
const correct = computed(() =>
  hasPick.value ? isPredictionCorrect(props.prediction) : null,
)
const label = computed(() => predictionLabel(props.prediction))
const probabilities = computed(() => {
  if (!hasPick.value) return []
  const p = props.prediction
  return [
    p.homeWinProbability != null ? `1 ${Math.round(p.homeWinProbability * 100)}%` : null,
    p.drawProbability != null ? `X ${Math.round(p.drawProbability * 100)}%` : null,
    p.awayWinProbability != null ? `2 ${Math.round(p.awayWinProbability * 100)}%` : null,
  ].filter((value): value is string => !!value)
})
</script>

<template>
  <article
    class="card card-hover relative w-full cursor-pointer overflow-hidden px-3 py-3 pl-4 text-left"
    role="button"
    tabindex="0"
    @click="emit('open')"
    @keydown.enter="emit('open')"
    @keydown.space.prevent="emit('open')"
  >
    <span
      v-if="correct !== null"
      class="absolute inset-y-0 left-0 w-1"
      :style="{ background: correct ? 'var(--success)' : 'var(--error)' }"
    />

    <div class="flex items-center gap-1.5">
      <CountryFlag
        :code="prediction.countryCode"
        :name="prediction.country"
        :size="14"
      />
      <LeagueLogo :id="prediction.leagueId" :name="prediction.league" :size="14" />
      <span v-if="showLeague" class="min-w-0 flex-1 truncate text-xs muted">
        {{ prediction.league }}
      </span>
      <span v-else class="flex-1" />
      <span class="text-xs font-bold muted tabular">{{ kickoffTime(prediction) }}</span>
    </div>

    <div class="mt-2 flex items-center gap-2">
      <TeamLogo :id="prediction.homeTeamId" :name="prediction.homeTeam" :size="24" />
      <span class="min-w-0 flex-1 truncate text-sm font-bold">
        {{ prediction.homeTeam }}
      </span>
      <span class="shrink-0 px-2 text-sm font-bold text-primary tabular">
        {{ scoreOrXg(prediction) }}
      </span>
      <span class="min-w-0 flex-1 truncate text-right text-sm font-bold">
        {{ prediction.awayTeam }}
      </span>
      <TeamLogo :id="prediction.awayTeamId" :name="prediction.awayTeam" :size="24" />
    </div>

    <div class="mt-2 flex items-center gap-1.5">
      <div class="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
        <Pill v-if="hasPick" variant="brand">{{ label }}</Pill>
        <Pill v-else variant="neutral">{{ $t('match.noPrediction') }}</Pill>
        <Pill v-if="prediction.backfilled" variant="warning">
          {{ $t('match.backfilled') }}
        </Pill>
        <Pill v-if="correct === true" variant="success">{{ $t('common.correct') }}</Pill>
        <Pill v-else-if="correct === false" variant="danger">{{ $t('common.wrong') }}</Pill>
        <Pill
          v-for="probability in probabilities"
          :key="probability"
          variant="neutral"
        >
          {{ probability }}
        </Pill>
      </div>
      <button
        v-if="showBookmark"
        type="button"
        class="shrink-0 rounded-full p-1 text-[var(--on-surface-variant)]"
        :aria-label="bookmarked ? $t('common.remove') : $t('common.save')"
        :aria-pressed="bookmarked"
        @click.stop="emit('bookmark')"
        @keydown.enter.stop
        @keydown.space.stop
      >
        <Heart
          :size="17"
          :fill="bookmarked ? 'currentColor' : 'none'"
          :class="bookmarked ? 'text-primary' : ''"
        />
      </button>
    </div>
  </article>
</template>
