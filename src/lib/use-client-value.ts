"use client";

import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * A value that can only be computed in the browser (clock, locale formatting, DOM state).
 * Returns `serverValue` during SSR and hydration, then the browser value — without an effect that
 * calls setState after mount. `get` must return a stable (primitive or cached) value.
 */
export function useClientValue<T>(get: () => T, serverValue: T): T {
  return useSyncExternalStore(noSubscribe, get, () => serverValue);
}

/** False during SSR and hydration, true once running in the browser. */
export const useHydrated = () => useClientValue(() => true, false);
