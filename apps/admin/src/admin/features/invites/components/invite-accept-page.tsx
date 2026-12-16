"use client";

import { Button, Card } from "@minerelay/ui";

import { useInviteAcceptModel } from "../hooks/use-invite-accept-model";

const secondaryButtonClass =
  "w-full border-white/25 text-white hover:not-disabled:bg-white/10";

function navigate(path: string) {
  window.location.href = path;
}

export function InviteAcceptPage({ token }: { token: string }) {
  const { state, accept } = useInviteAcceptModel(token);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(81,200,120,0.22),rgba(8,10,16,0.95)_55%)] px-4 py-10 text-white">
      <div className="mx-auto grid w-full max-w-2xl gap-5">
        <Card className="grid gap-4 border border-white/[0.12] bg-[rgba(7,10,18,0.86)] p-6">
          <header className="grid gap-1">
            <h1 className="m-0 text-2xl font-semibold tracking-tight">
              Server Invitation
            </h1>
            <p className="m-0 text-sm text-white/70">
              You were invited to join a MineRelay server. Accepting adds the
              server to your account.
            </p>
          </header>

          {state.phase === "error" ? (
            <p
              role="alert"
              className="m-0 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200"
            >
              {state.message}
            </p>
          ) : null}

          {state.phase === "accepted" ? (
            <div className="grid gap-3">
              <p
                role="status"
                className="m-0 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200"
              >
                Invitation accepted. Open the launcher to sync and play.
              </p>
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => navigate("/launcher/connect")}
              >
                Open Launcher
              </Button>
              {state.canManageServer && state.serverSlug ? (
                <Button
                  size="md"
                  variant="outline"
                  className={secondaryButtonClass}
                  onClick={() => navigate(`/s/${state.serverSlug}`)}
                >
                  Manage Server
                </Button>
              ) : null}
            </div>
          ) : (
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => void accept()}
              disabled={state.phase === "accepting"}
            >
              {state.phase === "accepting" ? "Accepting..." : "Accept Invite"}
            </Button>
          )}
        </Card>
      </div>
    </main>
  );
}
