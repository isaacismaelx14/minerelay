import type { UnlistenFn } from "@tauri-apps/api/event";

/**
 * Collects Tauri listeners registered inside an effect. `listen()` resolves
 * asynchronously, so an effect can be cleaned up before its listeners exist;
 * those are removed as soon as they resolve instead of leaking.
 */
export function createListenerScope() {
  let disposed = false;
  const active: UnlistenFn[] = [];

  return {
    add(pending: Promise<UnlistenFn>) {
      void pending.then((off) => {
        if (disposed) off();
        else active.push(off);
      });
    },
    dispose() {
      disposed = true;
      active.splice(0).forEach((off) => off());
    },
  };
}
