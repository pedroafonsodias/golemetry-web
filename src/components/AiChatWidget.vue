<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronRight, MessageCircle, Plus, Send, Sparkles, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { askAiChat, type AiChatHistoryMessage, type AiChatRecommendation } from '@/api/chat'
import { fmtOdds, fmtPct, todayIso } from '@/lib/format'
import { addBet, settings } from '@/store'

interface ChatTurn {
  id: string
  question: string
  answer?: string
  recommendation?: AiChatRecommendation | null
  error?: boolean
}

const STORAGE_KEY = 'golemetry.ai.chat.v1'
const MAX_TURNS = 40

const { t } = useI18n()

const open = ref(false)
const input = ref('')
const sending = ref(false)
const turns = ref<ChatTurn[]>(loadTurns())
const bodyRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLTextAreaElement | null>(null)
const added = ref('')
let addedTimer: number | undefined

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `turn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function loadTurns(): ChatTurn[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is ChatTurn => Boolean(item && typeof item === 'object' && typeof (item as ChatTurn).question === 'string'))
      .slice(-MAX_TURNS)
  } catch {
    return []
  }
}

function persist() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        turns.value
          .filter((turn) => turn.answer || turn.error)
          .slice(-MAX_TURNS),
      ),
    )
  } catch {
    // History persistence is best-effort.
  }
}

const suggestions = computed(() => [
  { icon: '1', title: t('chat.sugg1Title'), body: t('chat.sugg1Body'), prompt: t('chat.sugg1Prompt') },
  { icon: '2', title: t('chat.sugg2Title'), body: t('chat.sugg2Body'), prompt: t('chat.sugg2Prompt') },
  { icon: '3', title: t('chat.sugg3Title'), body: t('chat.sugg3Body'), prompt: t('chat.sugg3Prompt') },
  { icon: '4', title: t('chat.sugg4Title'), body: t('chat.sugg4Body'), prompt: t('chat.sugg4Prompt') },
  { icon: '5', title: t('chat.sugg5Title'), body: t('chat.sugg5Body'), prompt: t('chat.sugg5Prompt') },
])

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&': return '&amp;'
      case '<': return '&lt;'
      case '>': return '&gt;'
      case '"': return '&quot;'
      default: return '&#39;'
    }
  })
}

function formatReply(text: string | undefined): string {
  const safe = escapeHtml(text ?? '')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
  return safe
    .split(/\r?\n/)
    .map((raw) => {
      const line = raw.trim()
      if (!line) return ''
      if (/^[-*•]\s+/.test(line)) {
        return `<p class="pl-3 -indent-3">• ${line.replace(/^[-*•]\s+/, '')}</p>`
      }
      if (/^#{1,4}\s+/.test(line)) {
        return `<p class="font-bold">${line.replace(/^#{1,4}\s+/, '')}</p>`
      }
      return `<p>${line}</p>`
    })
    .join('')
}

function buildHistory(): AiChatHistoryMessage[] {
  const out: AiChatHistoryMessage[] = []
  for (const turn of turns.value.slice(-5)) {
    if (!turn.answer) continue
    out.push({ role: 'user', content: turn.question })
    out.push({ role: 'assistant', content: turn.answer })
  }
  return out
}

async function scrollToBottom() {
  await nextTick()
  const el = bodyRef.value
  if (el) el.scrollTop = el.scrollHeight
}

function openChat() {
  open.value = true
  void scrollToBottom()
  window.setTimeout(() => inputRef.value?.focus(), 60)
}

function closeChat() {
  open.value = false
}

function newChat() {
  if (sending.value) return
  turns.value = []
  persist()
  input.value = ''
  window.setTimeout(() => inputRef.value?.focus(), 30)
}

async function send(text: string) {
  const question = text.trim()
  if (!question || sending.value) return
  const history = buildHistory()
  const turn: ChatTurn = { id: newId(), question }
  turns.value = [...turns.value, turn].slice(-MAX_TURNS)
  input.value = ''
  sending.value = true
  void scrollToBottom()
  try {
    const response = await askAiChat(question, todayIso(), history)
    turn.answer = response.reply || ''
    turn.recommendation = response.recommendation ?? null
  } catch {
    turn.error = true
  } finally {
    const last = turns.value[turns.value.length - 1]
    if (last && last.id === turn.id) {
      turns.value[turns.value.length - 1] = { ...turn }
    }
    sending.value = false
    persist()
    void scrollToBottom()
  }
}

function addRecommendation(rec: AiChatRecommendation) {
  const legs = rec.legs ?? []
  if (!legs.length) return
  if (legs.length === 1) {
    const leg = legs[0]
    const p = leg.prediction ?? {}
    addBet({
      id: newId(),
      date: p.date || todayIso(),
      odds: rec.odds,
      stake: settings.unitStake,
      type: leg.type,
      matchId: p.matchId || '',
      homeTeam: p.homeTeam || '',
      awayTeam: p.awayTeam || '',
      league: p.league || '',
      placedAt: Date.now(),
      legs: [],
    })
  } else {
    addBet({
      id: newId(),
      date: legs[0]?.prediction?.date || todayIso(),
      odds: rec.odds,
      stake: settings.unitStake,
      type: `${legs.length}-fold`,
      matchId: '',
      homeTeam: '',
      awayTeam: '',
      league: '',
      placedAt: Date.now(),
      customLabel: rec.title || `${legs.length}-fold`,
      legs: legs.map((leg) => ({
        matchId: leg.prediction?.matchId || '',
        type: leg.type,
        odds: leg.odds,
        label: `${leg.prediction?.homeTeam || ''} v ${leg.prediction?.awayTeam || ''}`,
      })),
    })
  }
  added.value = t('chat.added')
  if (addedTimer !== undefined) window.clearTimeout(addedTimer)
  addedTimer = window.setTimeout(() => (added.value = ''), 1800)
}

function grow() {
  const el = inputRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 112)}px`
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeChat()
}

watch(open, (value) => {
  if (value) void scrollToBottom()
})

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (addedTimer !== undefined) window.clearTimeout(addedTimer)
})
</script>

<template>
  <button
    v-if="!open"
    type="button"
    class="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-[0_10px_28px_rgba(0,0,0,0.28)] ring-1 ring-white/20 transition-transform hover:scale-105 lg:bottom-6 lg:right-6"
    :aria-label="$t('chat.open')"
    :title="$t('chat.open')"
    @click="openChat"
  >
    <MessageCircle :size="24" />
    <span
      v-if="turns.length"
      class="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[var(--card)] bg-emerald-500"
    ></span>
  </button>

  <section
    v-if="open"
    class="fixed inset-x-3 bottom-20 top-16 z-50 flex flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--card)] shadow-2xl sm:inset-x-auto sm:right-4 sm:top-auto sm:bottom-24 sm:h-[min(40rem,calc(100dvh-8rem))] sm:w-[26rem] lg:right-6 lg:bottom-6 lg:h-[min(42rem,calc(100dvh-3rem))]"
    role="dialog"
    aria-modal="false"
    :aria-label="$t('chat.title')"
  >
    <header class="flex items-center gap-2.5 border-b border-[var(--line)] bg-[var(--surface-container)] px-3.5 py-3">
      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow-sm">
        <Sparkles :size="18" />
      </span>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-black leading-tight">{{ $t('chat.title') }}</p>
        <p class="truncate text-[10px] muted">{{ $t('chat.subtitle') }}</p>
      </div>
      <button
        v-if="turns.length"
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-full text-[var(--on-surface-variant)] hover:bg-[var(--surface)] disabled:opacity-40"
        :aria-label="$t('chat.newChat')"
        :title="$t('chat.newChat')"
        :disabled="sending"
        @click="newChat"
      >
        <Plus :size="18" />
      </button>
      <button
        type="button"
        class="flex h-8 w-8 items-center justify-center rounded-full text-[var(--on-surface-variant)] hover:bg-[var(--surface)]"
        :aria-label="$t('chat.close')"
        :title="$t('chat.close')"
        @click="closeChat"
      >
        <X :size="18" />
      </button>
    </header>

    <div ref="bodyRef" class="flex-1 space-y-4 overflow-y-auto bg-[var(--page)] px-3.5 py-4">
      <template v-if="!turns.length">
        <div class="flex flex-col items-center px-2 pt-2 text-center">
          <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
            <Sparkles :size="22" />
          </span>
          <h2 class="mt-3 text-base font-black tracking-tight">{{ $t('chat.welcomeTitle') }}</h2>
          <p class="mt-1 max-w-xs text-xs leading-relaxed muted">{{ $t('chat.welcomeText') }}</p>
        </div>

        <div class="space-y-2">
          <p class="px-1 text-[10px] font-bold uppercase tracking-wider muted">{{ $t('chat.suggestions') }}</p>
          <button
            v-for="suggestion in suggestions"
            :key="suggestion.title"
            type="button"
            class="flex w-full items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-left shadow-sm transition-colors hover:border-primary hover:bg-[var(--surface-container)]"
            @click="send(suggestion.prompt)"
          >
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-container text-xs font-black text-on-primary-container">
              {{ suggestion.icon }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-xs font-bold">{{ suggestion.title }}</span>
              <span class="mt-0.5 block text-[10px] leading-snug muted">{{ suggestion.body }}</span>
            </span>
            <ChevronRight :size="15" class="shrink-0 muted" />
          </button>
        </div>
      </template>

      <template v-else>
        <div v-for="turn in turns" :key="turn.id" class="space-y-2.5">
          <div class="flex justify-end">
            <div class="max-w-[85%] rounded-3xl rounded-br-lg bg-primary px-4 py-2.5 text-sm leading-relaxed text-on-primary shadow-sm">
              {{ turn.question }}
            </div>
          </div>

          <div class="flex items-start gap-2.5">
            <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <Sparkles :size="14" />
            </span>
            <div class="min-w-0 max-w-[86%] space-y-2">
              <div
                v-if="!turn.answer && !turn.error"
                class="inline-flex items-center gap-2 rounded-3xl rounded-bl-lg bg-[var(--surface-container)] px-4 py-2.5 text-sm"
              >
                <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"></span>
                <span class="muted">{{ $t('chat.thinking') }}</span>
              </div>

              <div
                v-else-if="turn.error"
                class="rounded-3xl rounded-bl-lg bg-[var(--surface-container)] px-4 py-2.5 text-sm text-[var(--error)]"
              >
                {{ $t('chat.error') }}
              </div>

              <template v-else>
                <div
                  class="chat-md rounded-3xl rounded-bl-lg bg-[var(--surface-container)] px-4 py-2.5 text-sm leading-relaxed"
                  v-html="formatReply(turn.answer)"
                ></div>

                <article
                  v-if="turn.recommendation"
                  class="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm"
                >
                  <div class="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--surface-container)] px-3 py-2">
                    <span class="truncate text-[11px] font-bold">{{ turn.recommendation.title || $t('chat.legs') }}</span>
                    <span class="ml-auto shrink-0 text-sm font-black tabular text-primary dark:text-brand-300">
                      {{ fmtOdds(turn.recommendation.odds) }}
                    </span>
                    <span class="shrink-0 text-[10px] muted">{{ fmtPct(turn.recommendation.probability) }}</span>
                  </div>
                  <ul class="divide-y divide-[var(--line)]">
                    <li
                      v-for="(leg, index) in turn.recommendation.legs"
                      :key="index"
                      class="px-3 py-2"
                    >
                      <div class="flex items-center gap-2">
                        <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary-container text-[10px] font-black text-on-primary-container">
                          {{ index + 1 }}
                        </span>
                        <span class="min-w-0 flex-1 truncate text-[11px] font-semibold">
                          {{ leg.prediction?.homeTeam || '—' }} v {{ leg.prediction?.awayTeam || '—' }}
                        </span>
                        <span class="shrink-0 text-xs font-black tabular">{{ fmtOdds(leg.odds) }}</span>
                      </div>
                      <div class="mt-0.5 flex items-center gap-2 pl-7 text-[10px] muted">
                        <span class="truncate">{{ leg.typeLabel || leg.type }}</span>
                        <span class="ml-auto shrink-0">{{ fmtPct(leg.probability) }}</span>
                      </div>
                    </li>
                  </ul>
                  <div class="border-t border-[var(--line)] px-3 py-2">
                    <button
                      type="button"
                      class="btn btn-primary w-full !py-1.5 text-xs"
                      @click="addRecommendation(turn.recommendation)"
                    >
                      <Plus :size="13" /> {{ $t('chat.add') }}
                    </button>
                  </div>
                </article>
              </template>
            </div>
          </div>
        </div>
      </template>
    </div>

    <div class="relative border-t border-[var(--line)] bg-[var(--card)] px-3 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
      <p
        v-if="added"
        class="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-lg"
        role="status"
      >
        {{ added }}
      </p>
      <form
        class="flex items-end gap-2 rounded-3xl border border-[var(--line)] bg-[var(--surface-container)] px-3 py-2 transition-colors focus-within:border-primary"
        @submit.prevent="send(input)"
      >
        <textarea
          ref="inputRef"
          v-model="input"
          rows="1"
          maxlength="1200"
          class="max-h-28 flex-1 resize-none bg-transparent text-sm leading-relaxed outline-none"
          :placeholder="$t('chat.placeholder')"
          :aria-label="$t('chat.placeholder')"
          @input="grow"
          @keydown.enter.exact.prevent="send(input)"
        ></textarea>
        <button
          type="submit"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-opacity disabled:opacity-35"
          :aria-label="$t('chat.send')"
          :disabled="!input.trim() || sending"
        >
          <Send :size="16" />
        </button>
      </form>
      <p class="mt-1.5 text-center text-[10px] muted">{{ $t('chat.disclaimer') }}</p>
    </div>
  </section>
</template>

<style scoped>
.chat-md :deep(p) + :deep(p) {
  margin-top: 0.4rem;
}
.chat-md :deep(strong) {
  font-weight: 700;
}
.chat-md :deep(code) {
  border-radius: 0.25rem;
  padding: 0.1rem 0.25rem;
  background: color-mix(in oklab, var(--on-surface-variant) 12%, transparent);
  font-size: 0.85em;
}
</style>
