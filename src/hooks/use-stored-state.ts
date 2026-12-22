"use client";

import { useEffect, useLayoutEffect, useState } from "react";

/** State kept in localStorage. The saved value is read before the browser paints. */
export function useStoredState<T extends object>(key: string, empty: T) {
  const [value, setValue] = useState<T>(empty);
  const [loaded, setLoaded] = useState(false);

  useLayoutEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) ?? "null");
      if (parsed && typeof parsed === "object") setValue(parsed);
    } catch {
      // Unreadable or blocked storage: start empty
    }
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage is full or blocked: keep going without saving
    }
  }, [key, value, loaded]);

  return [value, setValue] as const;
}
