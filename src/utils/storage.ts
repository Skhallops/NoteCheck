const PREFIX = "notecheck:";

export function load<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    return parsed as T;
  } catch {
    // Corrupt data: keep it around for manual recovery, but don't overwrite it.
    try {
      const raw = window.localStorage.getItem(PREFIX + key);
      if (raw) window.localStorage.setItem(PREFIX + key + ".corrupt-backup", raw);
    } catch {}
    return fallback;
  }
}

export function save<T>(key: string, value: T): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
