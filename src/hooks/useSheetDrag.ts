import { RefObject, useEffect, useRef } from "react";

/**
 * Drags a bottom sheet down from its grab handle to dismiss it.
 * Writes styles directly so dragging never goes through React renders.
 */
export function useSheetDrag(
  sheet: RefObject<HTMLElement | null>,
  grab: RefObject<HTMLElement | null>,
  onDismiss: () => void,
  active = true,
) {
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    if (!active) return;
    const sheetEl = sheet.current;
    const grabEl = grab.current;
    if (!sheetEl || !grabEl) return;

    let pointerId: number | null = null;
    let startY = 0;
    let dy = 0;

    const settle = () => {
      sheetEl.style.transition = "transform 220ms var(--ease-out), opacity 220ms var(--ease-out)";
      sheetEl.style.transform = "translateY(0)";
      sheetEl.style.opacity = "1";
      window.setTimeout(() => {
        sheetEl.style.transition = "";
      }, 240);
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || pointerId !== null) return;
      pointerId = e.pointerId;
      startY = e.clientY;
      dy = 0;
      // The entrance animation's fill would outrank inline styles.
      sheetEl.style.animation = "none";
      sheetEl.style.transition = "none";
      try {
        grabEl.setPointerCapture(e.pointerId);
      } catch {}
    };

    const onMove = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      dy = Math.max(0, e.clientY - startY);
      // transform rather than the newer `translate` property: works on old WebViews too.
      sheetEl.style.transform = `translateY(${dy}px)`;
      sheetEl.style.opacity = String(Math.max(0.55, 1 - dy / 700));
      if (e.cancelable) e.preventDefault();
    };

    const onUp = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      pointerId = null;
      try {
        grabEl.releasePointerCapture(e.pointerId);
      } catch {}
      const dismissed = dy > 110;
      dy = 0;
      settle();
      if (dismissed) dismissRef.current();
    };

    grabEl.addEventListener("pointerdown", onDown);
    grabEl.addEventListener("pointermove", onMove);
    grabEl.addEventListener("pointerup", onUp);
    grabEl.addEventListener("pointercancel", onUp);
    return () => {
      grabEl.removeEventListener("pointerdown", onDown);
      grabEl.removeEventListener("pointermove", onMove);
      grabEl.removeEventListener("pointerup", onUp);
      grabEl.removeEventListener("pointercancel", onUp);
    };
  }, [sheet, grab, active]);
}
