import { RefObject, useEffect, useRef } from "react";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps Tab inside an open dialog and returns focus to whatever opened it.
 * The trigger is captured during the first render, before any autoFocus runs.
 */
export function useDialogFocus(panel: RefObject<HTMLElement | null>) {
  const trigger = useRef<HTMLElement | null>(null);
  if (trigger.current === null && typeof document !== "undefined") {
    trigger.current = document.activeElement as HTMLElement | null;
  }

  useEffect(() => {
    const root = panel.current;
    if (!root) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || active === root || !root.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !root.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panel]);

  useEffect(() => {
    const el = trigger.current;
    return () => {
      // Defer so stacked dialogs settle first; never steal focus from a dialog still open.
      window.setTimeout(() => {
        if (el?.isConnected && !document.querySelector(".modal-backdrop, .day-sheet-backdrop")) el.focus();
      }, 0);
    };
  }, []);
}

/** Returns focus to the element that opened a conditionally rendered sheet. */
export function useReturnFocus(open: boolean, trigger: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    return () => {
      const el = trigger.current;
      window.setTimeout(() => {
        if (el?.isConnected && !document.querySelector(".modal-backdrop, .day-sheet-backdrop")) el.focus();
      }, 0);
    };
  }, [open, trigger]);
}
