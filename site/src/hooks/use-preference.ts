import { useState } from "react";

/** A choice remembered in the browser. Storage may be refused: the page then just forgets. */
export function usePreference<T extends string>(key: string, allowed: readonly T[], fallback: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key) as T | null;
      if (stored && allowed.includes(stored)) return stored;
    } catch {
      /* storage unavailable */
    }
    return fallback();
  });

  const choose = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      /* storage unavailable */
    }
  };

  return [value, choose] as const;
}
