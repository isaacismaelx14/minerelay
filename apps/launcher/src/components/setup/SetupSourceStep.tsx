import clsx from "clsx";
import { useState } from "react";
import { Alert, Button, Select } from "@minerelay/ui";
import {
  actionsRowClassName,
  wizardButtonClassName,
  wizardMetaClassName,
  wizardPanelClassName,
  SetupStepIntro,
  type SetupStepProps,
} from "./shared";

export function SetupSourceStep({ core }: SetupStepProps) {
  const {
    launcherAccountSession,
    launcherAccountServers,
    waitingForLauncherPairLink,
    openLauncherBrowserLogin,
    applyLauncherPairLink,
    selectLauncherServer,
    beginWizardPathsStep,
    isActionBusy,
  } = core;
  const [pairLinkInput, setPairLinkInput] = useState("");

  const selectedServerSlug = launcherAccountSession?.selectedServer.slug ?? "";
  const hasPlayableServers = launcherAccountServers.length > 0;
  const canContinue =
    launcherAccountSession?.authenticated &&
    Boolean(launcherAccountSession.selectedServer?.id);

  return (
    <div className={wizardPanelClassName}>
      <SetupStepIntro
        title="Step 1: Sign In and Select Server"
        description={
          <>
            Login is required. We only allow secure launcher sessions bound to
            your account and selected server.
          </>
        }
      />

      {launcherAccountSession?.authenticated ? (
        <Alert tone="hint">
          <strong>Authenticated.</strong> Signed in as{" "}
          <strong>
            {launcherAccountSession.user.displayUsername ??
              launcherAccountSession.user.username ??
              launcherAccountSession.user.email}
          </strong>
          .
        </Alert>
      ) : (
        <Alert tone="error">
          <strong>Login required.</strong> Open browser login, complete{" "}
          <code>/launcher/connect</code>, and come back to this window.
        </Alert>
      )}

      {waitingForLauncherPairLink ? (
        <div className="grid gap-3">
          <Alert tone="info">
            <strong>Waiting for deep link.</strong> Complete the browser flow
            and allow the <code>minerelay://pair</code> handoff.
          </Alert>
          <div className="grid gap-2">
            <p className={wizardMetaClassName}>
              If protocol handoff is blocked, paste the full{" "}
              <code>minerelay://pair</code> link below.
            </p>
            <input
              aria-label="Pair link"
              className="border-line-strong bg-surface-deep-25 text-text-primary placeholder:text-text-muted focus:border-brand-primary h-11 w-full rounded-md border px-3 text-sm transition"
              value={pairLinkInput}
              onChange={(event) => setPairLinkInput(event.target.value)}
              placeholder="minerelay://pair?token=..."
            />
            <Button
              variant="ghost"
              size="md"
              className={wizardButtonClassName}
              onClick={() => void applyLauncherPairLink(pairLinkInput)}
              disabled={isActionBusy("launcher:applyPairLink")}
            >
              {isActionBusy("launcher:applyPairLink")
                ? "Applying Pair Link..."
                : "Apply Pair Link Manually"}
            </Button>
          </div>
        </div>
      ) : null}

      {launcherAccountSession?.authenticated && hasPlayableServers ? (
        <div className="grid gap-2">
          <p className={wizardMetaClassName}>Playable servers</p>
          <Select
            name="wizard-launcher-server"
            ariaLabel="Playable server"
            className="w-full"
            value={selectedServerSlug}
            options={launcherAccountServers.map((server) => ({
              value: server.slug,
              label: `${server.name} (${server.address})`,
            }))}
            onChange={(event) => void selectLauncherServer(event.target.value)}
            disabled={isActionBusy("launcher:selectServer")}
          />
        </div>
      ) : null}

      {launcherAccountSession?.authenticated && !hasPlayableServers ? (
        <Alert tone="error">
          <strong>No playable servers.</strong> You do not have player access to
          any server yet. Ask for an invite first.
        </Alert>
      ) : null}

      <div className={actionsRowClassName}>
        <Button
          variant="ghost"
          size="lg"
          className={wizardButtonClassName}
          onClick={() => void openLauncherBrowserLogin()}
          disabled={isActionBusy("launcher:browserLogin")}
        >
          {isActionBusy("launcher:browserLogin")
            ? "Opening Browser..."
            : launcherAccountSession?.authenticated
              ? "Open Browser Connect Again"
              : "Sign In in Browser"}
        </Button>

        <Button
          variant="primary"
          size="lg"
          className={clsx(wizardButtonClassName, !canContinue && "opacity-70")}
          onClick={() => void beginWizardPathsStep(launcherAccountSession)}
          disabled={!canContinue || isActionBusy("wizard:beginPaths")}
        >
          {isActionBusy("wizard:beginPaths")
            ? "Loading..."
            : "Continue to Path Setup"}
        </Button>
      </div>
    </div>
  );
}
