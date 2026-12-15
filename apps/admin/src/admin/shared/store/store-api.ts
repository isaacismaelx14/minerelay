import { useRef, useSyncExternalStore } from "react";

export type StoreApi<T> = {
  getSnapshot: () => T;
  subscribe: (listener: () => void) => () => void;
  publish: (next: T) => void;
};

export function createStoreApi<T>(initial: T): StoreApi<T> {
  let snapshot = initial;
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    publish: (next) => {
      if (Object.is(next, snapshot)) return;
      snapshot = next;
      listeners.forEach((listener) => listener());
    },
  };
}

export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return false;
  }
  const aKeys = Object.keys(a);
  if (aKeys.length !== Object.keys(b).length) return false;
  return aKeys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(b, key) &&
      Object.is(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      ),
  );
}

/**
 * Subscribes to a slice of an external store. The component re-renders only
 * when the selected value changes by shallow comparison, so selectors may
 * return fresh object literals.
 */
export function useStoreSelector<T, S>(
  api: StoreApi<T>,
  selector: (snapshot: T) => S,
): S {
  const cache = useRef<{ snapshot: T; selected: S } | null>(null);

  const getSelected = (): S => {
    const snapshot = api.getSnapshot();
    const last = cache.current;
    if (last && Object.is(last.snapshot, snapshot)) return last.selected;
    const next = selector(snapshot);
    const selected =
      last && shallowEqual(last.selected, next) ? last.selected : next;
    cache.current = { snapshot, selected };
    return selected;
  };

  return useSyncExternalStore(api.subscribe, getSelected, getSelected);
}
