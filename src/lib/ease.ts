/**
 * Single motion authority for the app's easing curves (see docs/DESIGN_SYSTEM.md §7),
 * plus the fades and springs more than one component shares. A spring that belongs
 * to one surface still lives next to its gesture (see `components/beui/drawer.tsx`).
 */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
/** Symmetric in-out curve: Loader cadence shifts. */
export const EASE_IN_OUT = [0.45, 0, 0.55, 1] as const;
/**
 * Accelerating curve, for motion that leaves or holds before it drops only: an
 * exit fade that keeps its words for the first frames. Never on an entrance.
 */
export const EASE_IN = [0.4, 0, 1, 1] as const;

/** Press feedback of the icon buttons: quick out, no bounce. */
export const PRESS_SPRING = { type: "spring", stiffness: 500, damping: 30, mass: 0.6 } as const;
/** One glyph taking another's place (copy → check, the status ring filling). */
export const SWAP_SPRING = { type: "spring", stiffness: 460, damping: 30, mass: 0.55 } as const;
/** What a fade becomes under reduced motion, wherever a component fades on purpose. */
export const REDUCED_FADE = { duration: 0.15, ease: EASE_OUT } as const;
