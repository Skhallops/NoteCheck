import { Dispatch, SetStateAction, useEffect, useRef, useState } from "react";
import { load, save } from "../utils/storage";

export function useLocalStorageState<T>(
  key: string,
  fallback: T | (() => T),
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [saveError, setSaveError] = useState(false);
  const hydrated = useRef(false);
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
    const ok = save(key, value);
    setSaveError(!ok);
  }, [key, value]);

  return [value, setValue, saveError];
}
