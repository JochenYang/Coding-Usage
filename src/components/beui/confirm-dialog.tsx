import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { EASE_OUT, REDUCED_FADE } from "@/lib/ease";
import { cn } from "@/lib/cn";
import { claimDismissScope, isTopDismissScope } from "@/lib/hooks/use-dismiss";
import { useFocusTrap } from "@/lib/hooks/use-focus-trap";
import { ExitingInert, ExitingProvider } from "./exiting-inert";
import { growExit, useGrowFrom } from "./use-grow-from";

type ConfirmDialogProps = {
  /** Visibility flag owned by the caller */
  open: boolean;
  /** Dialog heading */
  title: string;
  /** Optional explanatory line under the heading */
  description?: string;
  /** Danger styling for the confirm button (destructive actions) */
  danger?: boolean;
  onCancel: () => void;
  /** Extra classes appended to the panel */
  className?: string;
  /**
   * The control that opened the dialog: the panel grows out of it and shrinks
   * back onto it. Without it the panel keeps the centred scale/fade entrance.
   */
  originRef?: React.RefObject<HTMLElement | null>;
  /** Content between the description and the actions (a "don't ask again" box). */
  children?: ReactNode;
  /**
   * Transition of the grow-from-origin animation. A 180 ms ease-out by default;
   * a spring gives a wide panel more weight.
   */
  growTransition?: Transition;
  /** Called once the exit animation has finished and the dialog is gone */
  onExitComplete?: () => void;
} & (
  | {
      /** The dialog's own buttons, in place of the cancel / confirm pair */
      actions: ReactNode;
      confirmText?: undefined;
      cancelText?: undefined;
      onConfirm?: undefined;
    }
  | {
      /** Confirm button label */
      confirmText: string;
      /** Cancel button label */
      cancelText: string;
      onConfirm: () => void;
      actions?: undefined;
    }
);

/** Scrim and panel fade; the body joins at half of the growth (see the body's delay below). */
const FADE = { duration: 0.2, ease: EASE_OUT } as const;

/**
 * Themed confirmation dialog matching the app's tray-or-quit close dialog
 * (same overlay, motion and button language) — a replacement for the native
 * `window.confirm`, which breaks the visual theme. Escape and backdrop click
 * cancel. Focus lands on the safe choice: cancel for danger dialogs, confirm
 * otherwise.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  cancelText,
  danger,
  onConfirm,
  onCancel,
  className,
  originRef,
  children,
  actions,
  growTransition,
  onExitComplete,
}: ConfirmDialogProps) {
  const reduceMotion = useReducedMotion();
  const { panelRef, from } = useGrowFrom(open, originRef, reduceMotion, growTransition);
  useFocusTrap(panelRef, open);
  // Escape is answered on window, not on the panel's own keydown: with focus
  // on the backdrop (or anywhere outside the panel) the press never reached the
  // React handler and fell through to whatever listened underneath. Claiming the
  // layer keeps a drawer below from closing on the same press, and an
  // overlay opened above this dialog takes it first. The claim is made on the
  // open transition only: an inline `onCancel` would otherwise re-claim on
  // every render and let a press close the drawer underneath instead.
  const onCancelRef = useRef(onCancel);
  useLayoutEffect(() => {
    onCancelRef.current = onCancel;
  });
  useEffect(() => {
    if (!open) return;
    const inside = (target: Element) => Boolean(panelRef.current?.contains(target));
    const release = claimDismissScope(inside);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isTopDismissScope(inside)) onCancelRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      release();
      window.removeEventListener("keydown", onKey);
    };
  }, [open, panelRef]);
  // With an origin the transform belongs to useGrowFrom; the panel animates
  // opacity only. Otherwise it keeps the small centred scale/rise.
  const grown = originRef !== undefined;
  // The body joins once the panel has mostly unfolded. The two delays are the
  // halves of the two growth curves in use — the close dialog's spring (about
  // 260 ms) and the 180 ms tween. They are kept values, not derived: a caller
  // passing another transition sets its own pace.
  const bodyDelay = grown && !reduceMotion ? (growTransition ? 0.12 : 0.09) : 0;
  return (
    <ExitingProvider exiting={!open}>
    <AnimatePresence onExitComplete={onExitComplete}>
      {open && (
        <motion.div
          className="fixed inset-0 z-[999] flex items-center justify-center bg-black/40 backdrop-blur-[2px] [app-region:no-drag]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={reduceMotion ? REDUCED_FADE : FADE}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancel();
          }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            className={cn("w-[26rem] rounded-2xl border border-border bg-card p-5 shadow-xl", className)}
            initial={grown ? { opacity: 0 } : { opacity: 0, scale: reduceMotion ? 1 : 0.96, y: reduceMotion ? 0 : 8 }}
            animate={grown ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={grown ? growExit(from, reduceMotion, 0.18) : { opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
            transition={reduceMotion ? REDUCED_FADE : FADE}
          >
            {/* Body joins once the panel has mostly unfolded */}
            <motion.div
              initial={bodyDelay ? { opacity: 0 } : false}
              animate={{ opacity: 1, transition: { delay: bodyDelay, duration: 0.12 } }}
            >
            {/* The leaving copy keeps the props it was frozen with, so the
                content goes inert through the provider above: a second press
                on a danger button must not land while the dialog is leaving. */}
            <ExitingInert>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
            )}
            {children}
            <div className="mt-5 flex items-center justify-end gap-2">
              {/* By identity: `actions={null}` means an action row of the caller's own, not the default pair. */}
              {actions !== undefined ? actions : (
                <>
                  <button
                    type="button"
                    autoFocus={danger}
                    onClick={onCancel}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {cancelText}
                  </button>
                  <button
                    type="button"
                    autoFocus={!danger}
                    onClick={onConfirm}
                    className={
                      danger
                        ? "rounded-lg border border-danger/40 px-3 py-1.5 text-xs text-danger transition-colors hover:bg-danger/10"
                        : "rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-strong"
                    }
                  >
                    {confirmText}
                  </button>
                </>
              )}
            </div>
            </ExitingInert>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </ExitingProvider>
  );
}
