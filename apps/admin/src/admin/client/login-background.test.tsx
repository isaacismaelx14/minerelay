import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LOGIN_BG_CLIPS, LoginBackground } from "./login-background";

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: reduce && query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

describe("LoginBackground", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders muted inline videos with posters, never GIFs", () => {
    mockReducedMotion(false);
    const { container } = render(<LoginBackground />);

    const videos = container.querySelectorAll("video");
    expect(videos).toHaveLength(LOGIN_BG_CLIPS.length);
    videos.forEach((video, i) => {
      expect(video.muted).toBe(true);
      expect(video).toHaveAttribute("playsinline");
      expect(video).toHaveAttribute("poster", LOGIN_BG_CLIPS[i]?.poster);
    });
    expect(container.innerHTML).not.toContain(".gif");
  });

  it("only downloads the active clip and prefetches the next one", () => {
    mockReducedMotion(false);
    const { container } = render(<LoginBackground />);

    const preload = [...container.querySelectorAll("video")].map((v) =>
      v.getAttribute("preload"),
    );
    expect(preload).toEqual(["auto", "metadata", "none"]);
  });

  it("advances to the next clip on a timer", () => {
    mockReducedMotion(false);
    const { container } = render(<LoginBackground cycleMs={1000} />);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    const active = container.querySelector("video[data-active='true']");
    expect(active).toHaveAttribute("poster", LOGIN_BG_CLIPS[1].poster);
  });

  it("shows a single still frame when the user prefers reduced motion", () => {
    mockReducedMotion(true);
    const { container } = render(<LoginBackground cycleMs={1000} />);

    expect(container.querySelector("video")).toBeNull();
    const still = container.querySelector("img");
    expect(still).toHaveAttribute("src", LOGIN_BG_CLIPS[0].poster);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(container.querySelectorAll("img")).toHaveLength(1);
  });
});
