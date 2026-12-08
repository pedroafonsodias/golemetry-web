<script setup lang="ts">
import { computed } from 'vue'
import { Bookmark, BookmarkCheck } from '@lucide/vue'
import type { Prediction } from '@/api/types'
import {
  hasFinished,
  hasPublicPrediction,
  isPredictionCorrect,
  predictionLabel,
  scoreOrXg,
} from '@/lib/model'
import CountryFlag from './CountryFlag.vue'
import Pill from './Pill.vue'
import StatusChip from './StatusChip.vue'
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

const correct = computed(() =>
  hasPublicPrediction(props.prediction) ? isPredictionCorrect(props.prediction) : null,
)
const label = computed(() => predictionLabel(props.prediction))
const finished = computed(() => hasFinished(props.prediction))
</script>

<template>
  <article
    class="card card-hover w-full cursor-pointer px-3 py-2.5 text-left"
    role="button"
    tabindex="0"
    @click="emit('open')"
    @keydown.enter="emit('open')"
    @keydown.space.prevent="emit('open')"
  >
    <div class="flex items-center gap-2">
      <StatusChip :prediction="prediction" />
      <template v-if="showLeague">
        <span class="min-w-0 flex-1 truncate text-[11px] font-medium muted">
          <CountryFlag :code="prediction.countryCode" :name="prediction.country" :size="10" class="mr-1 align-[-1px]" />
          {{ prediction.league }}
        </span>
      </template>
      <span v-else class="flex-1" />
      <button
        v-if="showBookmark"
        type="button"
        class="rounded-full p-1 text-slate-400 hover:text-brand-600"
        :aria-label="$t('common.save')"
        @click.stop="emit('bookmark')"
      >
        <BookmarkCheck v-if="bookmarked" :size="15" class="text-brand-600" />
        <Bookmark v-else :size="15" />
      </button>
    </div>

    <div class="mt-1.5 flex flex-col gap-1">
      <div class="flex items-center gap-2">
        <TeamLogo :id="prediction.homeTeamId" :name="prediction.homeTeam" :size="22" />
        <span class="min-w-0 flex-1 truncate text-[13px] font-semibold">
          {{ prediction.homeTeam }}
        </span>
        <span v-if="finished" class="tabular text-sm font-black">
          {{ prediction.homeGoals ?? prediction.homeScore ?? '–' }}
        </span>
      </div>
      <div class="flex items-center gap-2">
        <TeamLogo :id="prediction.awayTeamId" :name="prediction.awayTeam" :size="22" />
        <span class="min-w-0 flex-1 truncate text-[13px] font-semibold">
          {{ prediction.awayTeam }}
        </span>
        <span v-if="finished" class="tabular text-sm font-black">
          {{ prediction.awayGoals ?? prediction.awayScore ?? '–' }}
        </span>
      </div>
    </div>

    <div class="mt-2 flex flex-wrap items-center gap-1.5">
      <template v-if="hasPublicPrediction(prediction)">
        <Pill variant="brand">{{ label }} · {{ Math.round((prediction.confidence ?? 0) * 100) }}%</Pill>
      </template>
      <Pill v-else variant="outline">{{ $t('match.noPrediction') }}</Pill>

      <Pill v-if="correct === true" variant="success">{{ $t('common.correct') }}</Pill>
      <Pill v-else-if="correct === false" variant="danger">{{ $t('common.wrong') }}</Pill>

      <Pill v-if="prediction.backfilled" variant="warning">{{ $t('match.backfilled') }}</Pill>

      <span v-if="finished" class="ml-auto text-[11px] muted tabular">
        {{ scoreOrXg(prediction) }}
      </span>
    </div>
  </article>
</template>
