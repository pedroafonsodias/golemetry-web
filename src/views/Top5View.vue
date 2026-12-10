<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import EmptyState from '@/components/EmptyState.vue'
import LockedCard from '@/components/LockedCard.vue'
import ResultDot from '@/components/ResultDot.vue'
import TopPickCard from '@/components/TopPickCard.vue'
import { accuracyOf, isPredictionCorrect, top5Record } from '@/lib/model'
import { formatDate, todayIso } from '@/lib/format'
import { ensureTopHistory, loadCore, settings, state, toggleBookmark } from '@/store'
import { openReward, unlockedToday } from '@/lib/unlock'

const router = useRouter()
const expanded = ref<Set<string>>(new Set())

const record = computed(() => top5Record(state.topHistory))

const historyDays = computed(() =>
  Object.entries(state.topHistory)
    .filter(([date]) => date < todayIso())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, picks]) => ({
      date,
      picks,
      stats: accuracyOf(picks),
    })),
)

function toggle(date: string) {
  const next = new Set(expanded.value)
  if (next.has(date)) next.delete(date)
  else next.add(date)
  expanded.value = next
}

function openMatch(matchId: string, date: string) {
  void router.push({ name: 'match', params: { id: matchId }, query: { date } })
}

onMounted(() => {
  if (!Object.keys(state.topHistory).length) void ensureTopHistory()
})
</script>

<template>
  <div class="space-y-3">
    <header>
      <h1 class="text-2xl font-black tracking-tight">{{ $t('top5.title') }}</h1>
      <p class="text-xs muted">{{ $t('top5.subtitle') }}</p>
    </header>

    <LockedCard
      v-if="!unlockedToday"
      :title="$t('unlock.top5Title')"
      :message="$t('unlock.top5Message')"
      :button="$t('unlock.button')"
      @unlock="openReward"
    />

    <section v-if="unlockedToday" class="card grid grid-cols-3 gap-2 p-3">
      <div class="text-center">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('top5.record') }}</p>
        <p class="text-2xl font-black tabular">{{ record.won }}/{{ record.settled }}</p>
      </div>
      <div class="border-x border-[var(--line)] text-center">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('top5.percent') }}</p>
        <p class="text-2xl font-black tabular text-brand-700 dark:text-brand-300">
          {{ record.percent == null ? '—' : record.percent + '%' }}
        </p>
      </div>
      <div class="text-center">
        <p class="text-[10px] font-semibold uppercase tracking-wide muted">{{ $t('top5.days') }}</p>
        <p class="text-2xl font-black tabular">{{ record.days }}</p>
      </div>
    </section>

    <section v-if="unlockedToday" class="space-y-2">
      <h2 class="text-sm font-bold">{{ $t('top5.today') }}</h2>
      <div v-if="state.loading && !state.todayTop5.length" class="space-y-2">
        <div v-for="n in 3" :key="n" class="skeleton h-[96px]" />
      </div>
      <EmptyState
        v-else-if="!state.todayTop5.length"
        :title="$t('top5.empty')"
        :action-label="$t('common.retry')"
        @action="loadCore(true)"
      />
      <div v-else class="space-y-2">
        <TopPickCard
          v-for="(pick, index) in state.todayTop5"
          :key="pick.matchId"
          :prediction="pick"
          :rank="index + 1"
          :bookmarked="state.bookmarks.includes(pick.matchId)"
          @open="openMatch(pick.matchId, pick.date)"
          @bookmark="toggleBookmark(pick.matchId)"
        />
      </div>
    </section>

    <section v-if="unlockedToday" class="space-y-2">
      <h2 class="text-sm font-bold">{{ $t('top5.history') }}</h2>
      <div v-if="!historyDays.length" class="card p-4 text-xs muted">{{ $t('top5.empty') }}</div>
      <div v-else class="space-y-1.5">
        <article
          v-for="day in historyDays"
          :key="day.date"
          class="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
        >
          <button
            type="button"
            class="flex w-full items-center gap-2 px-3 py-2.5 text-left"
            @click="toggle(day.date)"
          >
            <span class="min-w-0 flex-1 text-xs font-semibold first-letter:uppercase">
              {{ formatDate(day.date, settings.lang, { weekday: 'short', day: 'numeric', month: 'short' }) }}
            </span>
            <span class="flex items-center gap-1">
              <ResultDot
                v-for="pick in day.picks"
                :key="pick.matchId"
                :result="isPredictionCorrect(pick)"
              />
            </span>
            <span class="ml-1 text-[11px] font-bold tabular" :class="(day.stats.percent ?? 0) >= 50 ? 'text-emerald-600 dark:text-emerald-400' : 'muted'">
              {{ day.stats.correct }}/{{ day.stats.settled }}
            </span>
            <ChevronDown v-if="expanded.has(day.date)" :size="15" class="muted" />
            <ChevronRight v-else :size="15" class="muted" />
          </button>
          <div v-if="expanded.has(day.date)" class="space-y-1.5 border-t border-[var(--line)] p-1.5">
            <TopPickCard
              v-for="(pick, index) in day.picks"
              :key="pick.matchId"
              :prediction="pick"
              :rank="index + 1"
              :bookmarked="state.bookmarks.includes(pick.matchId)"
              @open="openMatch(pick.matchId, pick.date)"
              @bookmark="toggleBookmark(pick.matchId)"
            />
          </div>
        </article>
      </div>
    </section>
  </div>
</template>
