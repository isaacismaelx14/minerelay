"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type PropsWithChildren,
  type ReactElement,
} from "react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type ToastTone = "success" | "error" | "info";

export interface Toast {
  id: number;
  tone: ToastTone;
  text: string;
}

interface ToastContextValue {
  pushToast: (tone: ToastTone, text: string) => void;
}

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */

const Ctx = createContext<ToastContextValue>({
  pushToast: () => {},
});

export const useToast = () => useContext(Ctx);

/* ------------------------------------------------------------------ */
/*  Provider + UI                                                      */
/* ------------------------------------------------------------------ */

const AUTO_DISMISS_MS = 3500;

const toneStyles: Record<ToastTone, string> = {
  success:
    "border-l-[3px] border-l-success-bright text-success-soft-text bg-success-bg",
  error:
    "border-l-[3px] border-l-danger-bright text-danger-soft-text bg-danger-bg",
  info: "border-l-[3px] border-l-info-bright text-info-bright bg-info-tint",
};

// Inline SVG so toasts never depend on an icon font (the desktop
// launcher's CSP blocks remote fonts).
const toneIconPath: Record<ToastTone, string> = {
  success: "M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  error:
    "M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z",
  info: "m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z",
};

export function ToastProvider({ children }: PropsWithChildren): ReactElement {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const pushToast = useCallback((tone: ToastTone, text: string) => {
    const id = ++counter.current;
    setToasts((prev) => [...prev, { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, AUTO_DISMISS_MS);
  }, []);

  return (
    <Ctx value={{ pushToast }}>
      {children}

      {toasts.length > 0 && (
        <div
          className="fixed bottom-6 right-6 z-[9999] grid gap-2.5 w-[min(360px,calc(100vw-48px))] pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={[
                "pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-[var(--radius-md)] border border-line backdrop-blur-xl shadow-[0_12px_40px_var(--color-shadow-xl)] text-sm font-medium animate-[slideUp_0.3s_cubic-bezier(0.22,1,0.36,1)]",
                toneStyles[t.tone],
              ].join(" ")}
              role="status"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-[18px] shrink-0"
              >
                <path d={toneIconPath[t.tone]} />
              </svg>
              {t.text}
            </div>
          ))}
        </div>
      )}
    </Ctx>
  );
}
