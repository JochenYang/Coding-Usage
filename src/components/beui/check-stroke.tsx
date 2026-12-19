import { motion, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/ease";

/** The stroke draws over this long once it starts. */
const DRAW = { duration: 0.28, ease: EASE_OUT } as const;

/**
 * The check mark every "done" state draws, for a caller's 24×24 viewBox.
 * `delay` lines the stroke up with the caller's own entrance.
 */
export function CheckStroke({ delay = 0.06 }: { delay?: number }) {
  const reduce = useReducedMotion() ?? false;
  return (
    <motion.path
      d="M4.5 12.5l5 5L19.5 7"
      initial={{ pathLength: reduce ? 1 : 0 }}
      animate={{ pathLength: 1 }}
      transition={reduce ? { duration: 0 } : { ...DRAW, delay }}
    />
  );
}
