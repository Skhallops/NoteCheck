import { Dispatch, SetStateAction, useEffect, useState } from "react";
import { load, save } from "../utils/storage";

export function useLocalStorageState<T>(
  key: string,
  fallback: T | (() => T),
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const resolved = fallback instanceof Function ? fallback() : fallback;
    return load(key, resolved);
  });

  useEffect(() => {
    save(key, value);
  }, [key, value]);

  return [value, setValue];
}
