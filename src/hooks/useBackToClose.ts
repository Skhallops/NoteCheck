import { useEffect, useRef } from "react";

const MODAL_STATE = "__noteCheckModal";

/**
 * Maps the Android back gesture/button to the topmost open sheet.
 * One history sentinel covers any chain of dialogs; elements marked with
 * data-modal-open tell the cleanup whether another sheet is still showing.
 */
export function useBackToClose(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const history = window.history;
    const hasSentinel = () => Boolean(history.state && history.state[MODAL_STATE]);
    if (!hasSentinel()) history.pushState({ [MODAL_STATE]: true }, "");

    let closedByPop = false;
    const onPop = () => {
      closedByPop = true;
      closeRef.current();
      // The sheet may have stayed open (e.g. a discard prompt): restore the sentinel.
      window.setTimeout(() => {
        if (document.querySelector("[data-modal-open]") && !hasSentinel()) {
          history.pushState({ [MODAL_STATE]: true }, "");
        }
      }, 0);
    };
    window.addEventListener("popstate", onPop);

    return () => {
      window.removeEventListener("popstate", onPop);
      if (closedByPop) return;
      // Drop the sentinel once the last sheet is gone; a chained sheet keeps it.
      window.setTimeout(() => {
        if (!document.querySelector("[data-modal-open]") && history.state && history.state[MODAL_STATE]) {
          history.back();
        }
      }, 0);
    };
  }, [open]);
}
