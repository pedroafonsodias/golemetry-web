<script setup lang="ts">
import { computed } from 'vue'
import { Plus } from '@lucide/vue'
import type { AiBetRow } from '@/lib/ai'
import { marketLabelKey, marketShort, settleBet } from '@/lib/ai'
import { fmtOdds, fmtPct } from '@/lib/format'
import CountryFlag from './CountryFlag.vue'
import Pill from './Pill.vue'
import TeamLogo from './TeamLogo.vue'

const props = withDefaults(
  defineProps<{ row: AiBetRow; showAdd?: boolean; showResult?: boolean }>(),
  { showAdd: true, showResult: false },
)
const emit = defineEmits<{ add: []; open: [] }>()

const outcome = computed(() => settleBet(props.row.prediction, props.row.type))
const edge = computed(() => props.row.probability - 1 / props.row.odds)
</script>

<template>
  <article class="card px-3 py-2.5">
    <div class="flex items-center gap-2">
      <CountryFlag :code="row.prediction.countryCode" :name="row.prediction.country" :size="10" />
      <span class="min-w-0 flex-1 truncate text-[10px] muted">
        {{ row.prediction.league }} · {{ row.prediction.datetime?.slice(11, 16) || row.prediction.date }}
      </span>
      <Pill v-if="row.riskLabel" variant="neutral">{{ row.riskLabel }}</Pill>
      <Pill v-if="showResult && outcome === 'WON'" variant="success">{{ $t('common.won') }}</Pill>
      <Pill v-else-if="showResult && outcome === 'LOST'" variant="danger">{{ $t('common.lost') }}</Pill>
      <Pill v-else-if="showResult" variant="outline">{{ $t('common.pending') }}</Pill>
    </div>

    <button type="button" class="mt-1.5 flex w-full items-center gap-2 text-left" @click="emit('open')">
      <TeamLogo :id="row.prediction.homeTeamId" :name="row.prediction.homeTeam" :size="20" />
      <span class="min-w-0 flex-1 truncate text-[12px] font-semibold">{{ row.prediction.homeTeam }}</span>
    </button>
    <button type="button" class="mt-0.5 flex w-full items-center gap-2 text-left" @click="emit('open')">
      <TeamLogo :id="row.prediction.awayTeamId" :name="row.prediction.awayTeam" :size="20" />
      <span class="min-w-0 flex-1 truncate text-[12px] font-semibold">{{ row.prediction.awayTeam }}</span>
    </button>

    <div class="mt-2 flex flex-wrap items-center gap-1.5">
      <Pill variant="brand">
        {{ $t(marketLabelKey(row.type)) }} · {{ marketShort(row.type) }}
      </Pill>
      <span class="text-xs font-black tabular">{{ fmtOdds(row.odds) }}</span>
      <span class="text-[11px] muted">{{ fmtPct(row.probability) }}</span>
      <span
        v-if="edge > 0.005"
        class="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"
      >
        +{{ fmtPct(edge) }} {{ $t('ai.edge') }}
      </span>
      <button
        v-if="showAdd"
        type="button"
        class="btn btn-primary ml-auto !px-2 !py-1 text-[11px]"
        @click="emit('add')"
      >
        <Plus :size="12" /> {{ $t('ai.addToSlip') }}
      </button>
    </div>

    <p v-if="row.rationale" class="mt-1.5 text-[10px] leading-snug muted">{{ row.rationale }}</p>
  </article>
</template>
