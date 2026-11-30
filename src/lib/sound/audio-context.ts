// One AudioContext for every synthesized sound in the app. Browsers cap
// concurrent contexts, so every player shares this one. It is created on the
// first play and torn down when the user switches sounds off.
//
// Every player connects to `audioOutput()` rather than the context's
// destination, so a page-wide mute could reach all of them in one place.
//
// Ported from beui.dev/sounds (sound-kit `audio-context.ts`), with the nested
// provider registry reduced to the one switch this app has and the refcount
// (its `useSound` hook) dropped — this app plays sounds directly.

let context: AudioContext | null = null
let master: GainNode | null = null
let allowed = false

/**
 * The app-wide sound switch (`settings.uiSounds`, off by default). Module
 * state on purpose: `sound.play()` called from anywhere — a component effect,
 * an event handler — obeys it without threading a context through.
 */
export function setSoundEnabled(enabled: boolean): void {
  allowed = enabled
  if (!enabled && context) {
    // Muting tears the context down too: nothing keeps a handle to the
    // audio device while the user has asked for silence.
    void context.close().catch(() => undefined)
    context = null
    master = null
  }
}

/**
 * The shared context, created on first call and resumed if suspended. Null
 * during SSR, in browsers without Web Audio, and while sounds are off.
 */
export function getAudioContext(): AudioContext | null {
  if (!allowed) return null
  if (!context) {
    if (typeof window === 'undefined') return null
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    // Reached from passive effects (a new alert batch), where a throw would
    // unmount the tree; a platform without a usable audio device must just
    // stay silent.
    try {
      context = new Ctor()
    } catch {
      return null
    }
  }
  // Browsers may refuse outside a user gesture (the browser build, not
  // Electron). Callers touch this from pointer handlers first, so a later
  // call finds it running.
  if (context.state === 'suspended') void context.resume().catch(() => undefined)
  return context
}

/** The node every player connects to: the speakers. */
export function audioOutput(ctx: AudioContext): AudioNode {
  if (master?.context !== ctx) {
    master = ctx.createGain()
    master.gain.value = 1
    master.connect(ctx.destination)
  }
  return master
}
