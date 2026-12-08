import { computed, reactive } from 'vue'
import { todayIso } from './format'

/**
 * The daily rewarded-ad gate, mirroring the Android app: today's content is
 * locked until the user watches the ad (or ads are unavailable/declined, in
 * which case the app unlocks without a video). The unlock is per calendar day.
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
  () =>
    unlockState.adFree ||
    (unlockState.date === clock.today && clock.today === todayIso()),
)

/** Mirror the server-confirmed Remove ads entitlement into the gate. */
export function setAdFree(value: boolean) {
  unlockState.adFree = value
}

export function openReward() {
  unlockState.rewardOpen = true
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
