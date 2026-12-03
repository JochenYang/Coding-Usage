import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef } from "react";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/cn";
import { claimDismissScope, isTopDismissScope } from "@/lib/hooks/use-dismiss";
import { useFocusTrap } from "@/lib/hooks/use-focus-trap";
import { ExitingInert, ExitingProvider } from "./exiting-inert";
import { growExit, useGrowFrom } from "./use-grow-from";

export interface ConfirmDialogProps {
  /** Visibility flag owned by the caller */
  open: boolean;
  /** Dialog heading */
  title: string;
  /** Optional explanatory line under the heading */
  description?: string;
  /** Confirm button label */
  confirmText: string;
  /** Cancel button label */
  cancelText: string;
  /** Danger styling for the confirm button (destructive actions) */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Extra classes appended to the panel */
  className?: string;
  /**
   * The control that opened the dialog: the panel grows out of it and shrinks
   * back onto it. Without it the panel keeps the centred scale/fade entrance.
   */
  originRef?: React.RefObject<HTMLElement | null>;
}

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
}: ConfirmDialogProps) {
  const reduceMotion = useReducedMotion();
  const { panelRef, from } = useGrowFrom(open, originRef, reduceMotion);
  useFocusTrap(panelRef, open);
  // Escape is answered on window, not on the panel's own keydown: with focus
  // on the backdrop (or anywhere outside the panel) the press never reached the
  // React handler and fell through to whatever listened underneath. Claiming
  // the layer keeps a drawer below from closing on the same press, and an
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
  return (
    <ExitingProvider exiting={!open}>
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[999] flex items-center justify-center bg-black/40 backdrop-blur-[2px] [app-region:no-drag]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.15 }}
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
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: EASE_OUT }}
          >
            {/* Body joins once the panel has mostly unfolded */}
            <motion.div
              initial={grown && !reduceMotion ? { opacity: 0 } : false}
              animate={{ opacity: 1, transition: { delay: grown && !reduceMotion ? 0.09 : 0, duration: 0.12 } }}
            >
            {/* The leaving copy keeps the props it was frozen with, so the
                content goes inert through the provider above: a second press
                on a danger button must not land while the dialog is leaving. */}
            <ExitingInert>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
            )}
            <div className="mt-5 flex items-center justify-end gap-2">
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
