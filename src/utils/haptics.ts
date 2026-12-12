const STORAGE_KEY = "notecheck:haptics";

let override: boolean | null = null;

/** Keep the haptics preference in sync with the app setting. */
export function setHapticsEnabled(enabled: boolean): void {
  override = enabled;
}

function isEnabled(): boolean {
  if (override !== null) return override;
  try {
    return localStorage.getItem(STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/** Subtle tactile feedback where the platform supports it; silent no-op elsewhere. */
export function vibrate(pattern: number | number[] = 10): void {
  if (!isEnabled()) return;
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Some WebViews throw for unsupported patterns; feedback is optional.
  }
}
