import { Dispatch, SetStateAction, useEffect, useRef, useState } from "react";
import { load, save } from "../utils/storage";

export function useLocalStorageState<T>(
  key: string,
  fallback: T | (() => T),
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [saveError, setSaveError] = useState(false);
  const hydrated = useRef(false);
  const remoteWrite = useRef(false);
  const [value, setValue] = useState<T>(() => {
    const resolved = fallback instanceof Function ? fallback() : fallback;
    const loaded = load(key, resolved);
    // Validate array-shaped state stays an array (prevents .map crashes from corrupt data).
    if (Array.isArray(resolved) && !Array.isArray(loaded)) return resolved;
    return loaded;
  });

  useEffect(() => {
    // Skip the initial mount write so corrupt stored data is not overwritten
    // (load() already created a .corrupt-backup when it fell back).
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    // A value received from another tab is already stored: never echo it back.
    if (remoteWrite.current) {
      remoteWrite.current = false;
      return;
    }
    const ok = save(key, value);
    setSaveError(!ok);
  }, [key, value]);

  // Keep other tabs/windows of the same app in sync (no-op in a single WebView).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== "notecheck:" + key || e.newValue === null) return;
      try {
        remoteWrite.current = true;
        setValue(JSON.parse(e.newValue));
      } catch {
        remoteWrite.current = false;
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  return [value, setValue, saveError];
}
