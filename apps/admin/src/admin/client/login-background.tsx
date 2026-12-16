"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from "react";

export const LOGIN_BG_CLIPS = [
  { src: "/login-bg/clip-1.mp4", poster: "/login-bg/clip-1.jpg" },
  { src: "/login-bg/clip-2.mp4", poster: "/login-bg/clip-2.jpg" },
  { src: "/login-bg/clip-3.mp4", poster: "/login-bg/clip-3.jpg" },
] as const;

const DEFAULT_CYCLE_MS = 8000;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

type LoginBackgroundProps = {
  cycleMs?: number;
};

export function LoginBackground({
  cycleMs = DEFAULT_CYCLE_MS,
}: LoginBackgroundProps): ReactElement {
  const reduceMotion = usePrefersReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    if (reduceMotion) return;
    const id = setInterval(
      () => setActiveIndex((i) => (i + 1) % LOGIN_BG_CLIPS.length),
      cycleMs,
    );
    return () => clearInterval(id);
  }, [cycleMs, reduceMotion]);

  // Only the visible clip decodes; the rest stay paused.
  useEffect(() => {
    if (reduceMotion) return;
    videoRefs.current.forEach((video, i) => {
      if (!video) return;
      if (i === activeIndex) {
        void video.play().catch(() => {
          // Autoplay can be blocked; the poster frame stays visible.
        });
      } else {
        video.pause();
      }
    });
  }, [activeIndex, reduceMotion]);

  if (reduceMotion) {
    return (
      <img
        src={LOGIN_BG_CLIPS[0].poster}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover"
      />
    );
  }

  const nextIndex = (activeIndex + 1) % LOGIN_BG_CLIPS.length;

  return (
    <>
      {LOGIN_BG_CLIPS.map((clip, i) => {
        const isActive = i === activeIndex;
        return (
          <video
            key={clip.src}
            ref={(node) => {
              videoRefs.current[i] = node;
            }}
            src={clip.src}
            poster={clip.poster}
            muted
            loop
            playsInline
            preload={isActive ? "auto" : i === nextIndex ? "metadata" : "none"}
            aria-hidden="true"
            tabIndex={-1}
            data-active={isActive}
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-[2000ms] ease-in-out"
            style={{
              opacity: isActive ? 1 : 0,
              animation: isActive
                ? "kenBurns 20s ease-in-out infinite"
                : "none",
            }}
          />
        );
      })}
    </>
  );
}
