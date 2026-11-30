// Interface sounds for the four "it's done" moments this app has: copied to
// the clipboard, a refresh landed, a test push went out, a new alert arrived.
// Synthesized live with Web Audio (see `engine.ts`); nothing is downloaded.
//
// Deliberately only completion feedback, never a tick per click — this is a
// dashboard that sits open all day, and the switch for it (`settings.uiSounds`)
// is off by default. Recipes ported from beui.dev/sounds.
import { defineSound } from './engine'

export { defineSound, type Sound } from './engine'
export { getAudioContext, setSoundEnabled } from './audio-context'

/** Two quick rising glass ticks, like a small duplicate, for copying to the clipboard. */
export const copySound = defineSound({
  name: 'Copy',
  duration: 0.1,
  room: 0.1,
  build: (v) => {
    v.click({ freq: 4200, q: 2, decay: 0.003, gain: 0.3 })
    v.strike({ freq: 1900, material: 'glass', decay: 0.03, gain: 0.4 })
    v.click({ freq: 5000, q: 2, at: 0.055, decay: 0.003, gain: 0.3 })
    v.strike({ freq: 2500, material: 'glass', at: 0.055, decay: 0.035, gain: 0.4 })
  },
})

/** Two soft mallet notes on a wooden bar, rising a fifth, for a completed action. */
export const successSound = defineSound({
  name: 'Success',
  duration: 0.5,
  room: 0.25,
  build: (v) => {
    v.click({ freq: 2500, q: 1, decay: 0.004, gain: 0.18 })
    v.strike({ freq: 1047, material: 'mallet', decay: 0.28, gain: 0.5 })
    v.click({ freq: 2500, q: 1, at: 0.085, decay: 0.004, gain: 0.18 })
    v.strike({ freq: 1568, material: 'mallet', at: 0.085, decay: 0.38, gain: 0.5 })
  },
})

/** A springy upward swirl with a soft release chime, for a refresh that landed. */
export const refreshSound = defineSound({
  name: 'Refresh',
  duration: 0.28,
  room: 0.2,
  build: (v) => {
    v.tone({ freq: 440, to: 880, attack: 0.005, decay: 0.08, gain: 0.35 })
    v.click({ freq: 3600, q: 1.5, at: 0.09, decay: 0.003, gain: 0.2 })
    v.strike({ freq: 1318.5, material: 'bell', at: 0.09, decay: 0.18, gain: 0.45 })
  },
})

/** A small struck bell with a slow shimmer, for a new alert. */
export const notifySound = defineSound({
  name: 'Notify',
  duration: 0.55,
  room: 0.3,
  build: (v) => {
    v.click({ freq: 5000, q: 1.5, decay: 0.003, gain: 0.16 })
    v.strike({ freq: 1568, material: 'bell', bend: 1.004, decay: 0.48, gain: 0.42 })
    // A twin 5 Hz sharp beats against it: the shimmer of a real bell.
    v.tone({ freq: 1573, decay: 0.45, gain: 0.2 })
  },
})
