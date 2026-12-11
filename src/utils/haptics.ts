/** Subtle tactile feedback where the platform supports it; silent no-op elsewhere. */
export function vibrate(pattern: number | number[] = 10): void {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Some WebViews throw for unsupported patterns; feedback is optional.
  }
}
