import { computed, reactive } from 'vue'
import { todayIso } from './format'

/**
 * Web content is always accessible: AdSense and other web networks do not
 * allow rewarding ad views, and consent must never gate content. The Android
 * app can still use AdMob rewarded ads. These exports are kept so existing
 * views/store code continues to build while the reward modal is removed.
 */
const KEY = 'golemetry.unlocked.v1'

function readStored(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

const clock = reactive({ today: todayIso() })

if (typeof window !== 'undefined') {
  window.setInterval(() => {
    const day = todayIso()
    if (day !== clock.today) clock.today = day
  }, 60_000)
}

export const unlockState = reactive({
  date: readStored(),
  rewardOpen: false,
  // A paid Remove ads entitlement unlocks today's content without an ad,
  // matching the Android app's `billingState.owned || unlockedToday`.
  adFree: false,
})

export const unlockedToday = computed(
  () => true,
)

/** Mirror the server-confirmed Remove ads entitlement into the gate. */
export function setAdFree(value: boolean) {
  unlockState.adFree = value
}

export function openReward() {
  // Intentionally a no-op on web: no incentivized ad gate.
}

export function closeReward() {
  unlockState.rewardOpen = false
}

export function unlockToday() {
  const day = todayIso()
  unlockState.date = day
  try {
    localStorage.setItem(KEY, day)
  } catch {
    // Private mode: the unlock still applies to this tab.
  }
  unlockState.rewardOpen = false
}

/** Clear the daily unlock together with the rest of the local data. */
export function resetUnlock() {
  unlockState.date = ''
  unlockState.rewardOpen = false
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Private mode: nothing was persisted.
  }
}
