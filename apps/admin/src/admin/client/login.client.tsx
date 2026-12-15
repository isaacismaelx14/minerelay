"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";

import { Button, ui } from "@minerelay/ui";
import { MineRelayLogo } from "@/admin/shared/ui/minerelay-logo";

import { buildAdminApiUrl, readError } from "./http";

type LoginStatus = {
  text: string;
  tone: "idle" | "ok" | "error";
};

function statusClass(tone: LoginStatus["tone"]): string {
  const base = `${ui.statusBase} text-center`;
  if (tone === "ok") return `${base} ${ui.statusOk}`;
  if (tone === "error") return `${base} ${ui.statusError}`;
  return `${base} ${ui.statusIdle}`;
}

const BG_IMAGES = ["/mcgif-1.gif", "/mcgif-2.gif", "/mcgif-3.gif"];
const CYCLE_MS = 8000;

function resolvePostLoginPathname(): string {
  if (typeof window === "undefined") {
    return "/";
  }

  const params = new URLSearchParams(window.location.search);
  const next = params.get("next")?.trim();
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/";
  }
  return next;
}

export function AdminLoginPage(): ReactElement {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<LoginStatus>({
    text: "",
    tone: "idle",
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const [errorFlash, setErrorFlash] = useState(false);
  const disabled = useMemo(
    () => email.trim().length === 0 || password.trim().length === 0,
    [email, password],
  );

  /* ---- clear error flash after 2s ---- */
  useEffect(() => {
    if (!errorFlash) return;
    const id = setTimeout(() => setErrorFlash(false), 2000);
    return () => clearTimeout(id);
  }, [errorFlash]);

  /* ---- background cycle ---- */
  useEffect(() => {
    const id = setInterval(
      () => setActiveIndex((i) => (i + 1) % BG_IMAGES.length),
      CYCLE_MS,
    );
    return () => clearInterval(id);
  }, []);

  const onSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const cleanEmail = email.trim();
      const trimmed = password.trim();
      if (!cleanEmail || !trimmed) {
        setStatus({ text: "Enter email and password.", tone: "error" });
        return;
      }

      setStatus({ text: "Signing in...", tone: "idle" });

      try {
        const response = await fetch(
          buildAdminApiUrl("/v1/auth/sign-in/email"),
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              email: cleanEmail,
              password: trimmed,
              rememberMe: true,
            }),
            credentials: "include",
          },
        );

        if (!response.ok) {
          throw new Error(await readError(response, "Invalid credentials."));
        }

        setStatus({ text: "Signed in.", tone: "ok" });
        window.location.href = resolvePostLoginPathname();
      } catch (error) {
        setStatus({
          text: (error as Error).message || "Login failed.",
          tone: "error",
        });
        setErrorFlash(true);
      }
    },
    [email, password],
  );

  const onDiscordSignIn = useCallback(async () => {
    const callbackPath = resolvePostLoginPathname();
    const callbackURL =
      typeof window !== "undefined"
        ? `${window.location.origin}${callbackPath}`
        : callbackPath;
    setStatus({ text: "Redirecting to Discord...", tone: "idle" });

    try {
      const response = await fetch(
        buildAdminApiUrl("/v1/auth/sign-in/social"),
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            provider: "discord",
            callbackURL,
          }),
          credentials: "include",
        },
      );

      if (!response.ok) {
        throw new Error(
          await readError(response, "Failed to start Discord sign-in."),
        );
      }

      const payload = (await response.json()) as { url?: string };
      if (!payload.url) {
        throw new Error("Discord sign-in URL is missing.");
      }

      window.location.href = payload.url;
    } catch (error) {
      setStatus({
        text: (error as Error).message || "Failed to start Discord sign-in.",
        tone: "error",
      });
      setErrorFlash(true);
    }
  }, []);

  return (
    <div className="fixed inset-0 grid place-items-center overflow-hidden">
      {/* ---- fullscreen GIF background carousel ---- */}
      {BG_IMAGES.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-[2000ms] ease-in-out"
          style={{
            opacity: activeIndex === i ? 1 : 0,
            animation:
              activeIndex === i ? "kenBurns 20s ease-in-out infinite" : "none",
          }}
        />
      ))}

      {/* dark + blur overlay */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />

      {/* subtle gradient overlay for depth */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />

      {/* ---- login card ---- */}
      <main className="relative z-10 w-[min(440px,calc(100vw-40px))] rounded-[var(--radius-xl)] bg-[rgba(10,10,14,0.75)] backdrop-blur-xl border border-white/[0.08] p-10 grid gap-7 shadow-[0_32px_80px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.04)] animate-[slideUp_0.6s_cubic-bezier(0.34,1.56,0.64,1)]">
        {/* Brand header */}
        <div className="flex flex-col items-center gap-4 pb-6 border-b border-white/[0.06]">
          <div className="relative">
            <div className="absolute -inset-3 rounded-2xl bg-[#51C878]/20 blur-xl" />
            <MineRelayLogo size={52} className="relative drop-shadow-lg" />
          </div>

          <div className="text-center">
            <h1 className="m-0 text-2xl font-extrabold tracking-tight bg-gradient-to-br from-white via-white to-emerald-300 text-transparent bg-clip-text">
              MineRelay
            </h1>
            <p className="m-0 text-[0.8rem] text-[var(--color-text-muted)] mt-1.5 font-medium">
              Admin Console
            </p>
          </div>
        </div>

        {/* Form */}
        <form className="grid gap-5" onSubmit={(e) => void onSubmit(e)}>
          <label className="grid gap-2">
            <span className={ui.dataLabel}>Email</span>
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              autoComplete="email"
              placeholder="name@example.com"
              onChange={(e) => setEmail(e.currentTarget.value)}
              className="border border-white/[0.08] rounded-[var(--radius-md)] bg-white/[0.04] py-3.5 px-4 text-[0.95rem] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]/50 w-full transition-all duration-200 ease-out outline-none focus:border-emerald-500/50 focus:bg-white/[0.06] focus:shadow-[0_0_0_4px_rgba(81,200,120,0.1)]"
            />
          </label>

          <label className="grid gap-2">
            <span className={ui.dataLabel}>Password</span>
            <input
              id="password"
              name="password"
              type="password"
              value={password}
              autoComplete="current-password"
              placeholder="Enter admin password"
              onChange={(e) => setPassword(e.currentTarget.value)}
              className="border border-white/[0.08] rounded-[var(--radius-md)] bg-white/[0.04] py-3.5 px-4 text-[0.95rem] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]/50 w-full transition-all duration-200 ease-out outline-none focus:border-emerald-500/50 focus:bg-white/[0.06] focus:shadow-[0_0_0_4px_rgba(81,200,120,0.1)]"
            />
          </label>

          <Button
            id="loginBtn"
            type="submit"
            size="lg"
            disabled={disabled}
            className={[
              "w-full border-transparent font-bold transition-all duration-300",
              errorFlash
                ? "bg-red-500 text-white shadow-lg shadow-red-500/30"
                : disabled
                  ? "bg-white/10 text-white/40"
                  : "bg-[#51C878] text-[#141E17] shadow-lg shadow-emerald-500/20 hover:not-disabled:brightness-110 hover:not-disabled:shadow-emerald-500/30 hover:not-disabled:-translate-y-px active:not-disabled:translate-y-0",
            ].join(" ")}
          >
            {errorFlash ? "Failed" : "Sign In"}
          </Button>

          <Button
            type="button"
            size="lg"
            variant="outline"
            className="w-full border-white/20 text-white hover:not-disabled:bg-white/10 flex items-center justify-center gap-3"
            onClick={onDiscordSignIn}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="shrink-0"
            >
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037 19.736 19.736 0 0 0-4.885 1.515.069.069 0 0 0-.032.027C.533 9.048-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03a.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.419 0 1.334-.956 2.419-2.157 2.419zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.419 0 1.334-.946 2.419-2.157 2.419z" />
            </svg>
            Continue with Discord
          </Button>
        </form>

        {/* Status */}
        {status.text !== "" && (
          <div id="loginStatus" className={statusClass(status.tone)}>
            {status.text}
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-[0.7rem] text-[var(--color-text-muted)]/60 m-0 -mt-1">
          Better Auth session &middot; MineRelay
        </p>
      </main>
    </div>
  );
}
