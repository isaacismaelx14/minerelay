import { describe, expect, it, vi } from "vitest";

import { createListenerScope } from "./listenerScope";

describe("createListenerScope", () => {
  it("removes listeners that finished registering before dispose", async () => {
    const off = vi.fn();
    const scope = createListenerScope();
    scope.add(Promise.resolve(off));
    await Promise.resolve();

    scope.dispose();

    expect(off).toHaveBeenCalledTimes(1);
  });

  it("removes listeners that finish registering after dispose", async () => {
    const off = vi.fn();
    let resolve!: (fn: () => void) => void;
    const scope = createListenerScope();
    scope.add(new Promise((r) => (resolve = r)));

    scope.dispose();
    resolve(off);
    await Promise.resolve();
    await Promise.resolve();

    expect(off).toHaveBeenCalledTimes(1);
  });

  it("does not remove a listener twice", async () => {
    const off = vi.fn();
    const scope = createListenerScope();
    scope.add(Promise.resolve(off));
    await Promise.resolve();

    scope.dispose();
    scope.dispose();

    expect(off).toHaveBeenCalledTimes(1);
  });
});
